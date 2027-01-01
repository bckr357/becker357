(() => {
  const target = document.querySelector("[data-tool-home]");
  if (!target) return;
  const mode = new URLSearchParams(location.search).get("unterricht");
  if (window.parent !== window && mode) {
    const style = document.createElement("style");
    style.textContent = `
      html.unterricht-fokus :is(.visualization-tool-home,h1,#fullscreen) { display:none!important }
      html.unterricht-fokus header[data-tool-home]:not(:has(button:not(#fullscreen,.visualization-tool-home),input,select,label,a:not(.visualization-tool-home))) { display:none!important }
      html.unterricht-fokus body { margin:0; max-width:none }
    `;
    document.head.append(style);
    function setFocus(value) {
      document.documentElement.classList.toggle("unterricht-fokus", value);
      window.dispatchEvent(new Event("resize"));
    }
    setFocus(mode === "fokus");
    window.addEventListener("message", event => {
      if (event.source === parent && typeof event.data?.unterrichtFokus === "boolean")
        setFocus(event.data.unterrichtFokus);
    });
  }

  const home = window.MTGSiteShell.createMenuButton();
  home.classList.add("visualization-tool-home");

  if (target.dataset.toolHome === "fixed") {
    home.classList.add("visualization-tool-home--fixed");
    document.body.append(home);
    return;
  }

  if (target.dataset.toolHome === "toolbar") {
    target.append(home);
    return;
  }

  const row = document.createElement("div");
  row.className = "visualization-tool-home-row";
  target.before(row);
  row.append(target, home);
})();
