// Bilder und Positionen gehören zur jeweiligen Tafel, unabhängig von der Handschrift.
const boardDatabase = new Promise((resolve, reject) => {
  const request = indexedDB.open("unterricht-bilder", 1);
  request.onupgradeneeded = () => request.result.createObjectStore("tafeln");
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
boardDatabase.catch(() => {});

function setupBoardImages(board, sheet, tools, rows) {
  const section = board.closest("section");
  const key = [location.pathname, section.id, board.dataset.bildId ||
    [...section.querySelectorAll("[data-tafel]")].indexOf(board)].join("/");
  const width = 1200;
  let height = rows * 30, step = 30;
  const panel = document.createElement("div");
  panel.className = "bildtools";
  tools.append(panel);
  const status = document.createElement("small");
  status.role = "status";
  const layer = document.createElement("div");
  layer.className = "bilder";
  sheet.prepend(layer);
  sheet.addEventListener("raster", event => {
    ({height, step} = event.detail);
    for (const element of layer.children) {
      place(element, element.boardImage);
    }
  });
  let images = [], selected, editing = false, snap = false, replacing = false;
  board.boardImages = () => images;
  const visible = new Set();
  const file = document.createElement("input");
  file.type = "file";
  file.accept = "image/png,image/jpeg,image/webp,.json";
  const clamp = (n,min,max) => Math.min(max,Math.max(min,n));

  function button(parent, label, action) {
    const el = document.createElement("button");
    el.type = "button";
    el.textContent = label;
    el.onclick = action;
    parent.append(el);
    return el;
  }
  const toggle = button(tools,"Bilder", () => {
    editing = !editing;
    board.classList.toggle("bearbeiten",editing);
    toggle.textContent = editing ? "Fertig" : "Bilder";
    visible.clear();
    selected = images[0];
    render();
  });
  tools.insertBefore(toggle,panel);
  toggle.disabled = true;
  const controls = document.createElement("div");
  const name = document.createElement("input");
  name.placeholder = "Bildname";
  name.setAttribute("aria-label","Bildname");
  name.maxLength = 45;
  name.oninput = () => { selected.name = name.value; save(); };
  const solution = document.createElement("input");
  solution.type = "checkbox";
  solution.onchange = () => { selected.solution = solution.checked; save(); };
  const label = document.createElement("label");
  label.append(solution," Lösung");
  button(controls,"Einfügen", () => { replacing = false; file.click(); });
  const align = button(controls,"Raster", () => {
    snap = !snap;
    align.setAttribute("aria-pressed",snap);
  });
  button(controls,"Anordnen", () => {
    const cols = Math.ceil(Math.sqrt(images.length));
    const dx = width/cols, dy = height/Math.ceil(images.length/cols);
    images.forEach((img,i) => {
      img.w = Math.min(dx-12,(dy-12)*img.ratio);
      img.x = i%cols*dx+6;
      img.y = Math.floor(i/cols)*dy+6;
    });
    commit();
  });
  button(controls,"Export", () => {
    const link = document.createElement("a");
    link.download = section.id + "-bilder.json";
    link.href = URL.createObjectURL(new Blob([JSON.stringify(images)],{type:"application/json"}));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href),10000);
  });
  const edit = document.createElement("div");
  edit.append(name,label);
  button(edit,"Ersetzen", () => { replacing = true; file.click(); });
  button(edit,"Zuschneiden", () => {
    const item = selected;
    const picture = layer.querySelector(".auswahl img");
    if (!picture?.naturalWidth) return;
    const dialog = document.createElement("dialog");
    const preview = document.createElement("canvas");
    preview.width = picture.naturalWidth;
    preview.height = picture.naturalHeight;
    const ctx = preview.getContext("2d");
    const paint = () => ctx.drawImage(picture,0,0);
    paint();
    dialog.append("Ausschnitt aufziehen",preview);
    let start, rect;
    const point = event => {
      const bounds = preview.getBoundingClientRect();
      return {
        x:clamp(Math.round((event.clientX-bounds.left)*preview.width/bounds.width),0,preview.width),
        y:clamp(Math.round((event.clientY-bounds.top)*preview.height/bounds.height),0,preview.height),
      };
    };
    preview.onpointerdown = event => {
      preview.setPointerCapture(event.pointerId);
      start = point(event);
      apply.disabled = true;
      paint();
    };
    preview.onpointermove = event => {
      if (!preview.hasPointerCapture(event.pointerId)) return;
      const end = point(event);
      rect = [Math.min(start.x,end.x),Math.min(start.y,end.y),Math.abs(start.x-end.x),Math.abs(start.y-end.y)];
      paint();
      ctx.fillStyle = "#0008";
      ctx.fillRect(0,0,preview.width,preview.height);
      ctx.drawImage(picture,...rect,...rect);
      apply.disabled = !rect[2] || !rect[3];
    };
    const apply = button(dialog,"Übernehmen",() => {
      const [x,y,w,h] = rect;
      const scale = item.w/preview.width;
      preview.width = w;
      preview.height = h;
      ctx.drawImage(picture,-x,-y);
      Object.assign(item,{src:preview.toDataURL(),ratio:w/h,w:w*scale,x:item.x+x*scale,y:item.y+y*scale});
      dialog.close();
      commit();
    });
    apply.disabled = true;
    button(dialog,"Abbrechen",() => dialog.close());
    dialog.onclose = () => dialog.remove();
    board.append(dialog);
    dialog.showModal();
  });
  for (const [direction,caption] of [[-1,"Früher"],[1,"Später"]]) {
    button(edit,caption,() => {
      const i = images.indexOf(selected);
      if (!images[i+direction]) return;
      images.splice(i,1);
      images.splice(i+direction,0,selected);
      commit();
    });
  }
  button(edit,"Entfernen",() => {
    images.splice(images.indexOf(selected),1);
    selected = images[0];
    commit();
  });

  async function save() {
    if (board.boardState) {
      status.textContent = "Im Entwurf";
      board.dispatchEvent(new Event("bildwechsel"));
      return;
    }
    try {
      const db = await boardDatabase;
      const tx = db.transaction("tafeln","readwrite");
      tx.objectStore("tafeln").put(images,key);
      tx.oncomplete = () => status.textContent = "Lokal gespeichert";
      tx.onabort = () => status.textContent = "Speichern fehlgeschlagen – bitte exportieren";
    } catch { status.textContent = "Bitte per Export sichern"; }
  }
  function commit() {
    render();
    save();
  }
  function fit(img) {
    img.w = clamp(img.w,Math.min(45,height*img.ratio),Math.min(width,height*img.ratio));
    img.x = clamp(img.x,0,width-img.w);
    img.y = clamp(img.y,0,height-img.w/img.ratio);
  }
  function place(el,img) {
    el.style.left = img.x/width*100+"%";
    el.style.top = img.y/height*100+"%";
    el.style.width = img.w/width*100+"%";
    el.style.aspectRatio = img.ratio;
  }
  function drawImage(img) {
    const el = document.createElement("div");
    el.boardImage = img;
    const picture = new Image();
    picture.src = img.src;
    picture.alt = img.name;
    picture.draggable = false;
    el.append(picture);
    layer.append(el);
    place(el,img);
    if (!editing) return;
    const handle = document.createElement("span");
    handle.textContent = "↘";
    el.append(handle);
    if (selected === img) el.className = "auswahl";
    el.onpointerdown = event => {
      event.preventDefault();
      board.focus({preventScroll:true});
      selected = img;
      layer.querySelector(".auswahl")?.classList.remove("auswahl");
      el.className = "auswahl";
      updateEditor();
      const bounds = layer.getBoundingClientRect();
      const {x,y,w} = img;
      const resize = event.target === handle;
      const round = n => snap ? Math.round(n/step)*step : n;
      el.setPointerCapture(event.pointerId);
      el.onpointermove = move => {
        const dx = (move.clientX-event.clientX)*width/bounds.width;
        const dy = (move.clientY-event.clientY)*height/bounds.height;
        if (resize) img.w = Math.min(width-x,(height-y)*img.ratio,round(w+dx));
        else {
          img.x = round(x+dx);
          img.y = round(y+dy);
        }
        fit(img);
        place(el,img);
      };
      el.onlostpointercapture = () => { el.onpointermove = null; save(); };
    };
  }
  function updateEditor() {
    edit.hidden = !selected;
    name.value = selected?.name || "";
    solution.checked = !!selected?.solution;
  }
  function render() {
    panel.replaceChildren();
    layer.replaceChildren();
    if (editing) {
      panel.append(controls,edit,status);
      board.focus({preventScroll:true});
      status.textContent = "Strg+V, Bild oder JSON einfügen";
      updateEditor();
    }
    for (const [i,img] of images.entries()) {
      if (!editing && img.solution) {
        const btn = button(panel,img.name || "Lösung "+(i+1),() => {
          if (visible.has(img)) visible.delete(img);
          else visible.add(img);
          render();
        });
        btn.setAttribute("aria-pressed",visible.has(img));
        if (!visible.has(img)) continue;
      }
      drawImage(img);
      if (!editing) {
        const zoom = button(panel,"⤢",() => {
          const dialog = document.createElement("dialog");
          const picture = new Image();
          picture.src = img.src;
          dialog.append(picture);
          dialog.onclick = () => dialog.close();
          dialog.onclose = () => dialog.remove();
          board.append(dialog);
          dialog.showModal();
        });
        zoom.title = (img.name || "Bild") + " vergrößern";
      }
    }
  }
  function decode(src) {
    if (!/^data:image\/(png|jpeg|webp);base64,/.test(src)) throw Error();
    const image = new Image();
    image.src = src;
    return image.decode().then(() => image.naturalWidth/image.naturalHeight);
  }
  async function insert(input, replace = false) {
    if (!input) return;
    const target = replace ? selected : null;
    try {
      if (input.name.endsWith(".json")) {
        const data = JSON.parse(await input.text());
        const imported = [];
        for (const {src,x,y,w,name,solution} of data) {
          if (![x,y,w].every(Number.isFinite) || typeof name !== "string") throw Error();
          const item = {src,x,y,w,name,solution:!!solution,ratio:await decode(src)};
          fit(item);
          imported.push(item);
        }
        images.push(...imported);
        selected = imported[0] || selected;
      } else {
        const src = await new Promise((resolve,reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(input);
        });
        const ratio = await decode(src);
        const offset = images.length%6*30;
        selected = target || {x:30+offset,y:30+offset,w:480,name:"Lösung "+(images.length+1),solution:true};
        Object.assign(selected,{src,ratio});
        fit(selected);
        if (!target) images.push(selected);
      }
      commit();
    } catch { status.textContent = "Bitte PNG, JPEG, WebP oder Tafel-JSON wählen"; }
  }
  file.onchange = () => { insert(file.files[0],replacing); file.value = ""; };
  board.tabIndex = -1;
  toggle.addEventListener("click",() => board.focus({preventScroll:true}));
  board.addEventListener("paste",event => {
    if (!editing || !event.clipboardData.files.length) return;
    event.preventDefault();
    insert(event.clipboardData.files[0]);
  });
  sheet.ondragover = event => { if (editing) event.preventDefault(); };
  sheet.ondrop = event => {
    if (!editing) return;
    event.preventDefault();
    insert(event.dataTransfer.files[0]);
  };
  board.addEventListener("reset-images",() => {
    board.querySelector("dialog")?.close();
    editing = false;
    board.classList.remove("bearbeiten");
    toggle.textContent = "Bilder";
    visible.clear();
    render();
  });
  if (board.boardState) {
    images = board.boardState.images || [];
    render();
    toggle.disabled = false;
    return;
  }
  const preset = window.unterrichtTafeln?.[board.dataset.vorlage];
  if (preset) {
    images = structuredClone(preset);
    images.forEach(fit);
    render();
    button(controls,"Vorlage laden",() => {
      if (!confirm("Eigene Bildanordnung durch die Vorlage ersetzen?")) return;
      images = structuredClone(preset);
      images.forEach(fit);
      selected = images[0];
      commit();
    });
  }
  boardDatabase.then(db => {
    const request = db.transaction("tafeln").objectStore("tafeln").get(key);
    request.onsuccess = () => {
      images = request.result ?? images;
      render();
      toggle.disabled = false;
    };
    request.onerror = () => toggle.disabled = false;
  }).catch(() => toggle.disabled = false);
}
