(() => {
  const project = JSON.parse(document.getElementById("projekt").textContent);
  if (project.style === "folien")
    document.documentElement.classList.add("folien");
  const design = document.body.hasAttribute("data-entwurf");
  const main = document.querySelector("main");
  const { node, block } = Baukasten;
  for (const key of Object.keys(Baukasten.palette)) {
    const color = project.colors?.[key];
    if (/^#[a-f0-9]{6}$/i.test(color))
      document.documentElement.style.setProperty("--" + key, color);
  }
  document.title = document.querySelector(".titel").textContent = project.title;
  main.dataset.nummer = project.start;
  for (const [i, page] of project.pages.entries()) {
    const section = node("section");
    section.id = "abschnitt-" + (i + 1);
    section.dataset.kapitel = page.chapter || "";
    section.dataset.nummer = Baukasten.numbering(project, i);
    if (!section.dataset.nummer) section.dataset.ohneNummer = "";
    if (page.grid) {
      section.classList.add("papier", "abschnitt-raster");
      section.style.setProperty(
        "--karo-px",
        Math.min(100, Math.max(4, +page.size || 36)) + "px",
      );
      section.style.setProperty(
        "--zeilen",
        Math.min(100, Math.max(1, +page.rows || 12)),
      );
    }
    const heading = node("h2", page.exercise ? "uebung" : "", page.title);
    heading.hidden = !!page.continuation;
    if (page.exercise && project.style === "folien") {
      const description = (page.title || "").replace(/^Übung\s*/i, "");
      heading.className = "auftragszeile";
      heading.replaceChildren(
        node("span", "auftragslabel", "Übung "),
        node("span", "", description),
      );
    }
    if (design) heading.prepend(node("span", "nummer", page.number));
    const pageIndex = design ? (project.previewPageIndex ?? i) : i;
    const topTitle = pageIndex === 0 ? project.title : page.heading;
    if (topTitle) section.append(node("h1", "", topTitle));
    section.append(heading);
    page.blocks.forEach((b, index) => {
      const el = block(b);
      if (design) {
        el.dataset.block = index;
        if (b.kind === "Zwei Spalten" || b.kind === "Bild") {
          const targets =
            b.kind === "Bild"
              ? [el]
              : el.matches(".designer-spalten")
                ? el.children
                : el.querySelector(".designer-spalten")?.children || [];
          [...targets].slice(0, 2).forEach((target, column) => {
            target.classList.add("ablage");
            target.addEventListener("dragover", (event) => {
              event.preventDefault();
              target.classList.add("darueber");
            });
            target.addEventListener("dragleave", () =>
              target.classList.remove("darueber"),
            );
            target.addEventListener("drop", (event) => {
              event.preventDefault();
              target.classList.remove("darueber");
              const file = event.dataTransfer.files[0];
              const placeholder = event.target.closest(".designer-bild");
              const replace = placeholder
                ? [...target.children].indexOf(placeholder)
                : -1;
              if (file)
                parent.postMessage(
                  { image: file, index, column, replace },
                  "*",
                );
            });
          });
        }
        el.addEventListener(
          "click",
          () => parent.postMessage({ select: index }, "*"),
          true,
        );
        for (const board of [el, ...el.querySelectorAll("[data-tafel]")]) {
          if (!board.hasAttribute("data-tafel")) continue;
          board.removeAttribute("data-basis");
          const report = () => {
            if (board.readState)
              parent.postMessage(
                { board: board.boardState.id, state: board.readState() },
                "*",
              );
          };
          for (const type of [
            "change",
            "click",
            "lostpointercapture",
            "input",
            "bildwechsel",
          ])
            board.addEventListener(type, () => setTimeout(report));
        }
      }
      section.append(el);
    });
    main.append(section);
  }
  if (design) {
    addEventListener("message", (e) => {
      if (e.source !== parent || !Number.isInteger(e.data?.focusBlock)) return;
      const selected = main.querySelector(
        '[data-block="' + e.data.focusBlock + '"]',
      );
      main.querySelector(".gewaehlt")?.classList.remove("gewaehlt");
      selected?.classList.add("gewaehlt");
      if (e.data.scroll) selected?.scrollIntoView({ block: "nearest" });
    });
    parent.postMessage({ ready: true }, "*");
  }
})();
