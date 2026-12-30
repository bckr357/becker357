// SVG ohne DOM für Arbeitsblätter und Export, optional mit MathJax im Browser.
(function (root) {
  "use strict";
  const solver =
    root.MTGProbabilitySolver ||
    (typeof require === "function" &&
      require("../solver/probability-solver.js"));
  const escape = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  const standardoptionen = () => ({
    abstand: 50,
    astSchrift: 16,
    astPosition: 65,
    astBruch: false,
    pfadSchrift: 20,
    rechenSchrift: 22,
    stufenabstand: 175,
    farben: ["#d62728", "#1f77b4", "#2ca02c", "#111111"],
    rechnungen: true,
    gekuerzt: false,
    prozent: false,
    beschriftung: true,
    druckmodus: false,
    stufen: true,
    wahrscheinlichkeiten: true,
    verdeckt: [],
    hervorheben: false,
    formelsatz: "html",
  });

  function baue(daten, optionen, tex) {
    const o = { ...standardoptionen(), ...optionen };
    const { astSchrift, pfadSchrift, rechenSchrift } = o;
    if (!Number.isFinite(o.astPosition) || o.astPosition < 20 || o.astPosition > 80)
      throw new Error("Die Astposition muss zwischen 20 und 80 % liegen.");
    const anteil = o.astPosition / 100;
    if (![astSchrift, pfadSchrift, rechenSchrift].every(
      (n) => Number.isFinite(n) && n >= 8 && n <= 32,
    )) throw new Error("Schriftgrößen müssen zwischen 8 und 32 px liegen.");
    if (!daten?.baum || !daten.pfade?.length)
      throw new Error("Das Baumdiagramm fehlt.");
    if (
      !Number.isFinite(o.abstand) ||
      o.abstand < 30 ||
      !Number.isFinite(o.stufenabstand) ||
      o.stufenabstand < 80
    )
      throw new Error("Die Knotenabstände sind ungültig.");
    const frei = daten.typ === "frei";
    const infos = new Map(daten.ergebnisse.map((x) => [x.id, x]));
    const pfade = new Map(daten.pfade.map((p) => [p.id, p]));
    const markiert = new Set(daten.auswahl);
    const schriftPlus = o.druckmodus ? 2 : 0;
    const breite = (id) =>
      frei
        ? Math.max(30, infos.get(id).label.length * (10 + schriftPlus) + 20)
        : Math.max(22, infos.get(id).label.length * (9 + schriftPlus) + 8);
    const dx = Math.max(
      o.stufenabstand,
      ...daten.ergebnisse.map((x) => breite(x.id) + 108),
    );
    const linien = [],
      knoten = [],
      texte = [];
    let index = 0,
      rechts = 0;
    const dy = o.abstand;
    function label(x, y, s, extra = "") {
      return (
        '<text x="' +
        x +
        '" y="' +
        (y + 4.5) +
        '" text-anchor="middle" ' +
        extra +
        ">" +
        escape(s) +
        "</text>"
      );
    }

    function astLabel(x, y, k) {
      const { n, d } = k.faktor;
      const verdeckt = o.verdeckt.includes(k.key);
      if (!o.astBruch || verdeckt || d === 1)
        return label(
          x, y - 8, verdeckt ? "?" : solver.bruch(k.faktor),
          `font-size="${astSchrift}" stroke="var(--card,white)" stroke-width="4" paint-order="stroke"`,
        );
      const w = astSchrift * (0.6 * Math.max(String(n).length, String(d).length) + 0.5);
      const h = 2 * astSchrift;
      if (tex)
        return `<foreignObject x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" overflow="visible"><div xmlns="http://www.w3.org/1999/xhtml" style="display:flex;align-items:center;justify-content:center;height:100%;background:var(--card,white);font-size:${astSchrift}px">\\(${escape(solver.bruch(k.faktor, true))}\\)</div></foreignObject>`;
      // Eigenständige SVGs und die Offline-Vorschau benötigen kein MathJax.
      return `<g transform="translate(${x} ${y})" text-anchor="middle" font-size="${astSchrift * 0.8}">
        <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="var(--card,white)"/>
        <text y="-0.2em">${escape(n)}</text>
        <line x1="${-w * 0.4}" x2="${w * 0.4}" stroke="currentColor"/>
        <text y="0.9em">${escape(d)}</text></g>`;
    }

    function schrittStart(node) {
      const nr = o.schritte.get(node);
      return `<g data-schritt="${nr}" visibility="${nr <= o.schritt ? "visible" : "hidden"}">`;
    }

    function platziere(node, stufe, weg) {
      const x = 46 + stufe * dx;
      const id = weg.at(-1);
      const kinder = (node.aeste || []).map((a) => ({
        ...platziere(a.kind, stufe + 1, [...weg, a.id]),
        faktor: a.faktor,
        ast: a,
      }));
      const y = kinder.length
        ? (kinder[0].y + kinder.at(-1).y) / 2
        : 44 + index++ * dy;
      const aktiv =
        o.hervorheben &&
        (kinder.length
          ? kinder.some((k) => k.aktiv)
          : markiert.has(node.pfadId));
      const rand = o.druckmodus ? "#000" : aktiv ? "#008b79" : "currentColor";
      for (const k of kinder) {
        linien.push(
          '<line x1="' +
            x +
            '" y1="' +
            y +
            '" x2="' +
            (x + dx) +
            '" y2="' +
            k.y +
            '" stroke="' +
            (k.aktiv ? "#008b79" : "currentColor") +
            '" stroke-width="' +
            (k.aktiv ? 3 : 1.4) +
            '"/>',
        );
        if (o.wahrscheinlichkeiten) {
          if (o.schritte) texte.push(schrittStart(k.ast));
          texte.push(astLabel(x + dx * anteil, y + (k.y - y) * anteil, k));
          if (o.schritte) texte.push("</g>");
        }
      }
      const w = stufe ? breite(id) : 22;
      let fill = "var(--card,white)",
        fg = "currentColor";
      if (o.druckmodus) {
        // Weiß verdeckt die bis zur Knotenmitte gezeichneten Äste.
        fill = "#fff";
        fg = "#000";
      } else if (stufe && !frei) {
        const farbe = o.farben[id] || "#777777";
        if (!/^#[a-f0-9]{6}$/i.test(farbe))
          throw new Error("Ungültige Kugelfarbe.");
        fill = farbe;
        const [r, g, b] = farbe
          .slice(1)
          .match(/../g)
          .map((c) => parseInt(c, 16));
        fg = 0.299 * r + 0.587 * g + 0.114 * b > 153 ? "#111" : "#fff";
      }
      const attr =
        ' fill="' +
        fill +
        '" stroke="' +
        rand +
        '" stroke-width="' +
        (aktiv ? 3 : 1.3) +
        '"/>';
      knoten.push(
        "<g" +
          (node.pfadId ? ' data-pfad="' + escape(node.pfadId) + '"' : "") +
          ">",
      );
      knoten.push(
        stufe && frei
          ? '<rect x="' +
              (x - w / 2) +
              '" y="' +
              (y - 13) +
              '" width="' +
              w +
              '" height="26" rx="8"' +
              attr
          : '<ellipse cx="' +
              x +
              '" cy="' +
              y +
              '" rx="' +
              w / 2 +
              '" ry="11"' +
              attr,
      );
      if (stufe && o.beschriftung)
        knoten.push(label(x, y, infos.get(id).label,
          `fill="${fg}" font-size="${13 + schriftPlus}"`));
      knoten.push("</g>");
      if (node.pfadId) {
        const start = x + w / 2 + 12;
        rechts = Math.max(rechts, start);
        if (o.rechnungen) {
          if (o.schritte) texte.push(schrittStart(node));
          const p = pfade.get(node.pfadId);
          const plain = solver.rechnung(p, { ...o, formelsatz: "html" });
          const grenze = plain.lastIndexOf(") = ") + 1;
          const getrennt = pfadSchrift !== rechenSchrift;
          const width =
            tex && Number.isFinite(o.rechenbreite) && o.rechenbreite > 0
              ? o.rechenbreite
              : Math.ceil((grenze * pfadSchrift + (plain.length - grenze) * rechenSchrift) * 11 / 18) + 50;
          rechts = Math.max(rechts, start + width);
          if (tex) {
            const formel = solver.rechnung(p, { ...o, formelsatz: "tex" });
            const pos = formel.lastIndexOf(") = ") + 1;
            const math = (s) => "\\(" + escape(s) + "\\)";
            const inhalt = getrennt
              ? `<span style="font-size:${pfadSchrift}px">${math(formel.slice(0, pos))}</span><span style="margin-left:0.28em">${math(formel.slice(pos))}</span>`
              : math(formel);
            texte.push(
              '<foreignObject class="mtg-tree-formula" x="' +
                start +
                '" y="' +
                (y - 15) +
                '" width="' +
                width +
                `" height="30" overflow="visible"><div xmlns="http://www.w3.org/1999/xhtml" style="display:flex;align-items:center;height:30px;white-space:nowrap;font-size:${rechenSchrift}px">` +
                inhalt +
                "</div></foreignObject>",
            );
          } else
            texte.push(
              '<text x="' +
                start +
                '" y="' +
                (y + 5) +
                `" font-size="${rechenSchrift}">` +
                (getrennt
                  ? `<tspan font-size="${pfadSchrift}">${escape(plain.slice(0, grenze))}</tspan>` + escape(plain.slice(grenze))
                  : escape(plain)) +
                "</text>",
            );
          if (o.schritte) texte.push("</g>");
        }
      }
      return { y, aktiv, key: weg.join("-") };
    }
    platziere(daten.baum, 0, []);
    if (o.stufen)
      for (let i = 1; i <= daten.zuege; i++)
        texte.push(label(46 + i * dx, 14, i + ". Zug"));
    const w = rechts + 35,
      h = 78 + (index - 1) * dy;
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" class="mtg-tree" width="' +
      w +
      '" height="' +
      h +
      '" viewBox="0 0 ' +
      w +
      " " +
      h +
      '" role="img" aria-label="Baumdiagramm" font-size="13" fill="currentColor">' +
      [...linien, ...texte, ...knoten].join("") +
      "</svg>"
    );
  }

  const zeichneAlsSvg = (daten, o) => baue(daten, o, false);
  const zeichneAlsTexSvg = (daten, o) => baue(daten, o, true);
  async function zeichne(ziel, daten, o = {}) {
    const mj = root.MathJax;
    const tex = o.formelsatz === "tex" && mj?.typesetPromise;
    mj?.typesetClear?.([ziel]);
    ziel.innerHTML = baue(daten, o, tex);
    const svg = ziel.firstElementChild;
    if (tex) await mj.typesetPromise([svg]);
    return svg;
  }
  const api = { standardoptionen, zeichne, zeichneAlsSvg, zeichneAlsTexSvg };
  root.MTGTreeRenderer = api;
  if (typeof module !== "undefined") module.exports = api;
})(globalThis);
