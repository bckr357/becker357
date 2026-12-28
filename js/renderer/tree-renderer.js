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
    abstand: 44,
    stufenabstand: 175,
    farben: ["#d62728", "#1f77b4", "#2ca02c", "#111111"],
    rechnungen: true,
    gekuerzt: false,
    prozent: false,
    beschriftung: true,
    stufen: true,
    wahrscheinlichkeiten: true,
    verdeckt: [],
    hervorheben: false,
    formelsatz: "html",
  });

  function baue(daten, optionen, tex) {
    const o = { ...standardoptionen(), ...optionen };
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
    const breite = (id) =>
      frei
        ? Math.max(30, infos.get(id).label.length * 10 + 20)
        : Math.max(22, infos.get(id).label.length * 9 + 8);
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

    function platziere(node, stufe, weg) {
      const x = 46 + stufe * dx;
      const id = weg.at(-1);
      const kinder = (node.aeste || []).map((a) => ({
        ...platziere(a.kind, stufe + 1, [...weg, a.id]),
        faktor: a.faktor,
      }));
      const y = kinder.length
        ? (kinder[0].y + kinder.at(-1).y) / 2
        : 44 + index++ * dy;
      const aktiv =
        o.hervorheben &&
        (kinder.length
          ? kinder.some((k) => k.aktiv)
          : markiert.has(node.pfadId));
      const rand = aktiv ? "#008b79" : "currentColor";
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
        if (o.wahrscheinlichkeiten)
          texte.push(
            label(
              x + dx / 2,
              (y + k.y) / 2 - 8,
              o.verdeckt.includes(k.key) ? "?" : solver.bruch(k.faktor),
              'stroke="var(--card,white)" stroke-width="4" paint-order="stroke"',
            ),
          );
      }
      const w = stufe ? breite(id) : 22;
      let fill = "var(--card,white)",
        fg = "currentColor";
      if (stufe && !frei) {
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
        knoten.push(label(x, y, infos.get(id).label, 'fill="' + fg + '"'));
      knoten.push("</g>");
      if (node.pfadId) {
        const start = x + w / 2 + 12;
        rechts = Math.max(rechts, start);
        if (o.rechnungen) {
          const p = pfade.get(node.pfadId);
          const plain = solver.rechnung(p, { ...o, formelsatz: "html" });
          const width =
            tex && Number.isFinite(o.rechenbreite) && o.rechenbreite > 0
              ? o.rechenbreite
              : plain.length * 11 + 50;
          rechts = Math.max(rechts, start + width);
          if (tex) {
            const formel = solver.rechnung(p, { ...o, formelsatz: "tex" });
            texte.push(
              '<foreignObject class="mtg-tree-formula" x="' +
                start +
                '" y="' +
                (y - 15) +
                '" width="' +
                width +
                '" height="30" overflow="visible"><div xmlns="http://www.w3.org/1999/xhtml" style="display:flex;align-items:center;height:30px;white-space:nowrap;font-size:18px">\\(' +
                escape(formel) +
                "\\)</div></foreignObject>",
            );
          } else
            texte.push(
              '<text x="' +
                start +
                '" y="' +
                (y + 5) +
                '" font-size="18">' +
                escape(plain) +
                "</text>",
            );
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
