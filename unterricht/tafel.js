for (const board of document.querySelectorAll("[data-tafel]")) {
  const rows = Number(board.dataset.zeilen) || 20;
  const tools = document.createElement("div");
  tools.className = "stifte";
  const sheet = document.createElement("div");
  sheet.className = "papier";

  const canvas = document.createElement("canvas");
  canvas.width = 2400;
  canvas.height = rows * 60;
  canvas.setAttribute("aria-label", "Schreibfläche für Stift, Finger oder Maus");
  const preset = board.querySelector(".vorgabe");
  if (preset) sheet.append(preset);
  sheet.append(canvas);
  if (board.dataset.tafel === "neun") {
    const cells = document.createElement("div");
    cells.className = "felder";
    for (let i = 1; i <= 9; i++) {
      const field = document.createElement("span");
      field.textContent = i + ")";
      cells.append(field);
    }
    sheet.append(cells);
  }
  board.append(tools, sheet);
  const ctx = canvas.getContext("2d");
  const initial = board.boardState || {};
  const history = initial.strokes || [];
  const redo = [];
  let active, color = "schwarz";
  function button(label, action) {
    const el = document.createElement("button");
    el.type = "button";
    el.textContent = label;
    el.onclick = action;
    tools.append(el);
    return el;
  }
  function selectPen(tool, value) {
    color = value;
    for (const other of tools.querySelectorAll("[data-pen]"))
      other.setAttribute("aria-pressed", other === tool);
  }
  for (const [key, name] of Object.entries({
    rot:"Rot", schwarz:"Schwarz", frei:"Freie Farbe", accent:"Blau", gruen:"Grün", eraser:"Radierer"
  })) {
    if (key === "frei") {
      const picker = document.createElement("input");
      picker.type = "color";
      picker.title = picker.ariaLabel = name;
      picker.dataset.pen = key;
      picker.value = "#7030a0";
      picker.onclick = picker.oninput = () => selectPen(picker, picker.value);
      tools.append(picker);
      continue;
    }
    const tool = button(name, () => selectPen(tool, key));
    tool.dataset.pen = key;
    tool.setAttribute("aria-pressed", key === color);
    if (key !== "eraser") {
      tool.textContent = "";
      tool.title = name;
      tool.setAttribute("aria-label", name);
      tool.style.setProperty("--stift", "var(--" + key + ")");
    }
  }
  const undoButton = button("↶ Zurück", () => {
    redo.push(history.pop());
    redraw();
  });
  const redoButton = button("↷ Wiederholen", () => {
    history.push(redo.pop());
    redraw();
  });
  const clear = button("Leeren", () => {
    history.push({clear:true});
    redo.length = 0;
    redraw();
  });
  const grid = button("Karo", () => {
    const off = sheet.classList.toggle("blanko");
    grid.setAttribute("aria-pressed", !off);
  });
  grid.setAttribute("aria-pressed", !initial.blank);
  sheet.classList.toggle("blanko", !!initial.blank);
  const smooth = button("Glätten", () => {
    smooth.setAttribute("aria-pressed", smooth.getAttribute("aria-pressed") !== "true");
    redraw();
  });
  smooth.setAttribute("aria-pressed", initial.smooth !== false);
  if (board.dataset.tafel !== "neun") setupBoardImages(board, sheet, tools, rows);
  function field(label, value, min, max) {
    const wrapper = document.createElement("label");
    const input = document.createElement("input");
    input.type = "number";
    input.min = min;
    input.max = max;
    input.value = value;
    input.oninput = () => {
      if (input.validity.valid) resize();
    };
    input.onchange = () => {
      if (!input.validity.valid) input.value = Math.max(min, Math.min(max, input.valueAsNumber || min));
      resize();
    };
    wrapper.append(label, input);
    tools.insertBefore(wrapper, tools.querySelector(".bildtools"));
    return input;
  }
  const count = field("Zeilen", rows, 1, 100);
  const size = field("Karo (px)", board.dataset.karo || "", 4, 100);
  board.readState = () => ({
    rows: count.valueAsNumber || rows, size: size.valueAsNumber || 0,
    strokes: history, images: board.boardImages?.() || [],
    blank: sheet.classList.contains("blanko"),
    smooth: smooth.getAttribute("aria-pressed") === "true"
  });
  if (board.hasAttribute("data-kompakt")) {
    const fold = button("Werkzeuge", () => {
      const folded = tools.classList.toggle("eingeklappt");
      fold.setAttribute("aria-expanded", String(!folded));
    });
    fold.className = "werkzeuge";
    tools.prepend(fold);
    fold.click();
  }
  count.required = true;
  let logicalHeight = rows * 60;
  function resize() {
    const width = sheet.getBoundingClientRect().width;
    if (!width || !count.validity.valid || !size.validity.valid) return;
    // Ohne feste Größe passen wie bisher 40 Kästchen in die Breite.
    size.placeholder = (width / 40).toFixed(1);
    const cell = size.valueAsNumber || width / 40;
    const height = cell * count.valueAsNumber;
    sheet.style.setProperty("--karo-px", cell + "px");
    sheet.style.height = height + "px";
    logicalHeight = height * canvas.width / width;
    canvas.height = Math.min(6000, Math.ceil(logicalHeight));
    ctx.setTransform(1,0,0,canvas.height / logicalHeight,0,0);
    sheet.dispatchEvent(new CustomEvent("raster", {detail:{height:logicalHeight/2, step:cell*1200/width}}));
    redraw();
  }
  let lastWidth;
  new ResizeObserver(([entry]) => {
    if (lastWidth === entry.contentRect.width) return;
    lastWidth = entry.contentRect.width;
    resize();
  }).observe(sheet);
  resize();
  function update() {
    undoButton.disabled = !history.length;
    redoButton.disabled = !redo.length;
    clear.disabled = !history.length || history.at(-1).clear === true;
  }
  function pen(key) {
    ctx.globalCompositeOperation = key === "eraser" ? "destination-out" : "source-over";
    ctx.lineWidth = key === "eraser" ? 52 : 6;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.strokeStyle = /^#[\da-f]{6}$/i.test(key)
      ? key
      : getComputedStyle(board).getPropertyValue("--" + key) || "black";
  }
  function line(a,b) {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  function redraw() {
    ctx.clearRect(0,0,canvas.width,logicalHeight);
    for (const stroke of history) {
      if (stroke.clear) {
        ctx.clearRect(0,0,canvas.width,logicalHeight);
        continue;
      }
      pen(stroke.color);
      const points = stroke.points;
      if (points.length < 3 || stroke.color === "eraser" || smooth.getAttribute("aria-pressed") !== "true") {
        points.forEach((point,i) => line(points[i-1] || point,point));
        continue;
      }
      // Kleine Zitterbewegungen filtern, deutliche Richtungswechsel beibehalten.
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length - 1; i++) {
        const a = points[i-1], b = points[i], c = points[i+1];
        const dot = (b.x-a.x)*(c.x-b.x) + (b.y-a.y)*(c.y-b.y);
        if (dot <= 0 && Math.hypot(b.x-a.x,b.y-a.y) > 8) ctx.lineTo(b.x,b.y);
        else ctx.quadraticCurveTo(b.x,b.y,(b.x+c.x)/2,(b.y+c.y)/2);
      }
      ctx.lineTo(points.at(-1).x, points.at(-1).y);
      ctx.stroke();
    }
    update();
  }
  // Erst bei einer Pause am Ende eines annähernd geraden Strichs einrasten.
  let hold;
  function straighten() {
    if (!active) return;
    const points = active.points;
    const a = points[0], b = {...points.at(-1)};
    const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx,dy);
    if (length < 75 || points.some(p =>
      Math.abs((p.x-a.x)*dy - (p.y-a.y)*dx) > length * Math.max(12, length*.045)
    )) return;
    if (Math.abs(dy) < length*.12) b.y = a.y;
    if (Math.abs(dx) < length*.12) b.x = a.x;
    active.points = [a,b];
    active.snapped = true;
    redraw();
  }
  function draw(event) {
    if (!active || active.id !== event.pointerId) return;
    if (active.snapped) return;
    const rect = canvas.getBoundingClientRect();
    const point = {
      x:(event.clientX - rect.left) * canvas.width / rect.width,
      y:(event.clientY - rect.top) * logicalHeight / rect.height,
    };
    const last = active.points.at(-1);
    if (last && event.type === "pointermove" && Math.hypot(point.x-last.x,point.y-last.y) < 4) return;
    line(last || point, point);
    active.points.push(point);
    clearTimeout(hold);
    if (active.color !== "eraser" && event.type === "pointermove")
      hold = setTimeout(straighten, 400);
  }
  canvas.onpointerdown = event => {
    if (active || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    active = {id:event.pointerId, color, points:[]};
    history.push(active);
    redo.length = 0;
    pen(color);
    draw(event);
    update();
  };
  canvas.onpointermove = draw;
  canvas.onpointerup = event => {
    if (active?.id !== event.pointerId) return;
    clearTimeout(hold);
    draw(event);
  };
  canvas.onpointercancel = event => {
    if (active?.id === event.pointerId) clearTimeout(hold);
  };
  canvas.onlostpointercapture = event => {
    if (active?.id !== event.pointerId) return;
    clearTimeout(hold);
    active = null;
    redraw();
  };
  board.addEventListener("click", event => event.stopPropagation());
  window.MTGSiteTheme.onChange(redraw);
  update();
}
