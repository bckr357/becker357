(() => {
  const catalog = document.querySelector("#catalog");
  const workspace = document.querySelector("#workspace");
  const tools = new Map();
  const title = document.title;

  for (const link of catalog.querySelectorAll("a[data-file]")) {
    const name = link.querySelector("b").textContent;
    const src = "tools/" + link.dataset.file;
    tools.set(link.hash, { name, src, link });
  }

  tools.set("#gleichungsloeser", tools.get("#gleichungswaage"));

  function showTool() {
    const tool = tools.get(
      location.hash === "#baumdiagramm-zeichner"
        ? "#baumdiagramm"
        : location.hash,
    );
    catalog.hidden = !!tool;
    workspace.hidden = !tool;
    document.title = tool ? tool.name + " - Visualisierung" : title;
    window.scrollTo(0, 0);
    if (!tool) {
      const last = tools.get(workspace.dataset.active);
      if (last) {
        last.link.focus();
      }
      return;
    }
    const toolHash = tool.link.hash;
    // Keep the current exercise when briefly visiting the overview.
    if (workspace.dataset.active !== toolHash) {
      const frame = document.createElement("iframe");
      frame.title = tool.name;
      frame.allowFullscreen = true;
      frame.src = tool.src;
      workspace.replaceChildren(frame);
      workspace.dataset.active = toolHash;
    }
    workspace.firstElementChild.focus({ preventScroll: true });
  }

  window.addEventListener("hashchange", showTool);
  showTool();
})();
