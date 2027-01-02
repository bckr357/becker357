/*! Maßstäbliche Vergleiche – siehe RENDERER-FORMAT.md */
(function (root) {
  "use strict";
  const Base = root.MTGRendererBase;
  const typen = {
    dreieck: "Ähnliche Dreiecke",
    streckung: "Zentrische Streckung",
    strahlensatz: "Strahlensätze",
    sanduhr: "Sanduhr",
    quadrat: "Quadrate",
    wuerfel: "Würfel",
  };
  const rays = ["za", "zb", "ab", "za2", "zb2", "ab2"];
  const triangle = ["a", "b", "c", "bildA", "bildB", "bildC"];
  const isRay = (t) => t === "strahlensatz" || t === "sanduhr";
  const keys = (t) =>
    isRay(t) ? rays : t === "dreieck" ? triangle : ["a", "bildA"];
  function zeichne(ctx, svg) {
    const { typ, m, o } = ctx,
      W = o.ansicht.breite,
      H = o.ansicht.hoehe;
    const first = "var(--vergleich-original,#1971c2)",
      second = "var(--vergleich-bild,#c36412)",
      ink = "var(--vergleich-text,#354963)";
    const scale = Math.min(W / 640, H / 400),
      font = Math.max(16, ctx.FS / scale);
    const bottom = o.zeige.seiten ? 310 : 390;
    const stroke = ctx.SW / scale;
    let body = "";
    function poly(p, c, opacity = 0.12) {
      body += `<polygon points="${p.join(" ")}" fill="${c}" fill-opacity="${opacity}" stroke="${c}" stroke-width="${stroke}" stroke-linejoin="round"/>`;
    }
    function line(a, b, c = ink, dash = "") {
      body += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${c}" stroke-width="${stroke}" stroke-dasharray="${dash}"/>`;
    }
    const add = ([x, y], [u, v]) => [x + u, y + v];
    const mul = ([x, y], s) => [x * s, y * s];
    function point(p, name, dx, dy, color) {
      if (!o.zeige.ecken) return;
      const [x, y] = p;
      body += `<circle data-punkt="${name}" cx="${x}" cy="${y}" r="5" fill="${color}"/><text x="${x + dx}" y="${y + dy}" text-anchor="middle" dominant-baseline="central" fill="${color}" font-size="${font}" font-weight="650">${name}</text>`;
    }
    function fit(points) {
      const xs = points.map((p) => p[0]),
        ys = points.map((p) => p[1]),
        left = Math.min(...xs),
        top = Math.min(...ys);
      const w = Math.max(...xs) - left,
        h = Math.max(...ys) - top,
        s = Math.min(548 / w, (bottom - 76) / h);
      return ([x, y]) => [
        320 + (x - left - w / 2) * s,
        bottom / 2 + (y - top - h / 2) * s,
      ];
    }
    if (isRay(typ)) {
      const sand = typ === "sanduhr",
        sign = sand ? -1 : 1;
      const cos = Math.max(
        -1,
        Math.min(
          1,
          (m.za * m.za + m.zb * m.zb - m.ab * m.ab) / (2 * m.za * m.zb),
        ),
      );
      const u = Math.sqrt((1 + cos) / 2),
        v = Math.sqrt((1 - cos) / 2);
      const raw = [
        [0, 0],
        [u * m.za, -v * m.za],
        [u * m.zb, v * m.zb],
        [sign * u * m.za2, -sign * v * m.za2],
        [sign * u * m.zb2, sign * v * m.zb2],
      ];
      const [z, a, b, c, d] = raw.map(fit(raw));
      poly([z, c, d], second, 0.06);
      poly([z, a, b], first, 0.12);
      line(z, a, ink);
      line(z, b, ink);
      line(z, c, ink);
      line(z, d, ink);
      line(a, b, first);
      line(c, d, second);
      point(z, "Z", sand ? 0 : -20, sand ? -23 : 0, ink);
      for (const [p, q, name, dir] of [
        [a, c, "A", -1],
        [b, d, "B", 1],
      ]) {
        const close = Math.hypot(p[0] - q[0], p[1] - q[1]) < 52;
        const shift = close ? (p[0] < q[0] ? -18 : 18) : 0;
        point(p, name, shift, dir * 22, first);
        point(q, name + "′", -shift, sign * dir * 22, second);
      }
    } else if (typ === "streckung") {
      const origin = [0, 0],
        source = [
          [m.a, 0],
          [m.a + 1.6, 1.8],
          [m.a - 0.4, 1.8],
        ];
      const image = source.map((p) => mul(p, m.k)),
        map = fit([origin, ...source, ...image]);
      const z = map(origin),
        a = source.map(map),
        b = image.map(map);
      for (let i = 0; i < 3; i++) line(z, m.k > 1 ? b[i] : a[i], ink, "6 7");
      poly(a, first);
      poly(b, second);
      point(z, "Z", -18, 0, ink);
      const symbol = ctx.symbol;
      ctx.symbol = (key) =>
        symbol(key) && Base.SYMBOLE[key === "a" ? "za" : "za2"];
      for (let i = 0; i < 3; i++) {
        const dy = i === 0 ? -21 : 21;
        const dx = m.k >= 1 ? 12 : -12;
        point(a[i], "ABC"[i], -dx, dy, first);
        point(b[i], "ABC"[i] + "′", dx, dy, second);
      }
    } else {
      const cube = typ === "wuerfel",
        tri = typ === "dreieck";
      const x = tri ? (m.b * m.b + m.c * m.c - m.a * m.a) / (2 * m.c) : 0;
      const h = tri ? Math.sqrt(Math.max(0, m.b * m.b - x * x)) : m.a;
      const depth = cube ? svg.kavalier([0, m.a, 0])[0] : 0;
      const w = tri ? Math.max(m.c, x) - Math.min(0, x) : m.a + depth;
      const s = Math.min(
        510 / (w * (1 + m.k)),
        (bottom - 86) / ((h + depth) * Math.max(1, m.k)),
      );
      const left = (640 - w * s * (1 + m.k) - 86) / 2,
        y = (bottom + (h + depth) * s * Math.max(1, m.k)) / 2;
      for (const image of [false, true]) {
        const f = image ? s * m.k : s,
          base = left + (image ? w * s + 86 : 0),
          c = image ? second : first;
        if (tri) {
          const start = base - Math.min(0, x) * f;
          const p = [
            [start, y],
            [start + m.c * f, y],
            [start + x * f, y - h * f],
          ];
          poly(p, c);
          p.forEach((v, i) =>
            point(v, "ABC"[i] + (image ? "′" : ""), 0, i === 2 ? -21 : 21, c),
          );
        } else {
          const side = f * m.a,
            offset = [depth * f, -depth * f];
          const a = [base, y],
            b = [base + side, y],
            d = [base, y - side],
            e = [base + side, y - side];
          poly([a, b, e, d], c, 0.14);
          if (cube) {
            poly([d, e, add(e, offset), add(d, offset)], c, 0.27);
            poly([b, e, add(e, offset), add(b, offset)], c, 0.4);
          }
          if (image && Number.isInteger(m.k) && m.k >= 2 && m.k <= 6) {
            const faces = [[a, [side, 0], [0, -side]]];
            if (cube)
              faces.push([d, [side, 0], offset], [b, [0, -side], offset]);
            for (const [p, u, v] of faces)
              for (let j = 1; j < m.k; j++) {
                const q = add(p, mul(u, j / m.k)),
                  r = add(p, mul(v, j / m.k));
                line(q, add(q, v), c);
                line(r, add(r, u), c);
              }
          }
        }
      }
    }
    const ox = (W - 640 * scale) / 2,
      oy = (H - 400 * scale) / 2;
    if (o.zeige.seiten) {
      const items = keys(typ),
        cols = items.length === 2 ? 2 : 3;
      items.forEach((key, i) =>
        ctx.label(
          key,
          ox + (((i % cols) + 0.5) * 640 * scale) / cols,
          oy + (335 + Math.floor(i / cols) * 40) * scale,
          0,
        ),
      );
    }
    return `<g transform="translate(${ox} ${oy}) scale(${scale})">${body}</g>`;
  }
  const renderer = Base.erzeugeRenderer({
    name: "Ähnlichkeit",
    figur: "aehnlichkeit",
    typen,
    masse: [...triangle, ...rays],
    winkel: [],
    pflichtmasse: (t) => (isRay(t) ? rays : [...keys(t), "k"]),
    versatzArt: () => "ohne",
    zeichne,
  });
  Base.registriereRenderer(
    root,
    typeof module !== "undefined" ? module : null,
    "MTGSimilarityRenderer",
    renderer,
  );
})(globalThis);
