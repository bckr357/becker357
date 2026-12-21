/**
 * MTG Site Shell – seitenübergreifende Hamburger-Navigation
 * Läuft auf allen Seiten ohne Vue/MathJax-Abhängigkeit.
 */
(function () {
    'use strict';

    const MODULES = [
        {
            key: 'home',
            label: 'Startseite',
            icon: '🏠',
            url: 'index.html',
            desc: 'Alle Module im Überblick'
        },
        {
            key: 'generator',
            label: 'Aufgabengenerator',
            icon: '📝',
            url: 'generator/',
            desc: 'Aufgaben ohne TR & TW'
        },
        {
            key: 'visualisierung',
            label: 'Visualisierung',
            icon: '📊',
            url: 'visualisierung/',
            desc: 'Interaktive Mathe-Werkzeuge'
        },
        {
            key: 'quiz',
            label: 'Quiz für die ganze Klasse',
            icon: '⚔️',
            url: 'quiz/',
            desc: 'Gemeinsam im Unterricht spielen'
        },
        {
            key: 'quiz-auto',
            label: 'Mathe-Quiz',
            icon: '🎯',
            url: 'quiz-auto/',
            desc: 'Kostenloses freies Üben'
        },
        {
            key: 'teacher-dashboard',
            label: 'Lehrer-Dashboard',
            icon: '👩‍🏫',
            url: 'quiz-auto/teacher-dashboard.html',
            desc: 'Klassen und Anwesenheit'
        }
    ];

    let _drawer = null;
    let _overlay = null;

    function getBaseHref() {
        // Zuverlässig für file:// (Windows) UND http:// (Live Server):
        // Prüfe nur, ob das letzte Verzeichnis-Segment ein bekannter Unterordner ist.
        const path = window.location.pathname;
        const dir = path.substring(0, path.lastIndexOf('/'));
        const lastSegment = dir.split('/').filter(Boolean).pop() || '';
        const SUBFOLDERS = ['generator', 'generator-plus', 'quiz', 'quiz-auto', 'kompetenzraster', 'rechner-tools', 'visualisierung'];
        return SUBFOLDERS.includes(lastSegment) ? '../' : '';
    }

    function getCurrentKey() {
        const path = window.location.pathname;
        const dir = path.substring(0, path.lastIndexOf('/'));
        const lastSegment = dir.split('/').filter(Boolean).pop() || '';

        const dirMap = {
            'generator': 'generator',
            'quiz': 'quiz',
            'quiz-auto': 'quiz-auto',
            'visualisierung': 'visualisierung'
        };
        if (window.location.pathname.endsWith('/teacher-dashboard.html')) return 'teacher-dashboard';
        return dirMap[lastSegment] ?? 'home';
    }

    function openNav() {
        if (!_drawer) return;
        _drawer.classList.add('is-open');
        _overlay.classList.add('is-open');
        document.body.classList.add('site-nav-is-open');
        const first = _drawer.querySelector('.site-nav-item');
        if (first) first.focus();
    }

    function closeNav() {
        if (!_drawer) return;
        _drawer.classList.remove('is-open');
        _overlay.classList.remove('is-open');
        document.body.classList.remove('site-nav-is-open');
        const btn = document.querySelector('.site-hamburger');
        if (btn) btn.focus();
    }

    function buildDrawer() {
        const activeKey = getCurrentKey();
        const base = getBaseHref();

        const drawer = document.createElement('div');
        drawer.className = 'site-nav-drawer';
        drawer.setAttribute('aria-hidden', 'true');

        const hdr = document.createElement('div');
        hdr.className = 'site-nav-header';

        const title = document.createElement('span');
        title.className = 'site-nav-title';
        title.textContent = 'Module';

        const closeBtn = document.createElement('button');
        closeBtn.className = 'site-nav-close';
        closeBtn.setAttribute('aria-label', 'Menü schließen');
        closeBtn.innerHTML = '&#x2715;';
        closeBtn.addEventListener('click', closeNav);

        hdr.appendChild(title);
        hdr.appendChild(closeBtn);

        const nav = document.createElement('nav');
        nav.className = 'site-nav-list';
        nav.setAttribute('aria-label', 'Hauptnavigation');

        MODULES.forEach(function (mod) {
            const a = document.createElement('a');
            a.href = base + mod.url;
            a.className = 'site-nav-item' + (mod.key === activeKey ? ' is-active' : '');
            a.setAttribute('aria-current', mod.key === activeKey ? 'page' : 'false');
            a.innerHTML =
                '<span class="site-nav-item-icon" aria-hidden="true">' + mod.icon + '</span>' +
                '<span class="site-nav-item-text">' +
                '<strong>' + mod.label + '</strong>' +
                '<span>' + mod.desc + '</span>' +
                '</span>';
            nav.appendChild(a);
        });

        drawer.appendChild(hdr);
        drawer.appendChild(nav);
        return drawer;
    }

    function initCookieNotice() {
        const CONSENT_KEY = 'mtg_cookie_notice';

        let consentGiven = false;
        try {
            consentGiven = localStorage.getItem(CONSENT_KEY) === 'acknowledged';
        } catch (error) {
            consentGiven = false;
        }

        if (consentGiven) return;

        const notice = document.createElement('aside');
        notice.className = 'cookie-notice';
        notice.setAttribute('role', 'dialog');
        notice.setAttribute('aria-modal', 'false');
        notice.setAttribute('aria-labelledby', 'cookie-notice-title');
        notice.innerHTML = `
            <div class="cookie-notice__text">
                <strong id="cookie-notice-title">Hinweis zu Cookies und lokalen Daten</strong>
                <span>
                    Diese Website verwendet für die Anmeldung und Sitzungsverwaltung technisch notwendige Browserdaten sowie Firebase-Dienste.
                    Es werden keine Cookies für Werbung oder Analyse eingesetzt.
                    <button type="button" class="cookie-notice__privacy">Mehr zum Datenschutz</button>
                </span>
            </div>
            <button type="button" class="cookie-notice__accept">Verstanden</button>
        `;

        function closeNotice() {
            try {
                localStorage.setItem(CONSENT_KEY, 'acknowledged');
            } catch (error) {
                // Die Sitzung bleibt nutzbar, wenn der Browser lokalen Speicher sperrt.
            }
            notice.remove();
        }

        notice.querySelector('.cookie-notice__accept').addEventListener('click', closeNotice);
        notice.querySelector('.cookie-notice__privacy').addEventListener('click', function () {
            const footer = document.querySelector('.site-footer');
            if (!footer) return;
            footer.classList.add('is-open');
            const toggle = footer.querySelector('.site-footer__toggle');
            if (toggle) toggle.setAttribute('aria-expanded', 'true');
            footer.scrollIntoView({ behavior: 'smooth', block: 'end' });
        });

        document.body.appendChild(notice);
    }

    function init() {
        _overlay = document.createElement('div');
        _overlay.className = 'site-nav-overlay';
        _overlay.addEventListener('click', closeNav);

        _drawer = buildDrawer();

        initCookieNotice();

        if (!document.querySelector('.site-footer')) {
            const footer = document.createElement('footer');
            footer.className = 'site-footer';
            footer.setAttribute('role', 'contentinfo');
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

            const toggle = footer.querySelector('.site-footer__toggle');
            const content = footer.querySelector('.site-footer__content');
            toggle.addEventListener('click', function () {
                const isOpen = footer.classList.toggle('is-open');
                toggle.setAttribute('aria-expanded', String(isOpen));
            });

            document.body.appendChild(footer);
        }

        document.body.appendChild(_overlay);
        document.body.appendChild(_drawer);

        // Event-Delegation – funktioniert auch für Vue-gerenderte Buttons
        document.addEventListener('click', function (e) {
            if (e.target.closest('.site-hamburger')) openNav();
        });

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && _drawer.classList.contains('is-open')) closeNav();
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    window.MTGSiteShell = { openNav: openNav, closeNav: closeNav };
    window.MTGSiteShellModule = window.MTGSiteShell;
})();
