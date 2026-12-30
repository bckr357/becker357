(() => {
  const target = document.querySelector("[data-tool-home]");
  if (!target) return;
  const mode = new URLSearchParams(location.search).get("unterricht");
  if (window.parent !== window && mode) {
    const style = document.createElement("style");
    style.textContent = `
      html.unterricht-fokus :is(.visualization-tool-home,h1,#fullscreen) { display:none!important }
      html.unterricht-fokus header[data-tool-home]:not(:has(button:not(#fullscreen),input,select,label,a:not(.visualization-tool-home))) { display:none!important }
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

  const home = document.createElement("a");
  home.className = "site-home-button visualization-tool-home";
  home.href = "../../index.html";
  home.target = "_top";
  home.setAttribute("aria-label", "Zur Startseite");
  home.title = "Zur Startseite";
  home.innerHTML = `
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M3 10.5 12 3l9 7.5M5 9v12h5v-6h4v6h5V9" />
    </svg>
  `;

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
