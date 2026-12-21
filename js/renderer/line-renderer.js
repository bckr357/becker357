/*! Geraden und Strahlensätze – siehe RENDERER-FORMAT.md */
(function (root) {
  "use strict";
  const Base = root.MTGRendererBase;
  if (!Base) throw new Error("renderer-base.js vor line-renderer.js laden.");
  const R = Math.PI / 180,
    W = 640,
    H = 460;

  function shuffle(a, rng) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function versetzeKreuzung(real, rng, on) {
    if (!on) return real;
    for (let t = 0; t < 60; t++) {
      const s = rng() < 0.5 ? -1 : 1,
        x = real + s * (5 + rng() * 15);
      if (x >= 10 && x <= 170) return x;
    }
    return real + (real < 90 ? 10 : -10);
  }

  function versetzeDreiWinkel(real, rng, on) {
    if (!on) return real.slice();
    for (const mn of [8, 3, 0.5])
      for (let t = 0; t < 400; t++) {
        const s = rng() < 0.5 ? -1 : 1,
          d1 = s * (5 + rng() * 10),
          d2 = s * (5 + rng() * 10),
          d3 = -(d1 + d2);
        if (Math.abs(d3) < 5 || Math.abs(d3) > 20) continue;
        const p = shuffle([d1, d2, d3], rng),
          x = real.map((v, i) => v + p[i]);
        if (x.every((v) => v >= mn)) return x;
      }
    return real.slice();
  }

  function versetzeViereck(real, rng, on, par) {
    if (!on) return real.slice();
    if (par) {
      for (let k = 0; k < 300; k++) {
        const da = (rng() < 0.5 ? -1 : 1) * (5 + rng() * 15),
          db = (rng() < 0.5 ? -1 : 1) * (5 + rng() * 15),
          x = [real[0] + da, real[1] + db, real[2] - db, real[3] - da];
        if (x.every((v) => v >= 25 && v <= 155)) return x;
      }
      return real.slice();
    }
    for (const mn of [25, 10, 0.5])
      for (let k = 0; k < 800; k++) {
        const m1 = 5 + rng() * 15,
          m2 = 5 + rng() * 15,
          m3 = 5 + rng() * 15,
          m4 = m1 + m2 - m3;
        if (m4 < 5 || m4 > 20) continue;
        const p = shuffle([m1, m2, -m3, -m4], rng),
          x = real.map((v, i) => v + p[i]);
        if (x.every((v) => v >= mn && v <= 165)) return x;
      }
    return real.slice();
  }
  /* Strahlensatz-Figur: Anzeigelängen (px) weichen je 10 % bis 35 % vom realen Maßstab ab */

  function strahlenGeometrie(real, rng, on, sand) {
    const s = 250 / Math.max(real.za, real.za2, real.zb, real.zb2),
      sg = () => (rng() < 0.5 ? -1 : 1);
    let last = null;
    const mk = (lo, hi, tries) => {
      for (let t = 0; t < tries; t++) {
        const e = [0, 0, 0, 0].map(() => sg() * (0.12 + rng() * 0.18));
        const x1 = s * real.za * (1 + e[0]),
          x2 = s * real.za2 * (1 + e[1]),
          y1 = s * real.zb * (1 + e[2]),
          y2 = (y1 * x2) / x1;
        const P1 = s * real.ab * (1 + e[3]),
          cs = (x1 * x1 + y1 * y1 - P1 * P1) / (2 * x1 * y1);
        if (!(Math.abs(cs) < 1)) continue;
        const psi = Math.acos(cs) / R;
        if (psi < 24 || psi > 62) continue;
        const c = Math.cos(psi * R),
          sn = Math.sin(psi * R),
          p1 = Math.hypot(x1 - y1 * c, y1 * sn),
          p2 = Math.hypot(x2 - y2 * c, y2 * sn);
        if (!sand && (x2 - x1) * (real.za2 - real.za) <= 0) continue;
        last = { x1, x2, y1, y2, psi };
        const pairs = [
          [x1, real.za],
          [x2, real.za2],
          [y1, real.zb],
          [y2, real.zb2],
          [p1, real.ab],
          [p2, real.ab2],
        ];
        if (
          pairs.every(([d, r]) => {
            const q = Math.abs(d / (s * r) - 1);
            return q >= lo && q <= hi && d >= 25;
          })
        )
          return last;
      }
      return null;
    };
    if (!on) {
      const psi =
        Math.acos(
          Math.max(
            -1,
            Math.min(
              1,
              (real.za ** 2 + real.zb ** 2 - real.ab ** 2) /
                (2 * real.za * real.zb),
            ),
          ),
        ) / R;
      return {
        x1: s * real.za,
        x2: s * real.za2,
        y1: s * real.zb,
        y2: s * real.zb2,
        psi,
      };
    }
    return (
      mk(0.1, 0.35, 8000) ||
      mk(0.08, 0.45, 8000) ||
      last ||
      strahlenGeometrie(real, rng, false, sand)
    );
  }
  /* real: {schlüssel:Wert} reale Werte -> Anzeigewerte (Winkel: 5° bis 20° Abweichung) */

  function deviate(mode, real, rng, on, o) {
    if (mode === "cross" || mode === "parallel")
      return { a: versetzeKreuzung(real.alpha, rng, on) };
    if (mode === "quad")
      return {
        t: versetzeViereck(
          [real.alpha1, real.alpha2, real.alpha3, real.alpha4],
          rng,
          on,
          !!o.par,
        ),
        bl: on ? 0.55 + rng() * 0.7 : 1,
      };
    if (mode === "rays") return strahlenGeometrie(real, rng, on, !!o.sand);
    const t = versetzeDreiWinkel(
      mode === "triangle"
        ? [real.alpha1, real.alpha2, real.alpha3]
        : [real.alpha, real.beta, real.gamma],
      rng,
      on,
    );
    return mode === "triangle"
      ? { t }
      : { t, rot: -t[0] + (on ? rng() * 30 - 15 : 0) };
  }

  function render(mode, disp, L, o) {
    const { fs, rad, ctx, scale, ox, oy } = o;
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
    function vt(text, x, y) {
      if (ctx.o.zeige.ecken)
        ctx.freitext(text, ox + x * scale, oy + y * scale, ctx.FS + 2);
      return "";
    }
    const winkelTexte = [];
    function mark(V, a1, sw, rad, key, L, fs) {
      const lb = L[key];
      if (!lb || lb.hide) return "";
      const punkt = (a) =>
        [V[0] + rad * Math.cos(a * R), V[1] - rad * Math.sin(a * R)].join(",");
      const d =
        "M" + punkt(a1) + " A" + rad + " " + rad + " 0 0 0 " + punkt(a1 + sw);
      const m = (a1 + sw * (lb.p != null ? lb.p : 0.5)) * R,
        ux = Math.cos(m),
        uy = -Math.sin(m),
        tw = lb.width * 0.507 * fs + 4,
        hh = fs * 0.55;
      let lr = rad;
      for (; lr < rad + tw + hh + 10; lr += 0.5)
        if (
          Math.hypot(
            Math.max(Math.abs(lr * ux) - tw / 2, 0),
            Math.max(Math.abs(lr * uy) - hh, 0),
          ) >=
          rad + 6
        )
          break;
      if (lb.distance != null) lr = rad + lb.distance / scale;
      // Bei engen Figuren innerhalb desselben Sektors ausweichen.
      // Manuelle Wahl von Abstand und Position hat Vorrang.
      const w = tw / 2 + 3;
      let tx = V[0] + lr * ux,
        ty = V[1] + lr * uy;
      if (lb.distance == null && lb.p === 0.5) {
        suche: for (const extra of [0, fs, 2 * fs, 3 * fs]) {
          for (const offset of [0, 0.14, -0.14, 0.26, -0.26]) {
            const a = m + offset * sw * R;
            const x = V[0] + (lr + extra) * Math.cos(a);
            const y = V[1] - (lr + extra) * Math.sin(a);
            if (x < w || x > W - w || y < fs || y > H - fs) continue;
            if (
              winkelTexte.some(
                (p) =>
                  Math.abs(x - p.x) < w + p.w && Math.abs(y - p.y) < fs * 1.4,
              )
            )
              continue;
            tx = x;
            ty = y;
            break suche;
          }
        }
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
    function fitter(segs, m) {
      const pts = segs.flat(),
        xs = pts.map((p) => p[0]),
        ys = pts.map((p) => p[1]),
        minx = Math.min(...xs),
        maxx = Math.max(...xs),
        miny = Math.min(...ys),
        maxy = Math.max(...ys);
      const sc = Math.min(
          (W - 2 * m) / (maxx - minx),
          (H - 2 * m) / (maxy - miny),
        ),
        ox = (W - (maxx - minx) * sc) / 2,
        oy = (H - (maxy - miny) * sc) / 2;
      return (p) => [ox + (p[0] - minx) * sc, H - (oy + (p[1] - miny) * sc)];
    }
    const extend = (U, V, f) => [
      [U[0] - (V[0] - U[0]) * f, U[1] - (V[1] - U[1]) * f],
      [V[0] + (V[0] - U[0]) * f, V[1] + (V[1] - U[1]) * f],
    ];
    const cr = (o, a, b) =>
      (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const cross = (a, b, c, d) =>
      cr(a, b, c) * cr(a, b, d) < 0 && cr(c, d, a) * cr(c, d, b) < 0;
    /* Geometrie des Vierecks aus den Anzeigewinkeln (konvex, ohne überzählige Schnittpunkte der verlängerten Seiten) */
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
    /* disp: Ausgabe von deviate, L: Beschriftungen, o:{fs,rad,gap,len,proof,sand} */
    let s = "";
    if (mode === "cross") {
      const cx = 320,
        cy = 230,
        a = disp.a,
        P = [cx + 210 * Math.cos(a * R), cy - 210 * Math.sin(a * R)],
        Q = [cx - 210 * Math.cos(a * R), cy + 210 * Math.sin(a * R)];
      s += ln([40, cy], [600, cy]) + ln(P, Q);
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
        ex = 75 * Math.cos(a * R),
        ey = 75 * Math.sin(a * R),
        hl = Math.min(305, Math.max((o.len || 580) / 2, Math.abs(dx) + 30));
      s +=
        ln([320 - hl, y1], [320 + hl, y1]) +
        ln([320 - hl, y2], [320 + hl, y2]) +
        ln([Q[0] - ex, Q[1] + ey], [P[0] + ex, P[1] - ey]);
      s +=
        vt("g", 320 + hl - 8, y1 - 14) +
        vt("h", 320 + hl - 8, y2 - 14) +
        vt("k", P[0] + ex + 12, P[1] - ey - 6);
      const st = [0, a, 180, 180 + a],
        sw = [a, 180 - a, a, 180 - a];
      ["alpha", "beta", "gamma", "delta"].forEach((k, i) => {
        s += mark(P, st[i], sw[i], Math.max(1, rad - 4), k, L, fs);
      });
      ["alphaStrich", "betaStrich", "gammaStrich", "deltaStrich"].forEach(
        (k, i) => {
          s += mark(Q, st[i], sw[i], Math.max(1, rad - 4), k, L, fs);
        },
      );
    } else if (mode === "triangle") {
      const [al, be, ga] = disp.t,
        bl = Math.sin(be * R) / Math.sin(ga * R),
        A = [0, 0],
        B = [1, 0],
        C = [bl * Math.cos(al * R), bl * Math.sin(al * R)],
        Pm = [A, B, C];
      const segs = [
          [A, B],
          [B, C],
          [C, A],
        ].map(([U, V]) => extend(U, V, 0.35)),
        T = fitter(segs, 85);
      segs.forEach((g) => {
        s += ln(T(g[0]), T(g[1]));
      });
      for (let i = 0; i < 3; i++) {
        const V = Pm[i],
          N = Pm[(i + 1) % 3],
          a1 = Math.atan2(N[1] - V[1], N[0] - V[0]) / R,
          I = disp.t[i],
          VS = T(V),
          n = i + 1;
        s += vt("ABC"[i], VS[0] + 12, VS[1] + (i === 2 ? -14 : 15));
        if (o.proof && i === 2) continue;
        const st = [a1, a1 + I, a1 + 180, a1 + 180 + I],
          sw = [I, 180 - I, I, 180 - I];
        ["alpha", "beta", "gamma", "delta"].forEach((l, j) => {
          s += mark(VS, st[j], sw[j], rad, l + n, L, fs);
        });
      }
      if (o.proof) {
        /* Parallele zu AB durch die Spitze C: sechs Winkel an C (neue Aufteilung) */
        const CS = T(C);
        // Die Parallele trennt die Außenwinkel. Ihre Gesamtbögen liegen außen.
        s += mark(CS, 360 - be, 180 - ga, rad + 2 * fs, "beta3", L, fs);
        s += mark(CS, 180 - be, 180 - ga, rad + 2 * fs, "delta3", L, fs);
        s += ln([30, CS[1]], [610, CS[1]]);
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
      const t = disp.t,
        { P, hd } = quadGeom(t, disp.bl);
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
        s += ln(T(g[0]), T(g[1]));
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
        b = disp.rot || 0,
        dirs = [b, b + t1, b + t1 + t2];
      dirs.forEach((d) => {
        const P = [cx + 210 * Math.cos(d * R), cy - 210 * Math.sin(d * R)],
          Q = [cx - 210 * Math.cos(d * R), cy + 210 * Math.sin(d * R)];
        s += ln(P, Q);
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
    return s;
  }
  const typen = {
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
    const scale = Math.min(breite / W, hoehe / H),
      ox = (breite - scale * W) / 2,
      oy = (hoehe - scale * H) / 2;
    const opt = {
      ctx,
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
    const disp = deviate(mode, m, svg.zufallsgenerator(v.seed), v.aktiv, opt);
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

  function range(standard, min, max) {
    return {
      standard,
      pruefe(x, fehler) {
        if (!Number.isFinite(x) || x < min || x > max)
          throw fehler(
            "Parallelenmaß außerhalb des Bereichs " + min + " bis " + max + ".",
          );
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
        cross: ["alpha"],
        parallel: ["alpha"],
        concurrent: main.slice(0, 3),
        triangle: ["alpha1", "alpha2", "alpha3"],
        quad: ["alpha1", "alpha2", "alpha3", "alpha4"],
        rays: ["za", "za2", "zb", "zb2", "ab", "ab2"],
      })[modes[typ]],
    zusatzoptionen: {
      parallelenabstand: range(130, 80, 260),
      parallelenlaenge: range(580, 240, 600),
    },
  });
  Base.registriereRenderer(
    root,
    typeof module !== "undefined" ? module : null,
    "MTGLineRenderer",
    renderer,
  );
})(globalThis);
