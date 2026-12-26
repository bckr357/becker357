(() => {
  if (window.parent === window || location.hash !== "#generator") return;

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
  `;
  document.head.append(style);

  // Local files have opaque origins. The generator checks the sending window.
  const observer = new ResizeObserver(() => {
    const collectionHeight = Math.ceil(document.body.getBoundingClientRect().height);
    window.parent.postMessage({ collectionHeight }, "*");
  });
  observer.observe(document.body);
})();
