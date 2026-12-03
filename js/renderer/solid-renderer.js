/*!
 * solid-renderer.js – MTG Körper-Renderer (Format: RENDERER-FORMAT.md)
 *
 * Reine Linienzeichnungen (ohne Flächenfüllung) für Schrägbild (Kavalierperspektive),
 * Netz und Zweitafelbild mit ein-/ausblendbaren Eck- und Seitenbeschriftungen.
 *
 * Voraussetzung: renderer-base.js wurde vorher geladen.
 */
(function (wurzel, fabrik) {
    'use strict';
    const Basis = wurzel.MTGRendererBase || (typeof require === 'function' ? require('./renderer-base.js') : null);
    if (!Basis) throw new Error('renderer-base.js muss vor solid-renderer.js geladen werden.');
    const api = fabrik(Basis);
    Basis.registriereRenderer(wurzel, typeof module !== 'undefined' ? module : null, 'MTGKoerperRenderer', api);
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function (Basis) {
    'use strict';

    const RAD = Math.PI / 180;

    const TYPEN = {
        wuerfel: 'Würfel',
        quader: 'Quader',
        pyramide: 'Pyramide',
        kegel: 'Kreiskegel',
        zylinder: 'Kreiszylinder',
        hohlzylinder: 'Hohlzylinder',
        kegelstumpf: 'Kegelstumpf',
        pyramidenstumpf: 'Pyramidenstumpf',
        prisma: 'Prisma',
        kugel: 'Kugel'
    };

    const MASSE = [
        'a', 'b', 'c', 'r', 'R', 's', 'h', 'ha', 'hb', 'V',
        'a1', 'b1', 'a2', 'b2', 'A1', 'A2', 'e', 'f'
    ];
    const HILFSLINIEN_SCHLUESSEL = [];

    // Kavalierperspektive: 45° nach oben-rechts, Verkürzungsfaktor 0.5
    const KAVALIER_WINKEL = 45 * RAD;
    const KAVALIER_FAKTOR = 0.5;

    function kavalierVersatz(tiefe, faktor = KAVALIER_FAKTOR) {
        return [
            tiefe * faktor * Math.cos(KAVALIER_WINKEL),
            tiefe * faktor * Math.sin(KAVALIER_WINKEL)
        ];
    }

    function pyramidenStumpfMasse(m) {
        const hatSeiten = typeof m.a1 === 'number' && typeof m.a2 === 'number';
        const a1 = hatSeiten ? m.a1 : Math.sqrt(Math.max(1, m.A1 || 1));
        const b1 = hatSeiten ? (typeof m.b1 === 'number' ? m.b1 : a1) : a1;
        const a2 = hatSeiten ? m.a2 : Math.sqrt(Math.max(1, m.A2 || 1));
        const b2 = hatSeiten ? (typeof m.b2 === 'number' ? m.b2 : a2) : a2;
        return { a1, b1, a2, b2, h: m.h };
    }

    function erstelleSzene() {
        const punkte = [];
        const elemente = [];
        const kantenLabels = [];
        const eckenLabels = [];

        function merke(p) {
            const idx = punkte.length;
            punkte.push([p[0], p[1]]);
            return idx;
        }

        return {
            poly(pts, opts = {}) {
                elemente.push({
                    art: 'poly',
                    indices: pts.map(merke),
                    gestrichelt: Boolean(opts.gestrichelt)
                });
            },
            linie(p1, p2, opts = {}) {
                elemente.push({
                    art: 'linie',
                    i1: merke(p1),
                    i2: merke(p2),
                    gestrichelt: Boolean(opts.gestrichelt)
                });
            },
            ellipse(zentrum, rx, ry, opts = {}) {
                const n = opts.segmente || 48;
                const indices = [];
                for (let i = 0; i < n; i++) {
                    const t = (2 * Math.PI * i) / n;
                    indices.push(merke([zentrum[0] + rx * Math.cos(t), zentrum[1] + ry * Math.sin(t)]));
                }
                elemente.push({
                    art: 'ellipse',
                    indices,
                    gestrichelt: Boolean(opts.gestrichelt)
                });
            },
            seite(key, pt, drehung = 0) {
                kantenLabels.push({ key, idx: merke(pt), drehung });
            },
            ecke(name, pt, offset = [0, 0]) {
                eckenLabels.push({ name, idx: merke(pt), offset });
            },
            baueSvg(k, b) {
                if (!punkte.length) return '';
                const S = b.abbildung(punkte, k.o.ansicht);
                const out = [];

                for (const el of elemente) {
                    if (el.art === 'poly') {
                        const ptsStr = el.indices.map(i => `${b.koord(S[i][0])},${b.koord(S[i][1])}`).join(' ');
                        const stil = el.gestrichelt
                            ? `fill:none;stroke:var(--mtg-r-linie);stroke-width:${b.zahl2(k.SW * 0.8)};stroke-dasharray:5 3`
                            : `fill:none;stroke:var(--mtg-r-linie);stroke-width:${b.zahl2(k.SW)};stroke-linejoin:round`;
                        out.push(`<polygon points="${ptsStr}" style="${stil}"/>`);
                    } else if (el.art === 'linie') {
                        const a = S[el.i1];
                        const c = S[el.i2];
                        const stil = el.gestrichelt
                            ? `fill:none;stroke:var(--mtg-r-linie);stroke-width:${b.zahl2(k.SW * 0.8)};stroke-dasharray:5 3`
                            : `fill:none;stroke:var(--mtg-r-linie);stroke-width:${b.zahl2(k.SW)}`;
                        out.push(`<line x1="${b.koord(a[0])}" y1="${b.koord(a[1])}" x2="${b.koord(c[0])}" y2="${b.koord(c[1])}" style="${stil}"/>`);
                    } else if (el.art === 'ellipse') {
                        const d = el.indices
                            .map((i, idx) => `${idx === 0 ? 'M' : 'L'}${b.koord(S[i][0])},${b.koord(S[i][1])}`)
                            .join(' ') + ' Z';
                        const stil = el.gestrichelt
                            ? `fill:none;stroke:var(--mtg-r-linie);stroke-width:${b.zahl2(k.SW * 0.8)};stroke-dasharray:5 3`
                            : `fill:none;stroke:var(--mtg-r-linie);stroke-width:${b.zahl2(k.SW)}`;
                        out.push(`<path d="${d}" style="${stil}"/>`);
                    }
                }

                if (k.o.zeige.seiten) {
                    for (const lb of kantenLabels) {
                        const p = S[lb.idx];
                        out.push(k.label(lb.key, p[0], p[1], lb.drehung));
                    }
                }

                if (k.o.zeige.ecken) {
                    for (const ek of eckenLabels) {
                        const p = S[ek.idx];
                        const x = p[0] + ek.offset[0];
                        const y = p[1] + ek.offset[1];
                        out.push(
                            `<text class="mtg-r-text mtg-r-neutral" x="${b.koord(x)}" y="${b.koord(y)}" ` +
                            `style="font-size:${k.FS}px;font-weight:600">${b.escapeXml(ek.name)}</text>`
                        );
                    }
                }

                return out.join('');
            }
        };
    }

    // -------------------------------------------------------------------------
    // 1. Schrägbild (Kavalierperspektive)
    // -------------------------------------------------------------------------
    function baueSchraegbild(k, szene) {
        const m = k.m;

        if (k.typ === 'wuerfel' || k.typ === 'quader') {
            const a = m.a;
            const hoehe = k.typ === 'wuerfel' ? a : m.b;
            const tiefe = k.typ === 'wuerfel' ? a : m.c;
            const [dx, dy] = kavalierVersatz(tiefe);

            const v00 = [0, 0], v10 = [a, 0], v11 = [a, hoehe], v01 = [0, hoehe];
            const h00 = [dx, dy], h10 = [a + dx, dy], h11 = [a + dx, hoehe + dy], h01 = [dx, hoehe + dy];

            szene.poly([v00, v10, v11, v01]);
            szene.poly([v10, h10, h11, v11]);
            szene.poly([v01, v11, h11, h01]);

            szene.linie(v00, h00, { gestrichelt: true });
            szene.linie(h00, h10, { gestrichelt: true });
            szene.linie(h00, h01, { gestrichelt: true });

            szene.ecke('A', v00, [-12, 12]);
            szene.ecke('B', v10, [12, 12]);
            szene.ecke('C', v11, [12, -10]);
            szene.ecke('D', v01, [-12, -10]);

            szene.seite('a', [a / 2, -hoehe * 0.14 - 2]);
            if (k.typ === 'quader') {
                szene.seite('b', [a + dx + a * 0.14 + 3, dy + hoehe / 2]);
                szene.seite('c', [a + dx / 2 + 4, dy / 2 - 2]);
            }
        } else if (k.typ === 'pyramide') {
            const a = m.a;
            const c = m.b || m.a;
            const h = m.h;
            const [dx, dy] = kavalierVersatz(c);

            const g0 = [0, 0], g1 = [a, 0], g2 = [a + dx, dy], g3 = [dx, dy];
            const spitze = [a / 2 + dx / 2, h + dy / 2];

            szene.poly([g0, g1, g2, g3]);
            szene.linie(g3, spitze, { gestrichelt: true });
            szene.linie(g0, spitze);
            szene.linie(g1, spitze);
            szene.linie(g2, spitze);
            szene.linie(spitze, [spitze[0], dy / 2], { gestrichelt: true });

            szene.ecke('A', g0, [-12, 12]);
            szene.ecke('B', g1, [12, 12]);
            szene.ecke('C', g2, [12, -8]);
            szene.ecke('D', g3, [-12, -8]);
            szene.ecke('S', spitze, [0, -14]);

            szene.seite('a', [a / 2, -h * 0.14 - 2]);
            szene.seite('b', [a + dx / 2 + 5, dy / 2]);
            szene.seite('h', [spitze[0] + 5, (spitze[1] + dy / 2) / 2]);
        } else if (k.typ === 'pyramidenstumpf') {
            const { a1, b1, a2, b2, h } = pyramidenStumpfMasse(m);
            const [dx1, dy1] = kavalierVersatz(b1);
            const [dx2, dy2] = kavalierVersatz(b2);

            const u0 = [0, 0], u1 = [a1, 0], u2 = [a1 + dx1, dy1], u3 = [dx1, dy1];
            const ox = (a1 - a2) / 2 + (dx1 - dx2) / 2;
            const oy = h + (dy1 - dy2) / 2;
            const o0 = [ox, oy], o1 = [ox + a2, oy], o2 = [ox + a2 + dx2, oy + dy2], o3 = [ox + dx2, oy + dy2];

            szene.poly([u0, u1, u2, u3]);
            szene.poly([o0, o1, o2, o3]);
            szene.linie(u3, o3, { gestrichelt: true });
            szene.linie(u0, o0);
            szene.linie(u1, o1);
            szene.linie(u2, o2);

            szene.ecke('A', u0, [-12, 12]);
            szene.ecke('B', u1, [12, 12]);
            szene.ecke('E', o0, [-12, -10]);
            szene.ecke('F', o1, [12, -10]);

            if (typeof m.a1 === 'number') szene.seite('a1', [a1 / 2, -h * 0.14 - 2]);
            if (typeof m.a2 === 'number') szene.seite('a2', [ox + a2 / 2, oy + dy2 + h * 0.14 + 2]);
            szene.seite('h', [-a1 * 0.14 - 4, h / 2]);
        } else if (k.typ === 'prisma') {
            const a = m.a || m.c || m.e || 4;
            const tiefe = m.b || m.ha || 2;
            const h = m.h;
            const [dx, dy] = kavalierVersatz(tiefe);

            const v0 = [0, 0], v1 = [a, 0], v2 = [a, h], v3 = [0, h];
            const h0 = [dx, dy], h1 = [a + dx, dy], h2 = [a + dx, h + dy], h3 = [dx, h + dy];

            szene.poly([v0, v1, v2, v3]);
            szene.poly([v3, v2, h2, h3]);
            szene.poly([v1, h1, h2, v2]);
            szene.linie(v0, h0, { gestrichelt: true });
            szene.linie(h0, h1, { gestrichelt: true });
            szene.linie(h0, h3, { gestrichelt: true });

            szene.ecke('A', v0, [-12, 12]);
            szene.ecke('B', v1, [12, 12]);
            szene.ecke('C', v2, [12, -10]);
            szene.ecke('D', v3, [-12, -10]);

            szene.seite('a', [a / 2, -h * 0.14 - 2]);
            szene.seite('h', [-a * 0.14 - 4, h / 2]);
        } else if (k.typ === 'kugel') {
            const r = m.r;
            szene.ellipse([0, 0], r, r);
            szene.ellipse([0, 0], r, r * 0.28, { gestrichelt: true });
            szene.linie([0, 0], [r, 0]);
            szene.ecke('M', [0, 0], [-10, 10]);
            szene.seite('r', [r / 2, -r * 0.12 - 2]);
        } else if (k.typ === 'zylinder' || k.typ === 'hohlzylinder') {
            const r = m.r;
            const R = k.typ === 'hohlzylinder' ? m.R : m.r;
            const h = m.h;
            const ry = R * 0.28;

            szene.poly([[-R, 0], [R, 0], [R, h], [-R, h]]);
            szene.ellipse([0, h], R, ry);
            if (k.typ === 'hohlzylinder') {
                szene.ellipse([0, h], r, r * 0.28);
                szene.ellipse([0, 0], r, r * 0.28, { gestrichelt: true });
            }
            szene.ellipse([0, 0], R, ry, { gestrichelt: true });
            szene.linie([-R, 0], [-R, h]);
            szene.linie([R, 0], [R, h]);

            if (k.typ === 'hohlzylinder') {
                szene.linie([0, h], [R, h]);
                szene.seite('R', [R / 2, h + ry + h * 0.08]);
                szene.seite('r', [r / 2, h - r * 0.12]);
            } else {
                szene.linie([0, h], [r, h]);
                szene.seite('r', [r / 2, h + ry + h * 0.08]);
            }
            szene.seite('h', [-R - R * 0.18 - 3, h / 2]);
        } else if (k.typ === 'kegel') {
            const r = m.r;
            const h = m.h;
            const ry = r * 0.28;

            szene.poly([[-r, 0], [r, 0], [0, h]]);
            szene.ellipse([0, 0], r, ry, { gestrichelt: true });
            szene.linie([-r, 0], [0, h]);
            szene.linie([r, 0], [0, h]);
            szene.linie([0, 0], [0, h], { gestrichelt: true });
            szene.linie([0, 0], [r, 0], { gestrichelt: true });

            szene.ecke('S', [0, h], [0, -14]);
            szene.seite('r', [r / 2, -ry - h * 0.08]);
            szene.seite('h', [r * 0.14 + 3, h / 2]);
        } else if (k.typ === 'kegelstumpf') {
            const R = m.R;
            const r = m.r;
            const h = m.h;
            const ryR = R * 0.28;
            const ryr = r * 0.28;

            szene.poly([[-R, 0], [R, 0], [r, h], [-r, h]]);
            szene.ellipse([0, h], r, ryr);
            szene.ellipse([0, 0], R, ryR, { gestrichelt: true });
            szene.linie([-R, 0], [-r, h]);
            szene.linie([R, 0], [r, h]);
            szene.linie([0, h], [r, h]);

            szene.seite('r', [r / 2, h + ryr + h * 0.08]);
            szene.seite('R', [R / 2, -ryR - h * 0.08]);
            szene.seite('h', [-R - R * 0.18 - 3, h / 2]);
        }
    }

    // -------------------------------------------------------------------------
    // 2. Netz
    // -------------------------------------------------------------------------
    function baueNetz(k, szene) {
        const m = k.m;

        if (k.typ === 'wuerfel') {
            const a = m.a;
            const flaechen = [
                [[0, 0], [a, 0], [a, a], [0, a]],
                [[-a, 0], [0, 0], [0, a], [-a, a]],
                [[a, 0], [2 * a, 0], [2 * a, a], [a, a]],
                [[2 * a, 0], [3 * a, 0], [3 * a, a], [2 * a, a]],
                [[0, a], [a, a], [a, 2 * a], [0, 2 * a]],
                [[0, -a], [a, -a], [a, 0], [0, 0]]
            ];
            flaechen.forEach(p => szene.poly(p));
            szene.ecke('A', [0, 0], [-10, 10]);
            szene.ecke('B', [a, 0], [10, 10]);
            szene.ecke('C', [a, a], [10, -10]);
            szene.ecke('D', [0, a], [-10, -10]);
            szene.seite('a', [a / 2, -a - a * 0.14]);
        } else if (k.typ === 'quader') {
            const a = m.a;
            const hoehe = m.b;
            const tiefe = m.c;
            const flaechen = [
                [[0, 0], [a, 0], [a, hoehe], [0, hoehe]],
                [[-tiefe, 0], [0, 0], [0, hoehe], [-tiefe, hoehe]],
                [[a, 0], [a + tiefe, 0], [a + tiefe, hoehe], [a, hoehe]],
                [[a + tiefe, 0], [2 * a + tiefe, 0], [2 * a + tiefe, hoehe], [a + tiefe, hoehe]],
                [[0, hoehe], [a, hoehe], [a, hoehe + tiefe], [0, hoehe + tiefe]],
                [[0, -tiefe], [a, -tiefe], [a, 0], [0, 0]]
            ];
            flaechen.forEach(p => szene.poly(p));
            szene.ecke('A', [0, 0], [-10, 10]);
            szene.ecke('B', [a, 0], [10, 10]);
            szene.seite('a', [a / 2, -tiefe - hoehe * 0.12]);
            szene.seite('b', [-tiefe - a * 0.14, hoehe / 2]);
            szene.seite('c', [a + tiefe / 2, hoehe + tiefe * 0.14]);
        } else if (k.typ === 'zylinder' || k.typ === 'hohlzylinder') {
            const r = m.r;
            const R = k.typ === 'hohlzylinder' ? m.R : m.r;
            const h = m.h;
            const w = 2 * Math.PI * R;

            szene.poly([[0, 0], [w, 0], [w, h], [0, h]]);
            szene.ellipse([w / 2, h + R], R, R);
            szene.ellipse([w / 2, -R], R, R);
            if (k.typ === 'hohlzylinder') {
                szene.ellipse([w / 2, h + R], r, r);
                szene.ellipse([w / 2, -R], r, r);
            }
            szene.seite('h', [-w * 0.05, h / 2]);
            szene.seite(k.typ === 'hohlzylinder' ? 'R' : 'r', [w / 2, h + 2 * R + R * 0.15]);
        } else if (k.typ === 'kegel') {
            const r = m.r;
            const h = m.h;
            const s = Math.hypot(r, h);
            const oeffnung = Math.min(2 * Math.PI, (2 * Math.PI * r) / Math.max(1e-6, s));
            const seiten = 48;
            const sektor = [[0, 0]];
            for (let i = 0; i <= seiten; i++) {
                const phi = -oeffnung / 2 + (oeffnung * i) / seiten;
                sektor.push([s * Math.cos(phi), s * Math.sin(phi)]);
            }
            szene.poly(sektor);
            const kreisX = s + r * 1.25;
            szene.ellipse([kreisX, 0], r, r);
            szene.ecke('S', [0, 0], [-12, 0]);
            szene.seite('r', [kreisX, -r * 1.3]);
        } else if (k.typ === 'pyramide') {
            const a = m.a;
            const c = m.b || m.a;
            const h = m.h;
            const ha = Math.hypot(h, c / 2);
            const hb = Math.hypot(h, a / 2);

            szene.poly([[0, 0], [a, 0], [a, c], [0, c]]);
            szene.poly([[0, c], [a, c], [a / 2, c + ha]]);
            szene.poly([[0, 0], [a, 0], [a / 2, -ha]]);
            szene.poly([[0, 0], [0, c], [-hb, c / 2]]);
            szene.poly([[a, 0], [a, c], [a + hb, c / 2]]);

            szene.ecke('A', [0, 0], [-10, 10]);
            szene.ecke('B', [a, 0], [10, 10]);
            szene.ecke('C', [a, c], [10, -10]);
            szene.ecke('D', [0, c], [-10, -10]);

            szene.seite('a', [a / 2, -ha - c * 0.12]);
            szene.seite('b', [a + hb + a * 0.14, c / 2]);
        } else if (k.typ === 'prisma') {
            const a = m.a || m.c || m.e || 4;
            const seite2 = m.b || m.ha || 3;
            const seite3 = m.c || m.b || m.a || 4;
            const h = m.h;

            szene.poly([[0, 0], [a, 0], [a, h], [0, h]]);
            szene.poly([[a, 0], [a + seite2, 0], [a + seite2, h], [a, h]]);
            szene.poly([[a + seite2, 0], [a + seite2 + seite3, 0], [a + seite2 + seite3, h], [a + seite2, h]]);

            szene.poly([[0, h], [a, h], [a / 2, h + seite2 * 0.85]]);
            szene.poly([[0, 0], [a, 0], [a / 2, -seite2 * 0.85]]);

            szene.seite('a', [a / 2, -seite2 * 0.85 - h * 0.12]);
            szene.seite('h', [-a * 0.14, h / 2]);
        } else if (k.typ === 'kegelstumpf') {
            const R = m.R;
            const r = m.r;
            const h = m.h;
            const s = Math.hypot(R - r, h);
            const oeffnung = Math.min(2 * Math.PI, (2 * Math.PI * (R - r)) / Math.max(1e-6, s));
            const rInnen = Math.max(0.1, s * (r / Math.max(1e-6, R - r)));
            const rAussen = rInnen + s;
            const seiten = 40;
            const ring = [];
            for (let i = 0; i <= seiten; i++) {
                const phi = -oeffnung / 2 + (oeffnung * i) / seiten;
                ring.push([rAussen * Math.cos(phi), rAussen * Math.sin(phi)]);
            }
            for (let i = seiten; i >= 0; i--) {
                const phi = -oeffnung / 2 + (oeffnung * i) / seiten;
                ring.push([rInnen * Math.cos(phi), rInnen * Math.sin(phi)]);
            }
            szene.poly(ring);
            const xR = rAussen + R + R * 0.3;
            const xr = rAussen + 3 * R + r + R * 0.6;
            szene.ellipse([xR, 0], R, R);
            szene.ellipse([xr, 0], r, r);
            szene.seite('R', [xR, -R * 1.25]);
            szene.seite('r', [xr, -r * 1.25]);
        } else if (k.typ === 'pyramidenstumpf') {
            const { a1, b1, a2, b2, h } = pyramidenStumpfMasse(m);
            const hs = Math.hypot(h, Math.abs(b1 - b2) / 2);

            szene.poly([[0, 0], [a1, 0], [a1, b1], [0, b1]]);
            const ox2 = (a1 - a2) / 2;
            szene.poly([[ox2, b1], [ox2 + a2, b1], [ox2 + a2 * 0.85, b1 + hs], [ox2 + a2 * 0.15, b1 + hs]]);
            szene.poly([[ox2, 0], [ox2 + a2, 0], [ox2 + a2 * 0.85, -hs], [ox2 + a2 * 0.15, -hs]]);
            szene.poly([[0, 0], [0, b1], [-hs, b1 * 0.85], [-hs, b1 * 0.15]]);
            szene.poly([[a1, 0], [a1, b1], [a1 + hs, b1 * 0.85], [a1 + hs, b1 * 0.15]]);

            szene.seite('a1', [a1 / 2, -hs - b1 * 0.12]);
            szene.seite('h', [-hs - a1 * 0.14, b1 / 2]);
        } else if (k.typ === 'kugel') {
            const r = m.r;
            szene.ellipse([0, 0], r, r, { gestrichelt: true });
            szene.seite('r', [0, -r * 1.25]);
        }
    }

    // -------------------------------------------------------------------------
    // 3. Zweitafelbild (Grundriss unter Rissachse, Aufriss über Rissachse)
    // -------------------------------------------------------------------------
    function baueZweitafelbild(k, szene) {
        const m = k.m;
        const abstand = Math.max(0.5, (m.h || m.a || m.r || 4) * 0.08);

        if (k.typ === 'wuerfel' || k.typ === 'quader') {
            const a = m.a;
            const hoehe = k.typ === 'wuerfel' ? a : m.b;
            const tiefe = k.typ === 'wuerfel' ? a : m.c;
            const halbSpannweite = Math.max(a / 2, tiefe / 2) + Math.max(a, tiefe) * 0.3;

            szene.linie([-halbSpannweite, 0], [halbSpannweite, 0]);
            szene.poly([[-a / 2, abstand], [a / 2, abstand], [a / 2, abstand + hoehe], [-a / 2, abstand + hoehe]]);
            szene.poly([[-a / 2, -abstand - tiefe], [a / 2, -abstand - tiefe], [a / 2, -abstand], [-a / 2, -abstand]]);

            szene.ecke('A′', [-a / 2, -abstand], [-12, 10]);
            szene.ecke('B′', [a / 2, -abstand], [12, 10]);
            szene.ecke('A″', [-a / 2, abstand], [-12, 10]);
            szene.ecke('B″', [a / 2, abstand], [12, 10]);

            szene.seite('a', [0, abstand + hoehe + hoehe * 0.14]);
            if (k.typ === 'quader') {
                szene.seite('b', [-a / 2 - a * 0.16, abstand + hoehe / 2]);
                szene.seite('c', [a / 2 + a * 0.16, -abstand - tiefe / 2]);
            }
        } else if (k.typ === 'zylinder' || k.typ === 'hohlzylinder') {
            const r = m.r;
            const R = k.typ === 'hohlzylinder' ? m.R : m.r;
            const h = m.h;
            const span = R * 1.5;

            szene.linie([-span, 0], [span, 0]);
            szene.poly([[-R, abstand], [R, abstand], [R, abstand + h], [-R, abstand + h]]);
            if (k.typ === 'hohlzylinder') {
                szene.linie([-r, abstand], [-r, abstand + h], { gestrichelt: true });
                szene.linie([r, abstand], [r, abstand + h], { gestrichelt: true });
            }
            const grundY = -abstand - R;
            szene.ellipse([0, grundY], R, R);
            if (k.typ === 'hohlzylinder') {
                szene.ellipse([0, grundY], r, r);
            }

            szene.ecke('M′', [0, grundY], [-10, 10]);
            szene.seite('h', [R + R * 0.18, abstand + h / 2]);
            szene.seite(k.typ === 'hohlzylinder' ? 'R' : 'r', [R / 2, grundY - R * 0.18]);
        } else if (k.typ === 'kegel') {
            const r = m.r;
            const h = m.h;
            const span = r * 1.5;

            szene.linie([-span, 0], [span, 0]);
            szene.poly([[-r, abstand], [r, abstand], [0, abstand + h]]);
            szene.linie([0, abstand], [0, abstand + h], { gestrichelt: true });

            const grundY = -abstand - r;
            szene.ellipse([0, grundY], r, r);
            szene.ellipse([0, grundY], Math.max(0.03, r * 0.04), Math.max(0.03, r * 0.04));

            szene.ecke('S″', [0, abstand + h], [0, -12]);
            szene.ecke('S′', [0, grundY], [-10, 10]);
            szene.seite('h', [r * 0.16, abstand + h / 2]);
            szene.seite('r', [r / 2, grundY - r * 0.18]);
        } else if (k.typ === 'kegelstumpf') {
            const R = m.R;
            const r = m.r;
            const h = m.h;
            const span = R * 1.5;

            szene.linie([-span, 0], [span, 0]);
            szene.poly([[-R, abstand], [R, abstand], [r, abstand + h], [-r, abstand + h]]);

            const grundY = -abstand - R;
            szene.ellipse([0, grundY], R, R);
            szene.ellipse([0, grundY], r, r);

            szene.seite('h', [-R - R * 0.18, abstand + h / 2]);
            szene.seite('R', [R / 2, grundY - R * 0.18]);
        } else if (k.typ === 'pyramide') {
            const a = m.a;
            const c = m.b || m.a;
            const h = m.h;
            const span = Math.max(a, c) * 0.85;

            szene.linie([-span, 0], [span, 0]);
            szene.poly([[-a / 2, abstand], [a / 2, abstand], [0, abstand + h]]);
            szene.linie([0, abstand], [0, abstand + h], { gestrichelt: true });

            const gTop = -abstand;
            const gBot = -abstand - c;
            szene.poly([[-a / 2, gBot], [a / 2, gBot], [a / 2, gTop], [-a / 2, gTop]]);
            szene.linie([-a / 2, gBot], [a / 2, gTop]);
            szene.linie([a / 2, gBot], [-a / 2, gTop]);

            szene.ecke('S″', [0, abstand + h], [0, -12]);
            szene.ecke('S′', [0, (gTop + gBot) / 2], [-10, 10]);
            szene.seite('a', [0, abstand + h + h * 0.14]);
            szene.seite('h', [a * 0.16, abstand + h / 2]);
        } else if (k.typ === 'pyramidenstumpf') {
            const { a1, b1, a2, b2, h } = pyramidenStumpfMasse(m);
            const span = Math.max(a1, b1) * 0.85;

            szene.linie([-span, 0], [span, 0]);
            szene.poly([[-a1 / 2, abstand], [a1 / 2, abstand], [a2 / 2, abstand + h], [-a2 / 2, abstand + h]]);

            const gTop = -abstand;
            const gBot = -abstand - b1;
            const gMidY = (gTop + gBot) / 2;
            szene.poly([[-a1 / 2, gBot], [a1 / 2, gBot], [a1 / 2, gTop], [-a1 / 2, gTop]]);
            szene.poly([
                [-a2 / 2, gMidY - b2 / 2],
                [a2 / 2, gMidY - b2 / 2],
                [a2 / 2, gMidY + b2 / 2],
                [-a2 / 2, gMidY + b2 / 2]
            ]);

            szene.seite('h', [-a1 / 2 - a1 * 0.16, abstand + h / 2]);
        } else if (k.typ === 'prisma') {
            const a = m.a || m.c || m.e || 4;
            const tiefe = m.b || m.ha || 3;
            const h = m.h;
            const span = Math.max(a, tiefe) * 0.85;

            szene.linie([-span, 0], [span, 0]);
            szene.poly([[-a / 2, abstand], [a / 2, abstand], [a / 2, abstand + h], [-a / 2, abstand + h]]);
            szene.poly([[-a / 2, -abstand - tiefe], [a / 2, -abstand - tiefe], [a / 2, -abstand], [-a / 2, -abstand]]);

            szene.seite('h', [-a / 2 - a * 0.16, abstand + h / 2]);
        } else if (k.typ === 'kugel') {
            const r = m.r;
            const span = r * 1.5;
            szene.linie([-span, 0], [span, 0]);
            szene.ellipse([0, abstand + r], r, r);
            szene.ellipse([0, -abstand - r], r, r);
            szene.ecke('M″', [0, abstand + r], [-10, 10]);
            szene.ecke('M′', [0, -abstand - r], [-10, 10]);
            szene.seite('r', [r / 2, abstand + r + r * 0.18]);
        }
    }

    function zeichneKoerper(k, bausteine) {
        if (k.typ === 'pyramidenstumpf') {
            const m = k.m;
            const hatFlaechen = typeof m.A1 === 'number' && typeof m.A2 === 'number';
            const hatSeiten = typeof m.a1 === 'number' && typeof m.a2 === 'number';
            if (!hatFlaechen && !hatSeiten) {
                throw new Error('Für einen Pyramidenstumpf werden A1 und A2 oder a1 und a2 benötigt.');
            }
        }

        const szene = erstelleSzene();
        const darstellung = k.o && k.o.darstellung ? k.o.darstellung : 'schraegbild';

        if (darstellung === 'netz') {
            baueNetz(k, szene);
        } else if (darstellung === 'zweitafelbild') {
            baueZweitafelbild(k, szene);
        } else {
            baueSchraegbild(k, szene);
        }

        return '<g class="mtg-r-koerper">' + szene.baueSvg(k, bausteine) + '</g>';
    }

    return Basis.erzeugeRenderer({
        figur: 'koerper',
        name: 'Koerper',
        masse: MASSE,
        pflichtmasse: typ => ({
            wuerfel: ['a'],
            quader: ['a', 'b', 'c'],
            pyramide: ['a', 'b', 'h'],
            kegel: ['r', 'h'],
            zylinder: ['r', 'h'],
            hohlzylinder: ['r', 'R', 'h'],
            kegelstumpf: ['r', 'R', 'h'],
            pyramidenstumpf: {
                alle: ['h'],
                alternativen: [['A1', 'A2'], ['a1', 'a2']]
            },
            prisma: ['h'],
            kugel: ['r']
        }[typ] || []),
        hilfslinienSchluessel: HILFSLINIEN_SCHLUESSEL,
        typen: TYPEN,
        zeichne: zeichneKoerper
    });
});