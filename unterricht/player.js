(() => {
  document.documentElement.classList.add("folien");
  const find = selector => document.querySelector(selector);
  const list = find("nav ol");
  let chapter, active = 0, frontier = 0, reading = false;

  const helpers = document.querySelectorAll("details.formelhilfe");
  for (const helper of helpers) {
    const handle = helper.querySelector("summary");
    let dragged = false;
    function place(x, y) {
      const bottom = find("footer").getBoundingClientRect().top;
      helper.style.left = Math.max(0, Math.min(x, innerWidth - helper.offsetWidth)) + "px";
      helper.style.top = Math.max(0, Math.min(y, bottom - helper.offsetHeight - 8)) + "px";
    }
    handle.onpointerdown = event => {
      dragged = false;
      if (!helper.open) return;
      const start = helper.getBoundingClientRect();
      handle.setPointerCapture(event.pointerId);
      handle.onpointermove = move => {
        const dx = move.clientX - event.clientX;
        const dy = move.clientY - event.clientY;
        if (Math.hypot(dx,dy) < 4 && !dragged) return;
        dragged = true;
        place(start.left + dx, start.top + dy);
      };
      handle.onlostpointercapture = () => handle.onpointermove = null;
    };
    handle.onclick = event => {
      if (dragged && event.detail) event.preventDefault();
      dragged = false;
    };
    window.addEventListener("resize", () => {
      if (helper.open && helper.style.left) place(helper.offsetLeft, helper.offsetTop);
    });
    helper.addEventListener("toggle", () => {
      if (helper.open) {
        for (const other of helpers) if (other !== helper) other.open = false;
      }
    });
    helper.addEventListener("click", event => event.stopPropagation());
  }

  for (const image of document.querySelectorAll("main img:not(a img, button img, [data-tafel] img)")) {
    image.tabIndex = 0;
    image.setAttribute("role", "button");
    image.title = "Bild vergrößern";
    image.onclick = event => {
      event.stopPropagation();
      const dialog = document.createElement("dialog");
      dialog.className = "bildzoom";
      const enlarged = new Image();
      enlarged.src = image.currentSrc || image.src;
      enlarged.alt = image.alt;
      dialog.append(enlarged);
      dialog.onclick = () => dialog.close();
      dialog.onclose = () => dialog.remove();
      document.body.append(dialog);
      dialog.showModal();
    };
    image.onkeydown = event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        event.stopPropagation();
        image.click();
      }
    };
  }

  // Nur der Knopf gehört zur Schrittfolge. Die Antwort behält ihren Platz.
  function prepareAnswer(box, id) {
    const answer = document.createElement("div");
    answer.id = "antwort-" + id;
    answer.append(...box.childNodes);
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-controls", answer.id);
    function show(open) {
      button.textContent = box.dataset.loesung || "Lösung";
      button.setAttribute("aria-expanded", String(open));
      answer.classList.toggle("verdeckt", !open);
    }
    button.onclick = event => {
      event.stopPropagation();
      const open = button.getAttribute("aria-expanded") !== "true";
      show(open);
      if (open) reveal([answer]);
    };
    box.append(button, answer);
    show(false);
    return () => show(false);
  }
  const answers = [...document.querySelectorAll("[data-loesung]")].map((box, id) =>
    ({box, close: prepareAnswer(box, id)}));

  const pages = Array.from(document.querySelectorAll("main > section"), (section, i) => {
    const item = document.createElement("li");
    if (chapter !== section.dataset.kapitel) {
      chapter = section.dataset.kapitel;
      item.dataset.kapitel = chapter;
    }
    const link = document.createElement("a");
    link.href = "#" + section.id;
    const heading = section.querySelector("h2");
    const number = section.hasAttribute("data-ohne-nummer") ? "" :
      section.dataset.nummer || find("main").dataset.nummer + "." + (i + 1);
    link.textContent = heading.textContent;
    link.dataset.nummer = number;
    const label = document.createElement("span");
    label.className = "nummer";
    label.textContent = number;
    heading.prepend(label);
    link.onclick = event => {
      event.preventDefault();
      if (!reading && i > frontier) start(i);
      else jump(i);
    };
    const button = document.createElement("button");
    button.textContent = "Start";
    button.setAttribute("aria-label", "Start bei " + link.textContent);
    button.onclick = () => start(i);
    item.append(link, button);
    list.append(item);
    const blocks = [...section.querySelectorAll("[data-step]")].filter(
      block => !block.parentElement.closest("[data-loesung]"));
    const steps = [...new Set(blocks.map(b => Number(b.dataset.step)))].sort((a,b) => a-b);
    return {section, link, blocks, steps, pos: 0};
  });

  function menu(open) {
    document.body.classList.toggle("offen", open);
    find("#menu").setAttribute("aria-expanded", open);
    if (open) scrollMenuToActive();
  }
  menu(false);
  const root = document.documentElement;
  const grip = find("#griff");
  let preferredWidth = 350;
  function resizeMenu(width) {
    const max = Math.floor(root.clientWidth * .5);
    const min = Math.min(max, 250);
    preferredWidth = width;
    const current = Math.max(min, Math.min(max, width));
    root.style.setProperty("--nav", current + "px");
    grip.setAttribute("aria-valuemin", min);
    grip.setAttribute("aria-valuemax", max);
    grip.setAttribute("aria-valuenow", current);
  }
  grip.onpointerdown = event => {
    event.preventDefault();
    grip.setPointerCapture(event.pointerId);
  };
  grip.onpointermove = event => {
    if (grip.hasPointerCapture(event.pointerId)) resizeMenu(event.clientX);
  };
  grip.onkeydown = event => {
    if (!["ArrowLeft","ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    resizeMenu(Number(grip.getAttribute("aria-valuenow")) + (event.key === "ArrowLeft" ? -12 : 12));
  };
  grip.ondblclick = () => resizeMenu(350);
  resizeMenu(preferredWidth);
  window.addEventListener("resize", () => resizeMenu(preferredWidth));

  const baseSize = parseFloat(getComputedStyle(find("main > section")).fontSize);
  let fontDelta = 0;
  function changeFont(delta) {
    fontDelta = Math.max(10 - baseSize, Math.min(120 - baseSize, fontDelta + delta));
    root.style.setProperty("--schrift", fontDelta + "px");
    find("#kleiner").disabled = baseSize + fontDelta <= 10;
    find("#groesser").disabled = baseSize + fontDelta >= 120;
  }
  find("#kleiner").onclick = () => changeFont(-1);
  find("#groesser").onclick = () => changeFont(1);
  new ResizeObserver(() => {
    root.style.setProperty("--bar", find("footer").offsetHeight + "px");
  }).observe(find("footer"));
  find("#menu").onclick = () => menu(!document.body.classList.contains("offen"));
  find("#theme").onclick = () => window.MTGSiteTheme.toggle();
  find("#voll").hidden = !document.fullscreenEnabled;
  find("#voll").onclick = () => document.fullscreenElement
    ? document.exitFullscreen() : document.documentElement.requestFullscreen();

  function render(page, index) {
    page.section.hidden = !reading && index > frontier;
    page.section.classList.toggle("aktuell", !reading && index === frontier);
    for (const block of page.blocks) {
      const visible = reading || page.steps.indexOf(+block.dataset.step) < page.pos;
      block.classList.toggle("verdeckt", !visible);
      if (!visible && block.matches("details.formelhilfe")) block.open = false;
    }
    for (const board of page.section.querySelectorAll("[data-tafel]")) {
      if (board.closest(".verdeckt, section[hidden]") &&
          (board.matches(".bearbeiten") || board.querySelector('.bildtools > button[aria-pressed="true"]'))) {
        board.dispatchEvent(new Event("reset-images"));
      }
    }
  }

  function setReading(value) {
    reading = value;
    find("#modus").setAttribute("aria-pressed", reading);
    document.body.classList.toggle("lesen", reading);
  }

  function start(index) {
    answers.forEach(a => a.close());
    setReading(false);
    frontier = index;
    pages.forEach((page, i) => {
      page.pos = i < index ? page.steps.length : 0;
      page.section.querySelectorAll("details").forEach(d => d.open = false);
      page.section.querySelectorAll("[data-tafel]").forEach(b => b.dispatchEvent(new Event("reset-images")));
      render(page, i);
    });
    jump(index);
  }

  function controls() {
    for (const {box, close} of answers) {
      if (box.closest(".verdeckt, section[hidden]")) close();
    }
    const page = pages[active];
    find("output").textContent = reading ? (active+1) + " / " + pages.length
      : page.pos + " / " + page.steps.length;
    find("#zurueck").disabled = !active && (reading || !page.pos);
    find("#weiter").disabled = active === pages.length-1 && (reading || page.pos === page.steps.length);
    find("#alle").disabled = page.pos === page.steps.length;
    for (const p of pages) {
      p.section.classList.toggle("aktiv", p === page);
      if (p === page) p.link.setAttribute("aria-current", "location");
      else p.link.removeAttribute("aria-current");
    }
    if (document.body.classList.contains("offen")) scrollMenuToActive();
  }

  function scrollMenuToActive() {
    const nav = find("nav");
    const rect = pages[active].link.getBoundingClientRect();
    const bounds = nav.getBoundingClientRect();
    if (rect.bottom > bounds.bottom || rect.top < bounds.top)
      nav.scrollTop += rect.top - (bounds.top + bounds.height / 2);
  }

  // Eigene Scrollbewegungen sollen den gewählten Abschnitt nicht wechseln.
  let lastY = window.scrollY;
  function reveal(elements) {
    const boxes = elements.map(el => el.getBoundingClientRect()).filter(b => b.height);
    if (!boxes.length) return;
    const top = Math.min(...boxes.map(b => b.top));
    const bottom = Math.max(...boxes.map(b => b.bottom));
    const limit = find("footer").getBoundingClientRect().top - 12;
    if (top < 0 || bottom - top > limit) window.scrollBy(0, top - 8);
    else if (bottom > limit) window.scrollBy(0, bottom - limit);
    lastY = window.scrollY;
  }

  function jump(index, direct = true) {
    active = index;
    const section = pages[index].section;
    if (direct) section.scrollIntoView();
    else reveal([section.querySelector("h2")]);
    lastY = window.scrollY;
    controls();
  }

  function setStep(pos) {
    const page = pages[active];
    page.pos = pos;
    frontier = active;
    pages.forEach(render);
    controls();
    if (!pos) reveal([page.section.querySelector("h2")]);
    else reveal(page.blocks.filter(b => +b.dataset.step === page.steps[pos-1]));
  }

  function move(delta) {
    const page = pages[active];
    const next = page.pos + delta;
    if (!reading && next >= 0 && next <= page.steps.length) setStep(next);
    else if (pages[active+delta]) {
      if (!reading) {
        frontier = active + delta;
        if (delta > 0) pages[frontier].pos = 0;
        pages.forEach(render);
      }
      jump(active+delta, false);
    }
  }

  find("#weiter").onclick = () => move(1);
  find("#zurueck").onclick = () => move(-1);
  find("#reset").onclick = () => {
    pages[active].section.querySelectorAll("details").forEach(d => d.open = false);
    pages[active].section.querySelectorAll("[data-tafel]").forEach(b => b.dispatchEvent(new Event("reset-images")));
    setStep(0);
  };
  find("#alle").onclick = () => setStep(pages[active].steps.length);
  find("#modus").onclick = () => {
    setReading(!reading);
    pages.forEach(render);
    jump(reading ? active : frontier);
  };

  document.addEventListener("keydown", event => {
    if (document.querySelector("dialog[open]")) return;
    if (event.key === "Escape" && find(".formelhilfe[open]")) {
      find(".formelhilfe[open]").open = false;
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey || event.target.closest("input,textarea,select,[contenteditable]")) return;
    if (event.key === "Escape") menu(false);
    if (event.key === " " && event.target.closest("summary,button") && keyboardFocus) return;
    if (["ArrowRight", "ArrowLeft", " "].includes(event.key)) {
      event.preventDefault();
      move(event.key === "ArrowLeft" ? -1 : 1);
    }
  });

  // Nach einem Mausklick bleibt die Leertaste eine Präsentationstaste.
  let keyboardFocus = false;
  document.addEventListener("pointerdown", () => keyboardFocus = false);
  document.addEventListener("keydown", event => {
    if (event.key === "Tab") keyboardFocus = true;
  });

  pages.forEach(({section}, index) => {
    section.addEventListener("click", () => {
      active = index;
      controls();
    });
  });
  function track() {
    if (!reading || window.scrollY === lastY) return;
    lastY = window.scrollY;
    const threshold = find("footer").getBoundingClientRect().top / 3;
    const index = Math.ceil(lastY + innerHeight) >= document.documentElement.scrollHeight ? pages.length-1 : pages.findLastIndex(p => p.section.getBoundingClientRect().top <= threshold);
    if (index >= 0 && active !== index) {
      active = index;
      controls();
    }
  }
  window.addEventListener("scroll", track, {passive:true});
  window.addEventListener("resize", track);
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      entry.target.classList.remove("wartet");
      observer.unobserve(entry.target);
    }
  }, {rootMargin:"0px 0px -70px"});
  document.querySelectorAll("[data-scroll]").forEach(block => {
    block.classList.add("wartet");
    observer.observe(block);
  });
  pages.forEach(render);
  controls();
  function followHash() {
    const index = pages.findIndex(p => "#" + p.section.id === location.hash);
    if (index >= 0) start(index);
  }
  window.addEventListener("load", followHash);
  window.addEventListener("hashchange", followHash);
})();
