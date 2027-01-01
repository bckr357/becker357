/*! Geraden und Strahlensätze – siehe RENDERER-FORMAT.md */
(function (root) {
  "use strict";
  const Base = root.MTGRendererBase;
  if (!Base) throw new Error("renderer-base.js vor line-renderer.js laden.");
  const R = Math.PI / 180,
    W = 640,
    H = 460;

  const cr = (o, a, b) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  function quadGeom(t, bl) {
    const hd = [0, 180 - t[1]];
    hd[2] = hd[1] + 180 - t[2];
    hd[3] = hd[2] + 180 - t[3];
    const e = (a) => [Math.cos(a * R), Math.sin(a * R)],
      e1 = e(hd[1]),
      e3 = e(hd[2]),
      e4 = e(hd[3]);
    for (const b of [bl, 0.9, 1.1, 0.7, 1.3, 0.5, 1.5, 0.4, 1.7, 0.3, 2]) {
      const rx = -(1 + b * e1[0]),
        ry = -(b * e1[1]),
        det = e3[0] * e4[1] - e3[1] * e4[0];
      if (Math.abs(det) < 1e-6) continue;
      const c = (rx * e4[1] - ry * e4[0]) / det,
        d = (e3[0] * ry - e3[1] * rx) / det;
      if (!(c > 0.55 && d > 0.55)) continue;
      const Cm = [1 + b * e1[0], b * e1[1]],
        P = [[0, 0], [1, 0], Cm, [Cm[0] + c * e3[0], Cm[1] + c * e3[1]]];
      const sg = [0, 1, 2, 3].map((i) =>
        Math.sign(cr(P[i], P[(i + 1) % 4], P[(i + 2) % 4])),
      );
      if (sg.every((x) => x === sg[0])) return { P, hd };
    }
    // Tangentenviereck als konstruktiver Ausweg bei sehr spitzen Winkeln.
    const sides = t.map((x) => 1 / Math.tan((x * R) / 2));
    const P = [[0, 0]];
    for (let i = 0; i < 3; i++) {
      const len = sides[i] + sides[i + 1],
        dir = e(hd[i]);
      P.push(P[i].map((x, j) => x + len * dir[j]));
    }
    return { P, hd };
  }

  function dreieck(laenge, alpha, beta, gamma) {
    const seite = (laenge * Math.sin(beta * R)) / Math.sin(gamma * R);
    return [
      [0, 0],
      [laenge, 0],
      [seite * Math.cos(alpha * R), seite * Math.sin(alpha * R)],
    ];
  }

  function zeichnungsgeometrie(mode, m, svg, versatz, o) {
    const versetze = (P, art) => svg.zeichnungsversatzPunkte(P, versatz, art);
    if (mode === "angle") return { a: m.alpha };
    const winkel = (P) => P.map((_, i) => svg.messeBogen(P, i).it / R);
    if (mode === "cross" || mode === "parallel") {
      return { a: svg.schnittwinkel(m.alpha, versatz) };
    }
    if (mode === "quad") {
      const t = [m.alpha1, m.alpha2, m.alpha3, m.alpha4];
      const original = quadGeom(t, 1);
      const P = versetze(original.P, o.par ? "paralleltrapez" : "frei");
      return P === original.P
        ? { ...original, t }
        : { P, t: winkel(P), hd: P.map((_, i) => svg.messeBogen(P, i).a1 / R) };
    }
    if (mode === "rays") {
      const psi = Math.acos(
        Math.max(
          -1,
          Math.min(1, (m.za ** 2 + m.zb ** 2 - m.ab ** 2) / (2 * m.za * m.zb)),
        ),
      );
      const original = [
        [0, 0],
        [m.za, 0],
        [m.zb * Math.cos(psi), m.zb * Math.sin(psi)],
      ];
      const P = versetze(original, "geraden");
      const x1 = Math.hypot(...P[1]),
        y1 = Math.hypot(...P[2]);
      const faktor = m.za2 / m.za;
      return P === original
        ? { x1: m.za, x2: m.za2, y1: m.zb, y2: m.zb2, psi: psi / R }
        : { x1, x2: x1 * faktor, y1, y2: y1 * faktor, psi: winkel(P)[0] };
    }
    const t =
      mode === "triangle"
        ? [m.alpha1, m.alpha2, m.alpha3]
        : [m.alpha, m.beta, m.gamma];
    const original = dreieck(1, ...t);
    const P = versetze(original, "geraden");
    return { P, t: P === original ? t : winkel(P) };
  }

  function render(mode, disp, L, o) {
    const { fs, rad, ctx, scale, ox, oy } = o;
    const halbeSchnittgerade = ctx.o.schnittgeradenlaenge / 2;
    const ueberstand = ctx.o.schnittgeradenueberstand;
    const maxRadius =
      { angle: 125, cross: halbeSchnittgerade, parallel: ueberstand }[mode] ?? 200;
    const geraden = [];
    const ln = (a, b, c) =>
      '<line class="mtg-r-bogen" stroke-width="' +
      (c ? 0.8 : o.sw) +
      '" x1="' +
      a[0] +
      '" y1="' +
      a[1] +
      '" x2="' +
      b[0] +
      '" y2="' +
      b[1] +
      '"/>';
    function vt(text, x, y, tex) {
      if (ctx.o.zeige.ecken)
        ctx.freitext(
          text,
          ox + x * scale,
          oy + y * scale,
          ctx.FS + 2,
          ctx.FW,
          tex,
        );
      return "";
    }
    const winkelTexte = [];
    // Erst nach allen Bögen zeichnen. Jeder Schenkel kann einen anderen
    // Überstand brauchen, auch an den beiden Enden derselben Geraden.
    function sichereSchenkel([x, y], [px, py]) {
      for (const g of geraden) {
        const [[ax, ay], [bx, by]] = g;
        const dx = bx - ax,
          dy = by - ay;
        const len = Math.hypot(dx, dy);
        const aufGerade = (u, v) =>
          Math.abs((u - ax) * dy - (v - ay) * dx) <= 1e-7 * len;
        if (!len || !aufGerade(x, y) || !aufGerade(px, py)) continue;
        const t = ((px - ax) * dx + (py - ay) * dy) / len;
        if (t < -1e-7 || t > len + 1e-7) {
          const rand = ((t < 0 ? -1 : 1) * o.sw) / len;
          g[t < 0 ? 0 : 1] = [px + rand * dx, py + rand * dy];
        }
        return;
      }
    }
    function mark(V, a1, sw, rad, key, L, fs) {
      const lb = L[key];
      if (!lb || lb.hide) return "";
      const m = (a1 + sw * lb.p) * R;
      rad =
        lb.radius ??
        ctx.winkelradius(key, rad * scale, m, sw * R, maxRadius * scale) /
          scale;
      const punkt = (a) => {
        const p = [V[0] + rad * Math.cos(a * R), V[1] - rad * Math.sin(a * R)];
        if (mode !== "angle") sichereSchenkel(V, p);
        return p.join(",");
      };
      const d =
        "M" + punkt(a1) + " A" + rad + " " + rad + " 0 " + (sw > 180 ? 1 : 0) + " 0 " + punkt(a1 + sw);
      const w = o.svg.schaetzeTextbreite(lb.width, ctx.FS) / (2 * scale);
      let tx, ty;
      // Bei Kollisionen nur entlang des Bogens ausweichen.
      const offsets =
        lb.distance == null && lb.p === 0.5
          ? [0, 0.14, -0.14, 0.26, -0.26]
          : [0];
      for (const offset of offsets) {
        const a = m + offset * sw * R;
        const ux = Math.cos(a),
          uy = -Math.sin(a);
        const lr = ctx.winkelabstand(key, rad * scale, ux, uy) / scale;
        const x = V[0] + lr * ux;
        const y = V[1] + lr * uy;
        if (offset === 0) {
          tx = x;
          ty = y;
        }
        if (x < w || x > W - w || y < fs || y > H - fs) continue;
        if (
          winkelTexte.some(
            (p) => Math.abs(x - p.x) < w + p.w && Math.abs(y - p.y) < fs * 1.4,
          )
        )
          continue;
        tx = x;
        ty = y;
        break;
      }
      winkelTexte.push({ x: tx, y: ty, w });
      return `<path class="mtg-r-bogen" stroke-width="${o.sw * 0.6}"${lb.ca ? ` style="stroke:${lb.ca}"` : ""} d="${d}"/>${lbl(tx, ty, lb)}`;
    }
    function lbl(tx, ty, lb) {
      ctx.label(lb.key, ox + scale * tx, oy + scale * ty);
      return "";
    }
    /* Bemaßungslinie neben der Strecke U–W */
    function dim(U, W, off, hint, key, L, fs) {
      const lb = L[key];
      if (!lb || lb.hide) return "";
      if (lb.distance != null) off = lb.distance / scale;
      const dx = W[0] - U[0],
        dy = W[1] - U[1],
        len = Math.hypot(dx, dy) || 1;
      let nx = -dy / len,
        ny = dx / len;
      if (nx * hint[0] + ny * hint[1] < 0) {
        nx = -nx;
        ny = -ny;
      }
      const P1 = [U[0] + nx * off, U[1] + ny * off],
        P2 = [W[0] + nx * off, W[1] + ny * off],
        p = lb.p ?? 0.5;
      const st = lb.ca ? ` style="stroke:${lb.ca}"` : "";
      const mk = (a, b) => ln(a, b, "dimln").replace("/>", `${st}/>`);
      return (
        mk(P1, P2) +
        mk(U, P1) +
        mk(W, P2) +
        lbl(P1[0] + (P2[0] - P1[0]) * p, P1[1] + (P2[1] - P1[1]) * p, lb)
      );
    }
    function fitter(segs, m, breite = W, hoehe = H) {
      const pts = segs.flat(),
        xs = pts.map((p) => p[0]),
        ys = pts.map((p) => p[1]),
        minx = Math.min(...xs),
        maxx = Math.max(...xs),
        miny = Math.min(...ys),
        maxy = Math.max(...ys);
      const sc = Math.min(
          (breite - 2 * m) / (maxx - minx),
          (hoehe - 2 * m) / (maxy - miny),
        ),
        ox = (W - (maxx - minx) * sc) / 2,
        oy = (H - (maxy - miny) * sc) / 2;
      return (p) => [ox + (p[0] - minx) * sc, H - (oy + (p[1] - miny) * sc)];
    }
    const extend = (U, V, f) => [
      [U[0] - (V[0] - U[0]) * f, U[1] - (V[1] - U[1]) * f],
      [V[0] + (V[0] - U[0]) * f, V[1] + (V[1] - U[1]) * f],
    ];
    const cross = (a, b, c, d) =>
      cr(a, b, c) * cr(a, b, d) < 0 && cr(c, d, a) * cr(c, d, b) < 0;
    /* disp: Ausgabe von deviate, L: Beschriftungen, o:{fs,rad,gap,len,proof,sand} */
    let s = "";
    if (mode === "angle") {
      const length = 135;
      const x = length * Math.cos(disp.a * R);
      const y = -length * Math.sin(disp.a * R);
      const cx = (W - length - Math.min(-42, x)) / 2;
      const cy = (H - Math.min(-52, y) - Math.max(0, y)) / 2;
      const vertex = [cx, cy];
      geraden.push([vertex, [cx + length, cy]], [vertex, [cx + x, cy + y]]);
      s += mark(vertex, 0, disp.a, rad, "alpha", L, fs);
      if (disp.a === 90 && !L.alpha.hide) {
        s += `<circle class="mtg-r-punkt" cx="${cx + 6}" cy="${cy - 6}" r="2"/>`;
      }
    } else if (mode === "cross") {
      const cx = 320,
        cy = 230,
        a = disp.a,
        r = halbeSchnittgerade,
        P = [cx + r * Math.cos(a * R), cy - r * Math.sin(a * R)],
        Q = [cx - r * Math.cos(a * R), cy + r * Math.sin(a * R)];
      const halbbreite = ctx.o.grundgeradenlaenge / 2;
      geraden.push(
        [
          [cx - halbbreite, cy],
          [cx + halbbreite, cy],
        ],
        [P, Q],
      );
      ["alpha", "beta", "gamma", "delta"].forEach((k, i) => {
        s += mark(
          [cx, cy],
          [0, a, 180, 180 + a][i],
          [a, 180 - a, a, 180 - a][i],
          rad,
          k,
          L,
          fs,
        );
      });
    } else if (mode === "parallel") {
      const a = disp.a,
        hh = Math.min((o.gap || 130) / 2, 200 * Math.abs(Math.tan(a * R))),
        dx = hh / Math.tan(a * R),
        y1 = 230 - hh,
        y2 = 230 + hh,
        P = [320 + dx, y1],
        Q = [320 - dx, y2],
        ex = ueberstand * Math.cos(a * R),
        ey = ueberstand * Math.sin(a * R),
        hl = Math.min(305, Math.max((o.len || 580) / 2, Math.abs(dx) + 30));
      geraden.push(
        [
          [320 - hl, y1],
          [320 + hl, y1],
        ],
        [
          [320 - hl, y2],
          [320 + hl, y2],
        ],
        [
          [Q[0] - ex, Q[1] + ey],
          [P[0] + ex, P[1] - ey],
        ],
      );
      s +=
        vt("g", 320 + hl - 8, y1 + 14, "g") +
        vt("h", 320 + hl - 8, y2 - 14, "h") +
        vt("g ∥ h", 320 - hl + 2 * fs, (y1 + y2) / 2, "g \\parallel h") +
        (ctx.o.schnittgeradenbeschriftung
          ? vt("k", P[0] + ex + 12, P[1] - ey - 6, "k")
          : "");
      const st = [0, a, 180, 180 + a],
        sw = [a, 180 - a, a, 180 - a],
        bogenradius = Math.max(1, rad - 4);
      ["alpha", "beta", "gamma", "delta"].forEach((k, i) => {
        s += mark(P, st[i], sw[i], bogenradius, k, L, fs);
      });
      ["alphaStrich", "betaStrich", "gammaStrich", "deltaStrich"].forEach(
        (k, i) => {
          s += mark(Q, st[i], sw[i], bogenradius, k, L, fs);
        },
      );
    } else if (mode === "triangle") {
      const Pm = disp.P,
        [A, B, C] = Pm;
      const segs = [
        [A, B],
        [B, C],
        [C, A],
      ].map(([U, V]) => extend(U, V, ctx.o.dreiecksueberstand));
      const eckwinkel = Pm.map(([x, y], i) => {
        const [nx, ny] = Pm[(i + 1) % 3];
        const start = Math.atan2(ny - y, nx - x) / R;
        const innen = disp.t[i];
        return [
          ["alpha", start, innen],
          ["beta", start + innen, 180 - innen],
          ["gamma", start + 180, innen],
          ["delta", start + 180 + innen, 180 - innen],
        ].map(([name, von, winkel]) => ({ key: name + (i + 1), von, winkel }));
      });
      let T;
      if (!o.proof && ctx.o.dreieckslaenge > 0) {
        // Die sichtbaren Bögen vor dem Platzieren mit den echten Textmaßen bestimmen.
        const radien = eckwinkel.map((boegen) => {
          let radius = 0;
          for (const { key, von, winkel } of boegen) {
            const label = L[key];
            if (!label || label.hide) continue;
            label.radius = ctx.winkelradius(
              key,
              rad,
              (von + winkel * label.p) * R,
              winkel * R,
            );
            radius = Math.max(radius, label.radius);
          }
          return radius;
        });
        const seiten = Pm.map(([x, y], i) => {
          const [nx, ny] = Pm[(i + 1) % 3];
          return Math.hypot(nx - x, ny - y);
        });
        let faktor = ctx.o.dreieckslaenge / Math.max(...seiten);
        // Getrennte Kreise garantieren auch bei Außenwinkeln getrennte Bögen.
        seiten.forEach((seite, i) => {
          const summe = radien[i] + radien[(i + 1) % 3];
          faktor = Math.max(faktor, (summe + 2 * o.sw) / seite);
        });
        const xs = segs.flat().map(([x]) => x * faktor);
        const ys = segs.flat().map(([, y]) => y * faktor);
        Pm.forEach(([x, y], i) => {
          xs.push(x * faktor - radien[i], x * faktor + radien[i]);
          ys.push(y * faktor - radien[i], y * faktor + radien[i]);
        });
        const rand = ctx.o.ansicht.rand;
        const breite = Math.max(
          ctx.o.ansicht.breite,
          Math.ceil(Math.max(...xs) - Math.min(...xs) + 2 * rand),
        );
        const hoehe = Math.ceil(Math.max(...ys) - Math.min(...ys) + 2 * rand);
        ctx.zeichenflaeche = { breite, hoehe };
        const dx = (breite - Math.min(...xs) - Math.max(...xs)) / 2 - ox;
        const dy = (hoehe + Math.min(...ys) + Math.max(...ys)) / 2 - oy;
        T = ([x, y]) => [dx + x * faktor, dy - y * faktor];
      } else {
        T = o.proof
          ? fitter(segs, 85)
          : fitter(
              segs,
              ctx.o.ansicht.rand,
              ctx.o.ansicht.breite,
              ctx.o.ansicht.hoehe,
            );
      }
      segs.forEach((g) => {
        geraden.push(g.map(T));
      });
      for (let i = 0; i < 3; i++) {
        const VS = T(Pm[i]);
        s += vt("ABC"[i], VS[0] + 12, VS[1] + (i === 2 ? -14 : 15));
        if (o.proof && i === 2) continue;
        for (const { key, von, winkel } of eckwinkel[i]) {
          s += mark(VS, von, winkel, rad, key, L, fs);
        }
      }
      if (o.proof) {
        const [al, be, ga] = disp.t;
        /* Parallele zu AB durch die Spitze C: sechs Winkel an C (neue Aufteilung) */
        const CS = T(C);
        // Die Parallele trennt die Außenwinkel. Ihre Gesamtbögen liegen außen.
        s += mark(CS, 360 - be, 180 - ga, rad + 2 * fs, "beta3", L, fs);
        s += mark(CS, 180 - be, 180 - ga, rad + 2 * fs, "delta3", L, fs);
        geraden.push([
          [30, CS[1]],
          [610, CS[1]],
        ]);
        [
          ["epsilon", 180, al],
          ["alpha3", 180 + al, ga],
          ["phi", 360 - be, be],
          ["epsilonStrich", 0, al],
          ["gamma3", al, ga],
          ["phiStrich", 180 - be, be],
        ].forEach(([k, st, sw]) => {
          s += mark(CS, st, sw, rad, k, L, fs);
        });
      }
    } else if (mode === "quad") {
      const { P, hd, t } = disp;
      let f = 0.35,
        segs;
      for (; f >= 0.06; f -= 0.03) {
        segs = [0, 1, 2, 3].map((i) => extend(P[i], P[(i + 1) % 4], f));
        if (
          !cross(segs[0][0], segs[0][1], segs[2][0], segs[2][1]) &&
          !cross(segs[1][0], segs[1][1], segs[3][0], segs[3][1])
        )
          break;
      }
      const T = fitter(segs, 90);
      segs.forEach((g) => {
        geraden.push(g.map(T));
      });
      for (let i = 0; i < 4; i++) {
        const VS = T(P[i]),
          a1 = hd[i],
          I = t[i],
          st = [a1, a1 + I, a1 + 180, a1 + 180 + I],
          sw = [I, 180 - I, I, 180 - I];
        ["alpha", "beta", "gamma", "delta"].forEach((l, j) => {
          s += mark(VS, st[j], sw[j], rad, l + (i + 1), L, fs);
        });
      }
    } else if (mode === "rays") {
      const d = disp,
        sand = !!o.sand,
        c = Math.cos(d.psi * R),
        sn = Math.sin(d.psi * R),
        k = sand ? -1 : 1;
      const Z = [0, 0],
        A = [d.x1, 0],
        A2 = [k * d.x2, 0],
        B = [d.y1 * c, d.y1 * sn],
        B2 = [k * d.y2 * c, k * d.y2 * sn];
      const r1 = [
          [sand ? -d.x2 * 1.15 : 0, 0],
          [Math.max(d.x1, sand ? d.x1 : d.x2) * 1.15, 0],
        ],
        ux = Math.max(d.y1, sand ? d.y1 : d.y2) * 1.15,
        lx = sand ? d.y2 * 1.15 : 0;
      const r2 = [
          [-lx * c, -lx * sn],
          [ux * c, ux * sn],
        ],
        g1 = extend(A, B, 0.25),
        g2 = extend(A2, B2, 0.25);
      const T = fitter([r1, r2, g1, g2], 95);
      s += [r1, r2, g1, g2].map((g) => ln(T(g[0]), T(g[1]))).join("");
      const ctr = T([
        (A[0] + A2[0] + B[0] + B2[0]) / 4,
        (A[1] + A2[1] + B[1] + B2[1]) / 4,
      ]);
      [
        ["Z", Z],
        ["A", A],
        ["A′", A2],
        ["B", B],
        ["B′", B2],
      ].forEach(([n, p]) => {
        const q = T(p);
        let dx = q[0] - ctr[0],
          dy = q[1] - ctr[1];
        const l = Math.hypot(dx, dy) || 1;
        dx = dx / l;
        dy = dy / l;
        if (n === "Z") {
          dx = -0.7;
          dy = -0.7;
        }
        s +=
          `<circle class="mtg-r-punkt" cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="3"/>` +
          vt(n, q[0] + dx * 17, q[1] + dy * 17);
      });
      const h1 = [0, 1],
        h2 = [-1, -0.3];
      s +=
        dim(T(Z), T(A), 24, h1, "za", L, fs) +
        dim(T(Z), T(A2), sand ? 24 : 50, h1, "za2", L, fs) +
        dim(T(Z), T(B), 24, h2, "zb", L, fs) +
        dim(T(Z), T(B2), sand ? 24 : 50, h2, "zb2", L, fs);
      s +=
        dim(T(A), T(B), 26, [1, 0], "ab", L, fs) +
        dim(T(A2), T(B2), 26, sand ? [-1, 0] : [1, 0], "ab2", L, fs);
      s +=
        dim(T(A), T(A2), sand ? 72 : -26, h1, "aa2", L, fs) +
        dim(T(B), T(B2), sand ? 72 : -26, h2, "bb2", L, fs);
    } else {
      const cx = 320,
        cy = 230,
        [t1, t2, t3] = disp.t,
        b = -t1,
        dirs = [b, b + t1, b + t1 + t2];
      dirs.forEach((d) => {
        const P = [cx + 210 * Math.cos(d * R), cy - 210 * Math.sin(d * R)],
          Q = [cx - 210 * Math.cos(d * R), cy + 210 * Math.sin(d * R)];
        geraden.push([P, Q]);
      });
      const st = [
          b,
          b + t1,
          b + t1 + t2,
          b + 180,
          b + 180 + t1,
          b + 180 + t1 + t2,
        ],
        sw = [t1, t2, t3, t1, t2, t3];
      [
        "alpha",
        "beta",
        "gamma",
        "alphaStrich",
        "betaStrich",
        "gammaStrich",
      ].forEach((k, i) => {
        s += mark([cx, cy], st[i], sw[i], rad, k, L, fs);
      });
    }
    return geraden.map(([a, b]) => ln(a, b)).join("") + s;
  }
  const typen = {
    winkel: "Einzelwinkel",
    geradenkreuzung: "Einfache Geradenkreuzung",
    parallelen: "Doppelte Kreuzung an Parallelen",
    geradenbuendel: "Drei Geraden durch einen Punkt",
    dreieck: "Dreieck aus drei Geraden",
    dreieckBeweis: "Dreieck mit Beweisparallele",
    viereck: "Vier Geraden bilden ein Viereck",
    viereckParallel: "Viereck mit parallelen Seiten",
    strahlensatz: "Strahlensätze",
    sanduhr: "Strahlensätze (Sanduhr)",
  };
  const modes = {
    winkel: "angle",
    geradenkreuzung: "cross",
    parallelen: "parallel",
    geradenbuendel: "concurrent",
    dreieck: "triangle",
    dreieckBeweis: "triangle",
    viereck: "quad",
    viereckParallel: "quad",
    strahlensatz: "rays",
    sanduhr: "rays",
  };
  const main = ["alpha", "beta", "gamma", "delta"];
  const winkel = [
    ...main,
    ...[1, 2, 3, 4].flatMap((i) => main.map((k) => k + i)),
    "epsilon",
    "phi",
    ...[...main, "epsilon", "phi"].map((k) => k + "Strich"),
  ];
  const masse = [
    ...winkel,
    "za",
    "za2",
    "zb",
    "zb2",
    "ab",
    "ab2",
    "aa2",
    "bb2",
  ];

  function zeichne(ctx, svg) {
    const { o, typ, m } = ctx,
      mode = modes[typ],
      v = o.zeichnungsversatz;
    const { breite, hoehe } = o.ansicht;
    let referenzhoehe = H;
    if (mode === "cross") referenzhoehe = o.schnittgeradenlaenge + 14;
    if (mode === "parallel")
      referenzhoehe = o.parallelenabstand + 2 * o.schnittgeradenueberstand + 14;
    const scale =
        mode === "angle" || typ === "dreieck" ? 1 : Math.min(breite / W, hoehe / referenzhoehe),
      ox = (breite - scale * W) / 2,
      oy = (hoehe - scale * H) / 2;
    const opt = {
      ctx,
      svg,
      scale,
      ox,
      oy,
      fs: ctx.FS / scale,
      rad: ctx.AR / scale,
      sw: ctx.SW / scale,
      gap: o.parallelenabstand,
      len: o.parallelenlaenge,
      proof: typ === "dreieckBeweis",
      sand: typ === "sanduhr",
      par: typ === "viereckParallel",
    };
    const disp = zeichnungsgeometrie(mode, m, svg, v, opt);
    const labels = {};
    for (const key of masse) {
      if (!ctx.hatMass(key)) continue;
      const angle = winkel.includes(key);
      const pos = angle
        ? o.winkelbeschriftung[key]
        : ctx.linienparameter(key, 0.5, null);
      labels[key] = {
        key,
        hide: !ctx.sichtbar(key) || !(angle ? o.zeige.winkel : o.zeige.seiten),
        width: ctx.klarLaenge(key),
        ca: ctx.spec(key).linie,
        p: angle ? pos.position : pos.t,
        distance: pos.abstand,
      };
    }
    return (
      '<g transform="translate(' +
      ox +
      " " +
      oy +
      ") scale(" +
      scale +
      ')">' +
      render(mode, disp, labels, opt) +
      "</g>"
    );
  }

  function range(standard, min, max, name) {
    return {
      standard,
      pruefe(x, fehler) {
        if (!Number.isFinite(x) || x < min || x > max)
          throw fehler(`${name} muss zwischen ${min} und ${max} liegen.`);
        return x;
      },
    };
  }
  const renderer = Base.erzeugeRenderer({
    name: "Geraden",
    figur: "geraden",
    typen,
    masse,
    winkel,
    zeichne,
    pflichtmasse: (typ) =>
      ({
        angle: ["alpha"],
        cross: ["alpha"],
        parallel: ["alpha"],
        concurrent: main.slice(0, 3),
        triangle: ["alpha1", "alpha2", "alpha3"],
        quad: ["alpha1", "alpha2", "alpha3", "alpha4"],
        rays: ["za", "za2", "zb", "zb2", "ab", "ab2"],
      })[modes[typ]],
    zusatzoptionen: {
      winkelradien: {
        standard: {},
        pruefe(werte, fehler) {
          if (!werte || typeof werte !== "object" || Array.isArray(werte)) {
            throw fehler("winkelradien muss ein Objekt sein.");
          }
          for (const [key, wert] of Object.entries(werte)) {
            if (!winkel.includes(key))
              throw fehler(`Unbekannter Winkel: ${key}`);
            range(30, 5, 200, `winkelradien.${key}`).pruefe(wert, fehler);
          }
          return werte;
        },
      },
      grundgeradenlaenge: range(560, 40, 600, "grundgeradenlaenge"),
      schnittgeradenlaenge: range(420, 40, 440, "schnittgeradenlaenge"),
      schnittgeradenueberstand: range(75, 0, 110, "schnittgeradenueberstand"),
      schnittgeradenbeschriftung: {
        standard: true,
        pruefe(x, fehler) {
          if (typeof x !== "boolean")
            throw fehler("schnittgeradenbeschriftung muss boolesch sein.");
          return x;
        },
      },
      dreieckslaenge: range(0, 0, 4000, "dreieckslaenge"),
      dreiecksueberstand: range(0.35, 0, 1, "dreiecksueberstand"),
      parallelenabstand: range(130, 80, 260, "parallelenabstand"),
      parallelenlaenge: range(580, 240, 600, "parallelenlaenge"),
    },
  });
  Base.registriereRenderer(
    root,
    typeof module !== "undefined" ? module : null,
    "MTGLineRenderer",
    renderer,
  );
})(globalThis);
