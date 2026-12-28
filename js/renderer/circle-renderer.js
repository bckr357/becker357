/*! Kreisfiguren mit gemeinsamen Beschriftungs-, Farb- und SVG-Optionen. */
(function (root) {
  "use strict";
  const Base =
    root.MTGRendererBase ||
    (typeof require === "function" ? require("./renderer-base.js") : null);
  if (!Base)
    throw new Error(
      "renderer-base.js muss vor circle-renderer.js geladen werden.",
    );

  const typen = {
    kreis: "Kreis",
    kreisring: "Kreisring",
    sektor: "Kreissektor",
    bogen: "Kreisbogen",
  };
  const masse = ["r", "R", "b", "alpha", "bogenlaenge", "sehne"];

  function zeichne(k, svg) {
    const { breite, hoehe, rand } = k.o.ansicht;
    const mitte = [breite / 2, hoehe / 2];
    const radius =
      Math.max(1, Math.min(breite, hoehe) / 2 - Math.max(rand, 3 * k.FS)) *
      svg.zeichnungsfaktor(k.o.zeichnungsversatz);
    const punkt = (r, grad) => {
      const winkel = (grad * Math.PI) / 180;
      return [mitte[0] + r * Math.sin(winkel), mitte[1] - r * Math.cos(winkel)];
    };
    const kreis = (r, stil) =>
      svg.svgCircle(k, ...mitte, r, "mtg-r-flaeche", stil);
    const bogen = (r, start, ende) => {
      const zum = (von, bis) =>
        `A${r} ${r} 0 ${bis - von > 180 ? 1 : 0} 1 ${punkt(r, bis).join(" ")}`;
      const mitteGrad = (start + ende) / 2;
      return ende - start >= 360
        ? zum(start, mitteGrad) + zum(mitteGrad, ende)
        : zum(start, ende);
    };
    const path = (d, stil) => `<path d="${d}" style="${stil}"/>`;
    const linie = (a, b, key) =>
      svg.svgLinie(
        k,
        a,
        b,
        `stroke:${k.spec(key).linie || "var(--mtg-r-linie)"};stroke-width:${k.SW}`,
      );
    const label = (key, r, grad) => k.label(key, ...punkt(r, grad), 0);
    const linienlabel = (key, a, b, automatisch) => {
      const eintrag = k.o.linienbeschriftung[key];
      if (eintrag?.position == null && eintrag?.abstand == null) {
        k.label(key, ...automatisch, 0);
        return;
      }
      const dx = b[0] - a[0],
        dy = b[1] - a[1];
      const laenge = Math.hypot(dx, dy) || 1;
      const nx = -dy / laenge,
        ny = dx / laenge;
      const ax = automatisch[0] - a[0],
        ay = automatisch[1] - a[1];
      const t = Math.max(
        0,
        Math.min(1, (ax * dx + ay * dy) / (laenge * laenge)),
      );
      const p = k.linienparameter(key, t, ax * nx + ay * ny);
      k.label(
        key,
        a[0] + dx * p.t + nx * p.abstand,
        a[1] + dy * p.t + ny * p.abstand,
        0,
      );
    };
    const fokus = k.o.aktiveFlaeche;
    const hervorhebung =
      "fill:#f59e0b;fill-opacity:.32;stroke:#d97706;stroke-width:1.6";
    const fuellung =
      fokus === "flaecheninhalt"
        ? hervorhebung
        : svg.flaechenStil(k).replace("fill:none", "fill:var(--mtg-r-flaeche)");
    let bild;
    if (k.typ === "kreis") {
      bild = kreis(radius, fuellung);
      if (k.o.zeige.seiten) {
        const ende = punkt(radius, 65);
        bild += linie(mitte, ende, "r");
        linienlabel("r", mitte, ende, punkt(radius * 0.55, 81));
      }
    } else if (k.typ === "kreisring") {
      const innen = (radius * k.m.r) / k.m.R;
      const ring = (r) => `M${punkt(r, 0).join(" ")}${bogen(r, 0, 360)}Z`;
      bild = path(ring(radius) + ring(innen), fuellung + ";fill-rule:evenodd");
      if (fokus === "flaecheAussen" || fokus === "flaecheInnen")
        bild += kreis(fokus === "flaecheAussen" ? radius : innen, hervorhebung);
      if (k.o.zeige.seiten) {
        const aussenEnde = punkt(radius, 60),
          innenEnde = punkt(innen, 140);
        const breiteVon = punkt(innen, -75),
          breiteBis = punkt(radius, -75);
        bild +=
          linie(mitte, aussenEnde, "R") +
          linie(mitte, innenEnde, "r") +
          linie(breiteVon, breiteBis, "b");
        linienlabel("R", mitte, aussenEnde, punkt(radius * 0.7, 74));
        linienlabel("r", mitte, innenEnde, punkt(innen * 0.65 + k.FS, 156));
        linienlabel(
          "b",
          breiteVon,
          breiteBis,
          punkt((innen + radius) / 2, -95),
        );
      }
    } else {
      const ende = k.m.alpha / 2;
      const start = -ende;
      const a = punkt(radius, start),
        b = punkt(radius, ende);
      const arc = bogen(radius, start, ende);
      bild =
        k.typ === "sektor"
          ? path(`M${mitte.join(" ")}L${a.join(" ")}${arc}Z`, fuellung)
          : kreis(radius, "fill:none;" + svg.hilfsLinienStil(k)) +
            path(
              `M${a.join(" ")}${arc}`,
              `fill:none;stroke:${k.spec("bogenlaenge").linie || "currentColor"};stroke-width:${k.SW * 1.5}`,
            );
      if (fokus === "kreisflaeche") bild += kreis(radius, hervorhebung);
      if (k.o.zeige.seiten) {
        if (k.typ === "bogen") {
          bild +=
            svg.svgLinie(k, mitte, a) +
            svg.svgLinie(k, mitte, b) +
            linie(a, b, "sehne");
          linienlabel("sehne", a, b, [mitte[0], a[1] + k.FS]);
        }
        linienlabel("r", mitte, b, punkt(radius * 0.7 + k.FS, ende + 22));
        const p = k.linienparameter("bogenlaenge", 0.5, k.FS);
        label("bogenlaenge", radius + p.abstand, start + (ende - start) * p.t);
      }
      if (k.o.zeige.winkel) {
        const grad =
          start + (ende - start) * k.o.winkelbeschriftung.alpha.position;
        const winkel = ((start - ende) * Math.PI) / 180;
        const r = k.winkelradius(
          "alpha",
          radius * 0.25,
          ((90 - grad) * Math.PI) / 180,
          winkel,
          radius,
        );
        bild += path(
          `M${punkt(r, start).join(" ")}${bogen(r, start, ende)}`,
          `fill:none;stroke:${k.spec("alpha").linie || "currentColor"};stroke-width:${k.SW}`,
        );
        const [x, y] = punkt(1, grad);
        const abstand = k.winkelabstand("alpha", r, x - mitte[0], y - mitte[1]);
        label("alpha", abstand, grad);
      }
    }
    return (
      bild +
      svg.svgCircle(
        k,
        ...mitte,
        2,
        "mtg-r-mittelpunkt",
        "fill:currentColor;stroke:none",
      )
    );
  }

  const renderer = Base.erzeugeRenderer({
    figur: "kreisfigur",
    name: "Kreisfigur",
    typen,
    masse,
    winkel: ["alpha"],
    pflichtmasse: (typ) =>
      ({
        kreis: ["r"],
        kreisring: ["r", "R"],
        sektor: ["r", "alpha"],
        bogen: ["r", "alpha"],
      })[typ],
    zeichne,
  });
  Base.registriereRenderer(
    root,
    typeof module !== "undefined" ? module : null,
    "MTGCircleRenderer",
    renderer,
  );
})(globalThis);
