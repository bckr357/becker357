(() => {
  const storageKey = "mtg-site-theme";
  const legacyKey = "quiz-auto-theme";
  const root = document.documentElement;
  const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
  const changeEvent = "mtg-theme-change";
  const isTheme = (value) => value === "dark" || value === "light";

  function readPreference() {
    try {
      const saved = localStorage.getItem(storageKey);
      if (isTheme(saved)) return saved;
      const legacy = localStorage.getItem(legacyKey);
      if (isTheme(legacy)) return legacy;
    } catch {}
    return null;
  }

  let preference = readPreference();

  function applyTheme() {
    const theme = preference ?? (systemTheme.matches ? "dark" : "light");
    if (root.dataset.theme === theme) return;
    root.dataset.theme = theme;
    window.dispatchEvent(
      new CustomEvent(changeEvent, { detail: theme === "dark" }),
    );
  }

  function refreshPreference() {
    preference = readPreference();
    applyTheme();
  }

  function setDark(dark) {
    preference = dark ? "dark" : "light";
    try {
      localStorage.setItem(storageKey, preference);
    } catch {}
    applyTheme();
  }

  const isDark = () => root.dataset.theme === "dark";
  window.MTGSiteTheme = {
    isDark,
    setDark,
    toggle: () => setDark(!isDark()),
    onChange(callback) {
      window.addEventListener(changeEvent, (event) => callback(event.detail));
    },
  };

  systemTheme.addEventListener("change", applyTheme);
  window.addEventListener("storage", (event) => {
    if (
      event.key === storageKey ||
      event.key === legacyKey ||
      event.key === null
    )
      refreshPreference();
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) refreshPreference();
  });
  applyTheme();
})();
