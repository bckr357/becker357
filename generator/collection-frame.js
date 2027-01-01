(() => {
  if (window.parent === window) {
    for (const file of ["typography", "shell"]) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "../../css/" + file + ".css";
      document.head.append(link);
    }
    const theme = document.createElement("script");
    theme.src = "../../js/modules/site-theme.js";
    const shell = document.createElement("script");
    shell.src = "../../js/modules/site-shell.js";
    shell.dataset.navigationOnly = "";
    shell.onload = () => {
      const button = window.MTGSiteShell.createMenuButton();
      button.classList.add("collection-menu");
      document.body.prepend(button);
    };
    theme.async = shell.async = false;
    document.head.append(theme, shell);
    return;
  }
  if (location.hash !== "#generator") return;

  const base = document.createElement("base");
  base.target = "_blank";
  document.head.append(base);
  const style = document.createElement("style");
  style.textContent = `
    html { overflow: hidden; }
    body { display: flow-root; margin: 0; padding: 0; max-width: none; }
    main > h1, main > section:only-of-type > h2 { display: none; }
    section:last-child { margin-bottom: 0; }
    @media (max-width: 420px) { th, td { padding: .5rem .2rem; } }
    @media (prefers-color-scheme: dark) {
      html, body, section { background: #1e293b; color: #e2e8f0; }
      section, th, td { border-color: #475569; }
      thead, tbody tr:nth-child(even) { background: #253449; }
      tbody tr:hover { background: #334155; }
      a { color: #86efac; }
      a:hover, [data-column="practice"] a { background: #17392e; }
      [data-column="practice"] a:hover { background: #23513f; }
    }
  `;
  document.head.append(style);

  // Local files have opaque origins. The generator checks the sending window.
  const observer = new ResizeObserver(() => {
    const collectionHeight = Math.ceil(
      document.body.getBoundingClientRect().height,
    );
    window.parent.postMessage({ collectionHeight }, "*");
  });
  observer.observe(document.body);
})();
