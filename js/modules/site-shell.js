/**
 * MTG Site Shell – seitenübergreifende Hamburger-Navigation
 * Läuft auf allen Seiten ohne Vue/MathJax-Abhängigkeit.
 */
(function () {
  "use strict";

  const MODULES = [
    {
      key: "home",
      label: "Startseite",
      icon: "home",
      url: "index.html",
      desc: "Alle Module im Überblick",
    },
    {
      key: "quiz-auto",
      label: "Mathe-Quiz",
      icon: "target",
      url: "quiz-auto/",
      desc: "Frei üben oder mit Anmeldung lernen",
    },
    {
      key: "generator",
      label: "Arbeitsblatt-Generator",
      icon: "sheet",
      url: "generator/",
      desc: "Arbeitsblätter und Aufgaben erstellen",
    },
    {
      key: "lexikon",
      label: "Mathe-Lexikon",
      icon: "book",
      url: "lexikon/",
      desc: "Begriffe und Beispiele",
    },
    {
      key: "visualisierung",
      label: "Interaktive Werkzeuge",
      icon: "chart",
      url: "visualisierung/",
      desc: "Mathematische Konzepte visualisieren",
    },
  ];

  let _drawer = null;
  const navigationOnly = document.currentScript?.hasAttribute(
    "data-navigation-only",
  );

  const root = new URL("../../", document.currentScript.src);

  function getBaseHref() {
    return root.href;
  }

  function getCurrentKey() {
    const path = location.pathname.slice(root.pathname.length);
    if (!path) return "home";
    if (path === "quiz-auto/teacher-dashboard.html") return "teacher-dashboard";
    return MODULES.find((mod) => path.startsWith(mod.url))?.key;
  }

  function createMenuButton() {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "site-hamburger";
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-controls", "module-navigation");
    button.setAttribute("aria-label", "Module öffnen");
    button.title = "Module";
    button.innerHTML = '<span class="ui-icon ui-icon--menu" aria-hidden="true"></span>';
    return button;
  }

  function openNav(trigger) {
    if (!_drawer || _drawer.open) return;
    const rect = trigger?.getBoundingClientRect?.();
    const close = _drawer.querySelector(".site-nav-close");
    if (rect) {
      Object.assign(close.style, {
        position: "fixed",
        left: "clamp(0px, " + rect.left + "px, 100vw - " + rect.width + "px)",
        top: "clamp(0px, " + rect.top + "px, 100dvh - " + rect.height + "px)",
        width: rect.width + "px",
        height: rect.height + "px",
      });
    } else close.removeAttribute("style");
    _drawer.showModal();
    document.body.classList.add("site-nav-is-open");
    // Wrapped toolbars can place the trigger alongside the list.
    const header = _drawer.querySelector(".site-nav-header");
    _drawer.scrollTop = 0;
    const clearance = rect && rect.bottom > header.getBoundingClientRect().bottom
      ? Math.min(innerWidth - rect.left + 6, _drawer.clientWidth / 3)
      : 10;
    _drawer.style.setProperty("--menu-clearance", clearance + "px");
    close.focus();
  }

  function closeNav() {
    _drawer?.close();
  }

  function themeButton() {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ui-theme";
    const update = () => {
      const dark = window.MTGSiteTheme.isDark();
      button.title = dark
        ? "Hellen Modus aktivieren"
        : "Dunklen Modus aktivieren";
      button.setAttribute("aria-label", button.title);
      button.innerHTML =
        '<span aria-hidden="true" class="ui-icon ui-icon--' +
        (dark ? "sun" : "moon") +
        '"></span>';
    };
    update();
    window.MTGSiteTheme.onChange(update);
    button.addEventListener("click", () => window.MTGSiteTheme.toggle());
    return button;
  }

  function buildDrawer() {
    const activeKey = getCurrentKey();
    const base = getBaseHref();

    const drawer = document.createElement("dialog");
    drawer.className = "site-nav-drawer";
    drawer.id = "module-navigation";
    drawer.setAttribute("aria-label", "Module");
    drawer.addEventListener("close", () =>
      document.body.classList.remove("site-nav-is-open"),
    );
    drawer.addEventListener("click", (e) => {
      if (
        e.target === drawer &&
        e.clientX < drawer.getBoundingClientRect().left
      )
        closeNav();
    });

    const hdr = document.createElement("div");
    hdr.className = "site-nav-header";

    const title = document.createElement("span");
    title.className = "site-nav-title";
    title.textContent = "Module";

    const closeBtn = document.createElement("button");
    closeBtn.className = "site-nav-close";
    closeBtn.setAttribute("aria-label", "Menü schließen");
    closeBtn.innerHTML =
      '<span aria-hidden="true" class="ui-icon ui-icon--cross"></span>';
    closeBtn.addEventListener("click", closeNav);

    hdr.appendChild(title);
    hdr.append(themeButton(), closeBtn);

    const nav = document.createElement("nav");
    nav.className = "site-nav-list";
    nav.setAttribute("aria-label", "Hauptnavigation");

    MODULES.forEach(function (mod) {
      const a = document.createElement("a");
      if (window.parent !== window) a.target = "_top";
      a.href = base + mod.url + (mod.url.endsWith("/") ? "index.html" : "");
      a.className =
        "site-nav-item" + (mod.key === activeKey ? " is-active" : "");
      a.setAttribute("aria-current", mod.key === activeKey ? "page" : "false");
      a.innerHTML =
        '<span class="site-nav-item-icon" aria-hidden="true">' +
        '<span class="ui-icon ui-icon--' +
        mod.icon +
        '"></span>' +
        "</span>" +
        '<span class="site-nav-item-text">' +
        "<strong>" +
        mod.label +
        "</strong>" +
        "<span>" +
        mod.desc +
        "</span>" +
        "</span>";
      nav.appendChild(a);
    });

    drawer.appendChild(hdr);
    drawer.appendChild(nav);
    return drawer;
  }

  function initCookieNotice() {
    const CONSENT_KEY = "mtg_cookie_notice";

    let consentGiven = false;
    try {
      consentGiven = localStorage.getItem(CONSENT_KEY) === "acknowledged";
    } catch (error) {
      consentGiven = false;
    }

    if (consentGiven) return;

    const notice = document.createElement("aside");
    notice.className = "cookie-notice";
    notice.setAttribute("role", "dialog");
    notice.setAttribute("aria-modal", "false");
    notice.setAttribute("aria-labelledby", "cookie-notice-title");
    notice.innerHTML = `
            <div class="cookie-notice__text">
                <strong id="cookie-notice-title">Hinweis zu Cookies und lokalen Daten</strong>
                <span class="cookie-notice__body">
                  <span class="cookie-notice__message">
                    Für Anmeldung und Sitzungsverwaltung nutzen wir technisch notwendige Browserdaten und Firebase.
                    Wir setzen keine Werbe- oder Analyse-Cookies ein.
                  </span>
                    <button type="button" class="cookie-notice__privacy">Mehr zum Datenschutz</button>
                </span>
            </div>
            <button type="button" class="cookie-notice__accept">Verstanden</button>
        `;

    function closeNotice() {
      try {
        localStorage.setItem(CONSENT_KEY, "acknowledged");
      } catch (error) {
        // Die Sitzung bleibt nutzbar, wenn der Browser lokalen Speicher sperrt.
      }
      notice.remove();
    }

    notice
      .querySelector(".cookie-notice__accept")
      .addEventListener("click", closeNotice);
    notice
      .querySelector(".cookie-notice__privacy")
      .addEventListener("click", function () {
        const footer = document.querySelector(".site-footer");
        if (!footer) return;
        footer.classList.add("is-open");
        const toggle = footer.querySelector(".site-footer__toggle");
        if (toggle) toggle.setAttribute("aria-expanded", "true");
        footer.scrollIntoView({ behavior: "smooth", block: "end" });
      });

    document.body.appendChild(notice);
  }

  function init() {
    _drawer = buildDrawer();
    document.body.append(_drawer);
    document.addEventListener("click", (e) => {
      const trigger = e.target.closest(".site-hamburger");
      if (trigger) openNav(trigger);
    });
    const bar = document.querySelector("[data-site-bar]");
    if (bar) {
      const nav = document.createElement("nav");
      nav.setAttribute("aria-label", "Schnellzugriff");
      for (const [key, label] of [
        ["quiz-auto", "Üben"],
        ["generator", "Arbeitsblätter"],
        ["lexikon", "Lexikon"],
        ["visualisierung", "Werkzeuge"],
      ]) {
        const link = document.createElement("a");
        link.href =
          getBaseHref() +
          MODULES.find((mod) => mod.key === key).url +
          "index.html";
        link.textContent = label;
        if (key === getCurrentKey()) link.setAttribute("aria-current", "page");
        nav.append(link);
      }
      bar.append(nav, themeButton(), bar.querySelector(".site-hamburger"));
    }
    if (navigationOnly) return;
    initCookieNotice();

    if (!document.querySelector(".site-footer")) {
      const footer = document.createElement("footer");
      footer.className = "site-footer";
      footer.setAttribute("role", "contentinfo");
      footer.innerHTML = `
                <div class="site-footer__inner">
                    <button type="button" class="site-footer__toggle" aria-expanded="false" aria-controls="site-footer-content">
                        Impressum und Datenschutz
                    </button>
                    <div id="site-footer-content" class="site-footer__content">
                        <div class="site-footer__grid">
                            <div>
                                <strong>Verantwortlich für den Inhalt:</strong><br>
                                Marko Becker<br>
                                Oberschule "Katharina Peters" Zwönitz<br>
                                E-Mail: post@becker357.de
                            </div>
                            <div>
                                <strong>Datenschutz:</strong><br>
                                Bei einer Anmeldung werden Name, Klasse, Klassenstufe, Schülercode, Anmeldestatus, Aufgabenfortschritt, Übungsergebnisse und der Live-Anwesenheitsstatus zur Bereitstellung der Lernfunktionen verarbeitet. Diese Daten werden in der Firebase-Authentifizierung und der Firebase Realtime Database gespeichert. Verantwortlich für die Datenverarbeitung ist die oben genannte Stelle.
                            </div>
                            <div>
                                <strong>Gespeicherte Browserdaten:</strong><br>
                                Zur dauerhaften Anmeldung und Sitzungsverwaltung verwendet Firebase technisch notwendige Browserdaten, insbesondere Firebase-Sitzungsdaten und den Eintrag <code>mtg_login_mode</code> im Local Storage. Die Sitzung kann über „Abmelden“ beendet werden; gespeicherte Daten können zusätzlich über die Einstellungen des Browsers gelöscht werden.
                            </div>
                            <div>
                                <strong>Empfänger und Zweck:</strong><br>
                                Die Daten werden für Anmeldung, Fortschrittsanzeige, Aufgabenverwaltung und Anwesenheit genutzt. Anbieter ist Google Ireland Limited bzw. Google LLC über Google Firebase. Es werden keine Angaben zu Werbe- oder Analysezwecken genutzt.
                            </div>
                            <div>
                                <strong>Ihre Rechte:</strong><br>
                                Sie können Auskunft, Berichtigung, Löschung oder Einschränkung der Verarbeitung verlangen. Außerdem besteht ein Beschwerderecht bei der zuständigen Datenschutzaufsichtsbehörde. Anfragen richten Sie bitte an post@becker357.de.
                            </div>
                            <div>
                                <strong>Hinweis:</strong><br>
                                Die bereitgestellten Materialien dienen ausschließlich der Verwendung im Zusammenhang mit dem Unterricht und werden ohne Gewähr für Vollständigkeit, Richtigkeit und Aktualität bereitgestellt.
                            </div>
                        </div>
                    </div>
                </div>
            `;

      const toggle = footer.querySelector(".site-footer__toggle");
      const content = footer.querySelector(".site-footer__content");
      toggle.addEventListener("click", function () {
        const isOpen = footer.classList.toggle("is-open");
        toggle.setAttribute("aria-expanded", String(isOpen));
      });

      document.body.appendChild(footer);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.MTGSiteShell = { openNav, closeNav, createMenuButton };
  window.MTGSiteShellModule = window.MTGSiteShell;
})();
