globalThis.MTGFunctionRenderer = (() => {
  function zeichneCanvas(ctx, md, L, options = {}) {
    const {
      W = 480,
      H = 360,
      ox = W / 2,
      oy = H / 2,
      sc = 40,
      unit = "rad",
      tri = false,
      zero = false,
      par = false,
      anim = {},
      tr = {},
      tool = "",
      ptFn = () => null,
      ptx = 0,
      pts = [],
      task = {},
      reveal = false,
      details = true,
      canvasFont = "Arial",
      mimg = () => null,
      COL = MTGFunctionSolver.COL,
      NM = MTGFunctionSolver.NM,
      g = (name) =>
        ({
          "--ax": "#202735",
          "--card": "#fff",
          "--grid": "#cdd4de",
          "--mu": "#374151",
          "--l1": "#2980b9",
          "--l2": "#2980b9",
        })[name],
    } = options;
    const {
      fd,
      d2,
      fmt,
      tex,
      linearRoot,
      lineIntersection,
      quadraticTermIsRounded,
      quadraticFacts,
      nonzero,
      emptyDomain,
      domainOf,
      fnOf,
      termOf,
      tf,
      ts,
      dd,
      co,
    } = MTGFunctionSolver.create(options);
    let circleHandle = null;
    const xlab = (v) => {
      if (md !== "s") return fd(v);
      if (unit === "deg") return fd(v) + "°";
      const n = Math.round(v / (Math.PI / 4));
      if (n % 4 === 0) {
        const k = n / 4;
        return k === 1 ? "π" : k === -1 ? "−π" : fmt(k) + "π";
      }
      if (n % 2 === 0) {
        const m = n / 2;
        return (m === 1 ? "" : m === -1 ? "−" : fmt(m)) + "π/2";
      }
      return (n === 1 ? "" : n === -1 ? "−" : fmt(n)) + "π/4";
    };
    const pl = (k) =>
        "P" + String(k + 1).replace(/\d/g, (d) => "₀₁₂₃₄₅₆₇₈₉"[d]),
      ux = (x) => d2(x) + (md === "s" && unit === "deg" ? "°" : "");
    function tx(t, x, y, c, al, f) {
      ctx.font = f || "13px " + canvasFont;
      ctx.textAlign = al || "center";
      ctx.lineJoin = "round";
      ctx.lineWidth = 4;
      ctx.strokeStyle = g("--card");
      ctx.strokeText(t, x, y);
      ctx.fillStyle = c;
      ctx.fillText(t, x, y);
    }
    function mlab(t, plain, x, y, col, al) {
      const e = mimg(t, col, 15);
      if (e) {
        ctx.drawImage(
          e.img,
          al === "right" ? x - e.w : al === "center" ? x - e.w / 2 : x,
          y - e.b,
        );
        return;
      }
      tx(plain, x, y, col, al, "700 14px " + canvasFont);
    }
    function cross(x, y, c) {
      ctx.lineCap = "round";
      for (const [w, sc_] of [
        [5.5, g("--card")],
        [2.6, c],
      ]) {
        ctx.lineWidth = w;
        ctx.strokeStyle = sc_;
        ctx.beginPath();
        ctx.moveTo(x - 6, y - 6);
        ctx.lineTo(x + 6, y + 6);
        ctx.moveTo(x - 6, y + 6);
        ctx.lineTo(x + 6, y - 6);
        ctx.stroke();
      }
      ctx.lineCap = "butt";
    }
    function head(x, y, dx, dy, c) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - dx * 11 - dy * 5, y - dy * 11 - dx * 5);
      ctx.lineTo(x - dx * 11 + dy * 5, y - dy * 11 + dx * 5);
      ctx.fill();
    }
    ctx.fillStyle = g("--card");
    ctx.fillRect(0, 0, W, H);
    const deg = unit === "deg",
      sx = md === "s" && deg ? (sc * Math.PI) / 180 : sc,
      X = (x) => ox + x * sx,
      Y = (y) => oy - y * sc,
      x0 = -ox / sx,
      x1 = (W - ox) / sx,
      y0 = (oy - H) / sc,
      y1 = oy / sc;
    let step = 1e4;
    for (let e = -3; e <= 4; e++)
      for (const k of [1, 2, 5]) {
        const c = k * Math.pow(10, e);
        if (c * sc >= 42 && c < step) step = c;
      }
    if (options.step) step = options.step;
    let stx = step;
    if (md === "s") {
      stx = 1e9;
      for (const c of deg
        ? [15, 30, 45, 90, 180, 360, 720, 1440, 2880]
        : [
            Math.PI / 4,
            Math.PI / 2,
            Math.PI,
            2 * Math.PI,
            4 * Math.PI,
            8 * Math.PI,
            16 * Math.PI,
          ]) {
        if (c * sx >= 42) {
          stx = c;
          break;
        }
      }
    }
    const gx = md === "s" && options.angularGrid ? stx / 2 : options.gridStep || stx,
      gy = options.gridStep || step;
    const ax = ox,
      ay = oy,
      tc = g("--ax"),
      mu = g("--mu"),
      up = ay > H - 34;
    ctx.lineWidth = 1;
    ctx.strokeStyle = g("--grid");
    ctx.beginPath();
    for (let i = Math.ceil(x0 / gx); i <= Math.floor(x1 / gx); i++) {
      const v = X(i * gx);
      ctx.moveTo(v, 0);
      ctx.lineTo(v, H);
    }
    for (let i = Math.ceil(y0 / gy); i <= Math.floor(y1 / gy); i++) {
      const v = Y(i * gy);
      ctx.moveTo(0, v);
      ctx.lineTo(W, v);
    }
    ctx.stroke();
    if (md === "z") {
      ctx.fillStyle = g("--card");
      ctx.fillRect(0, 0, Math.max(0, ax), H);
      ctx.fillRect(0, Math.max(0, ay), W, H);
    }
    ctx.strokeStyle = ctx.fillStyle = tc;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(md === "z" ? ax : 0, ay);
    ctx.lineTo(W - 8, ay);
    ctx.moveTo(ax, md === "z" ? ay : H);
    ctx.lineTo(ax, 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(W - 2, ay);
    ctx.lineTo(W - 15, ay - 5.5);
    ctx.lineTo(W - 15, ay + 5.5);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(ax, 2);
    ctx.lineTo(ax - 5.5, 15);
    ctx.lineTo(ax + 5.5, 15);
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = Math.ceil(x0 / stx); i <= Math.floor(x1 / stx); i++) {
      if (!i || (md === "z" && i < 0)) continue;
      const v = X(i * stx);
      if (v > W - 28) continue;
      ctx.moveTo(v, ay - 4);
      ctx.lineTo(v, ay + 4);
    }
    for (let i = Math.ceil(y0 / step); i <= Math.floor(y1 / step); i++) {
      if (!i || (md === "z" && i < 0)) continue;
      const v = Y(i * step);
      if (v < 22) continue;
      ctx.moveTo(ax - 4, v);
      ctx.lineTo(ax + 4, v);
    }
    ctx.stroke();
    for (let i = Math.ceil(x0 / stx); i <= Math.floor(x1 / stx); i++) {
      if (!i || (md === "z" && i < 0)) continue;
      const v = X(i * stx);
      if (v > W - 28) continue;
      tx(
        xlab(i * stx),
        v,
        Math.min(H - 8, Math.max(16, up ? ay - 9 : ay + 18)),
        mu,
      );
    }
    for (let i = Math.ceil(y0 / step); i <= Math.floor(y1 / step); i++) {
      if (!i || (md === "z" && i < 0)) continue;
      const v = Y(i * step);
      if (v < 22) continue;
      tx(
        fd(i * step),
        Math.min(W - 6, Math.max(6, ax - 8)),
        v + 4,
        mu,
        ax < 40 ? "left" : "right",
      );
    }
    if (ax >= 0 && ax <= W && ay >= 0 && ay <= H)
      tx("0", ax - 8, up ? ay - 9 : ay + 18, mu, "right");
    const it = "italic 700 16px " + canvasFont;
    tx("x", W - 10, ay < 30 ? ay + 24 : ay - 12, tc, "center", it);
    tx("y", ax + 14, 20, tc, "center", it);
    const act = L.map((f, i) => i).filter(
        (i) => L[i].on !== false && L[i].on !== 0,
      ),
      fns = L.map((f) => fnOf(md, f));
    const animate = details && md === "s" && anim.on,
      transform = details && md === "q" && tr.on;
    act.forEach((i) => {
      ctx.strokeStyle = COL[i];
      ctx.lineWidth = 2.8;
      ctx.globalAlpha = (animate || transform) && i === act[0] ? 0.25 : 1;
      ctx.beginPath();
      const fn = fns[i];
      if (md === "l") {
        ctx.moveTo(0, Y(fn(x0)));
        ctx.lineTo(W, Y(fn(x1)));
        ctx.stroke();
        ctx.globalAlpha = 1;
        return;
      }
      let pen = false,
        pv = 1;
      const hasGap = domainOf(md, L[i]) === nonzero;
      for (let px = 0; px <= W; px += 2) {
        const y = Y(fn((px - ox) / sx)),
          bad = !isFinite(y) || Math.abs(y) > 1e5,
          sxp = px - ox;
        if (bad || (hasGap && sxp * pv < 0)) pen = false;
        pv = sxp;
        if (bad) continue;
        pen ? ctx.lineTo(px, y) : ctx.moveTo(px, y);
        pen = true;
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
      if (hasGap && L[i].a === 0) {
        ctx.fillStyle = g("--card");
        ctx.beginPath();
        ctx.arc(X(0), Y(0), 4, 0, 2 * Math.PI);
        ctx.fill();
        ctx.stroke();
      }
    });
    if (transform && act.length) {
      const { a, vertex } = quadraticFacts(L[act[0]]);
      if (vertex) {
        const d = -vertex.x,
          e = vertex.y,
          t = tr.t,
          at = t < 1 ? 1 + (a - 1) * t : a,
          dt = t <= 1 ? 0 : t < 2 ? d * (t - 1) : d,
          et = t <= 2 ? 0 : t < 3 ? e * (t - 2) : e;
        ctx.setLineDash([7, 5]);
        ctx.lineWidth = 2;
        ctx.strokeStyle = mu;
        ctx.beginPath();
        for (let px = 0; px <= W; px += 2) {
          const x = (px - ox) / sx,
            y = Y(x * x);
          px ? ctx.lineTo(px, y) : ctx.moveTo(px, y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = COL[act[0]];
        ctx.beginPath();
        for (let px = 0; px <= W; px += 2) {
          const x = (px - ox) / sx,
            y = Y(at * (x + dt) * (x + dt) + et);
          px ? ctx.lineTo(px, y) : ctx.moveTo(px, y);
        }
        ctx.stroke();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = mu;
        ctx.setLineDash([3, 4]);
        ctx.beginPath();
        ctx.moveTo(X(0), Y(0));
        ctx.lineTo(X(-d), Y(0));
        ctx.lineTo(X(-d), Y(e));
        ctx.stroke();
        ctx.setLineDash([]);
        cross(X(-dt), Y(et), tc);
        tx(
          "S",
          X(-dt) + 12,
          Y(et) + 16,
          tc,
          "center",
          "700 14px " + canvasFont,
        );
      }
    }
    if (task.target && task.fn) {
      const domain = domainOf(md, task.target);
      ctx.setLineDash([9, 6]);
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = tc;
      ctx.beginPath();
      let pen = false,
        previousX = 0;
      for (let px = 0; px <= W; px += 2) {
        const x = (px - ox) / sx,
          y = Y(task.fn(x));
        if (domain === nonzero && x * previousX < 0) pen = false;
        previousX = x;
        if (
          !isFinite(y) ||
          Math.abs(y) > 1e5 ||
          (md === "z" && !domain.contains(x))
        ) {
          pen = false;
          continue;
        }
        pen ? ctx.lineTo(px, y) : ctx.moveTo(px, y);
        pen = true;
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (tool === "pt") {
      const pf = ptFn();
      if (pf) {
        const x = ptx,
          y = pf.fn(x);
        if (isFinite(y)) {
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.3;
          ctx.strokeStyle = COL[pf.i];
          ctx.beginPath();
          ctx.moveTo(X(x), Y(0));
          ctx.lineTo(X(x), Y(y));
          ctx.lineTo(X(0), Y(y));
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = COL[pf.i];
          ctx.strokeStyle = g("--card");
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(X(x), Y(y), 7, 0, 7);
          ctx.fill();
          ctx.stroke();
          tx(
            `P(${ux(x)} | ${d2(y)})`,
            Math.min(X(x) + 12, W - 110),
            Y(y) - 12,
            COL[pf.i],
            "left",
            "700 14px " + canvasFont,
          );
        }
      }
    }
    pts.forEach((q, k) => {
      cross(X(q.x), Y(q.y), tc);
      tx(
        pl(k) + `(${ux(q.x)} | ${d2(q.y)})`,
        X(q.x) + 10,
        Y(q.y) - 10,
        tc,
        "left",
        "700 13px " + canvasFont,
      );
    });
    if (details && tri && md === "l")
      act.forEach((i) => {
        const { a: m, b: n } = L[i],
          a = i,
          b = a + 1,
          ya = m * a + n,
          yb = m * b + n;
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = g("--l1");
        ctx.beginPath();
        ctx.moveTo(X(a), Y(ya));
        ctx.lineTo(X(b) - 6, Y(ya));
        ctx.stroke();
        head(X(b), Y(ya), 1, 0, g("--l1"));
        ctx.strokeStyle = g("--l2");
        ctx.beginPath();
        ctx.moveTo(X(b), Y(ya));
        ctx.lineTo(X(b), Y(yb) + (m > 0 ? 6 : m < 0 ? -6 : 0));
        ctx.stroke();
        if (options.markSlope) {
          for (const [x, y, color] of [
            [a, ya, "#2980b9"],
            [b, yb, "#229954"],
            [0, 0, "#111"],
          ]) {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(X(x), Y(y), 3.5, 0, 2 * Math.PI);
            ctx.fill();
          }
        }
        if (m !== 0) head(X(b), Y(yb), 0, m > 0 ? -1 : 1, g("--l2"));
        tx(
          "1",
          X(a + 0.5),
          Y(ya) + (m >= 0 ? 18 : -8),
          g("--l1"),
          "center",
          "700 14px " + canvasFont,
        );
        mlab(
          tex(fmt(m)),
          fmt(m),
          X(b) + 10,
          (Y(ya) + Y(yb)) / 2 + 5,
          g("--l2"),
          "left",
        );
      });
    if (details && par)
      act.forEach((i) => {
        const f = L[i];
        if (domainOf(md, f) === emptyDomain) return;
        const c1 = g("--l1"),
          c2 = g("--l2"),
          c3 = tc,
          F = COL[i];
        const AR = (x1, y1, x2, y2, c) => {
          const a1 = X(x1),
            b1 = Y(y1),
            a2 = X(x2),
            b2 = Y(y2),
            d = Math.hypot(a2 - a1, b2 - b1);
          if (!(d > 3)) return;
          const dx = (a2 - a1) / d,
            dy = (b2 - b1) / d;
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = c;
          ctx.beginPath();
          ctx.moveTo(a1, b1);
          ctx.lineTo(a2 - dx * 7, b2 - dy * 7);
          ctx.stroke();
          head(a2, b2, dx, dy, c);
        };
        const HL = (t, pl, xa, xb, y, c, dy) =>
            mlab(t, pl, (X(xa) + X(xb)) / 2, Y(y) + dy, c, "center"),
          VL = (t, pl, x, y1, y2, c, lf_) =>
            mlab(
              t,
              pl,
              X(x) + (lf_ ? -10 : 10),
              (Y(y1) + Y(y2)) / 2 + 5,
              c,
              lf_ ? "right" : "left",
            );
        if (md === "l") {
          const n = f.b;
          AR(0, 0, 0, n, c2);
          VL(tex("n=" + fmt(n)), "n = " + fmt(n), 0, 0, n, c2);
        } else if (md === "p") {
          const a = f.a;
          AR(0, 0, 1, 0, c1);
          HL("1", "1", 0, 1, 0, c1, a >= 0 ? 20 : -8);
          AR(1, 0, 1, a, c2);
          VL(tex("a=f(1)=" + fmt(a)), "a = f(1) = " + fmt(a), 1, 0, a, c2);
        } else if (md === "e") {
          const c = f.a,
            b = f.b;
          if (b > 0 && c !== 0) {
            AR(0, 0, 0, c, c2);
            VL(tex("c=" + fmt(c)), "c = " + fmt(c), 0, 0, c, c2);
            for (let k = 0; k < 10; k++) {
              const ya = c * Math.pow(b, k),
                yb = ya * b;
              if (Math.abs(Y(ya)) > 3000 && Math.abs(Y(yb)) > 3000) continue;
              AR(k, ya, k + 1, ya, c1);
              AR(k + 1, ya, k + 1, yb, c3);
              if (Math.abs(X(1) - X(0)) > 26)
                HL("+1", "+1", k, k + 1, ya, c1, yb > ya ? -8 : 20);
              if (Math.abs(Y(ya) - Y(yb)) > 16)
                VL(`\\cdot ${tf(b)}`, "·" + fmt(b), k + 1, ya, yb, c3);
            }
          }
        } else if (md === "s") {
          const a = f.a,
            b = f.b;
          if (a && b) {
            const dg = unit === "deg",
              ab = Math.abs(a),
              Tt = (dg ? 360 : 2 * Math.PI) / Math.abs(b),
              xm = (dg ? 90 : Math.PI / 2) / b,
              ya = -ab * 1.35;
            ctx.setLineDash([6, 5]);
            ctx.lineWidth = 1.3;
            ctx.strokeStyle = c2;
            ctx.beginPath();
            for (const yy of [ab, -ab]) {
              ctx.moveTo(0, Y(yy));
              ctx.lineTo(W, Y(yy));
            }
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.lineWidth = 6;
            ctx.strokeStyle = c1;
            ctx.globalAlpha = 0.5;
            ctx.beginPath();
            const p0 = Math.max(X(0), -50),
              p1 = Math.min(X(Tt), W + 50);
            for (let px = p0; px <= p1; px += 2) {
              const y = Y(fns[i]((px - ox) / sx));
              px === p0 ? ctx.moveTo(px, y) : ctx.lineTo(px, y);
            }
            ctx.stroke();
            ctx.globalAlpha = 1;
            AR(xm, 0, xm, a, c2);
            VL(tex("a=" + fmt(a)), "a = " + fmt(a), xm, 0, a, c2);
            {
              const P2 = dg ? 360 : 2 * Math.PI,
                same = Math.abs(X(P2) - X(Tt)) <= 3;
              ctx.setLineDash([6, 5]);
              ctx.lineWidth = 1.8;
              ctx.strokeStyle = c1;
              ctx.beginPath();
              ctx.moveTo(X(Tt), 0);
              ctx.lineTo(X(Tt), H);
              ctx.stroke();
              if (!same) {
                ctx.strokeStyle = c2;
                ctx.beginPath();
                ctx.moveTo(X(P2), 0);
                ctx.lineTo(X(P2), H);
                ctx.stroke();
              }
              ctx.setLineDash([]);
              tx(
                same ? (dg ? "T = 360°" : "T = 2π") : "T",
                X(Tt),
                16,
                c1,
                "center",
                "700 13px " + canvasFont,
              );
              if (!same)
                tx(
                  dg ? "360°" : "2π",
                  X(P2),
                  16,
                  c2,
                  "center",
                  "700 13px " + canvasFont,
                );
            }
            AR(0, ya, Tt, ya, c1);
            const mx = (X(0) + X(Tt)) / 2;
            mlab(
              dg
                ? `T=\\frac{360^\\circ}{|b|}=${tf(Tt)}^\\circ`
                : `T=\\frac{2\\pi}{|b|}\\approx ${dd(Tt)}`,
              dg ? "T = 360°/|b| = " + fd(Tt) + "°" : "T = 2π/|b| ≈ " + fd(Tt),
              mx,
              Y(ya) + 24,
              c1,
              "center",
            );
            tx(
              `b = ${fd(b)}: ${fd(Math.abs(b))} Schwingung(en) auf ${dg ? "360°" : "2π"}`,
              mx,
              Y(ya) + 44,
              c1,
              "center",
              "700 13px " + canvasFont,
            );
          }
        } else if (md === "z") {
          const k = f.a;
          if (f.type === "d") {
            for (let j = 0; j < 4; j++) {
              AR(j, j * k, j + 1, j * k, c1);
              AR(j + 1, j * k, j + 1, (j + 1) * k, c2);
            }
            HL("1", "1", 0, 1, 0, c1, -8);
            VL(`+${tf(k)}`, "+" + fmt(k), 1, 0, k, c2);
            mlab(
              `\\frac{y}{x}=${tf(k)}`,
              "y/x = " + fmt(k),
              X(4) + 8,
              Y(4 * k) + 5,
              F,
              "left",
            );
          } else {
            [1, 2, 3, 4].forEach((xi, j) => {
              const yi = k / xi;
              ctx.globalAlpha = 0.08;
              ctx.fillStyle = F;
              ctx.fillRect(X(0), Y(yi), X(xi) - X(0), Y(0) - Y(yi));
              ctx.globalAlpha = 1;
              ctx.setLineDash([6, 4]);
              ctx.lineWidth = 2;
              ctx.strokeStyle = j % 2 ? c2 : c1;
              ctx.strokeRect(X(0), Y(yi), X(xi) - X(0), Y(0) - Y(yi));
              ctx.setLineDash([]);
              ctx.fillStyle = F;
              ctx.beginPath();
              ctx.arc(X(xi), Y(yi), 5, 0, 7);
              ctx.fill();
              mlab(
                `${xi}\\cdot ${tf(yi)}=${tf(k)}`,
                xi + "·" + fmt(yi) + " = " + fmt(k),
                X(xi) + 8,
                Y(yi) - 6,
                F,
                "left",
              );
            });
          }
        } else if (md === "q") {
          const { a: A_, c: Q_, vertex } = quadraticFacts(f);
          if (vertex) {
            const { x: xs, y: ys } = vertex,
              fm = f.form,
              vw = fm === "v" || fm === "w";
            ctx.setLineDash([6, 5]);
            ctx.lineWidth = 1.3;
            ctx.strokeStyle = mu;
            ctx.beginPath();
            ctx.moveTo(X(xs), 0);
            ctx.lineTo(X(xs), H);
            ctx.stroke();
            ctx.setLineDash([]);
            AR(0, 0, xs, 0, c1);
            HL(
              `${vw ? "-d" : fm === "n" ? "-\\frac{p}{2}" : "-\\frac{b}{2a}"}=${tf(xs)}`,
              `${vw ? "−d" : fm === "n" ? "−p/2" : "−b/(2a)"} = ${fmt(xs)}`,
              0,
              xs,
              0,
              c1,
              -8,
            );
            if (vw) {
              AR(xs, 0, xs, ys, c2);
              VL(`e=${tf(ys)}`, `e = ${fmt(ys)}`, xs, 0, ys, c2);
            }
            ctx.fillStyle = tc;
            ctx.beginPath();
            ctx.arc(X(xs), Y(ys), 5, 0, 7);
            ctx.fill();
            if (fm === "w" || fm === "g") {
              AR(xs, ys, xs + 1, ys, c1);
              HL("1", "1", xs, xs + 1, ys, c1, A_ > 0 ? 20 : -8);
              AR(xs + 1, ys, xs + 1, ys + A_, c3);
              VL(
                tex("a=" + fmt(A_)),
                "a = " + fmt(A_),
                xs + 1,
                ys,
                ys + A_,
                c3,
              );
            }
            if (fm === "n" || fm === "g") {
              AR(0, 0, 0, Q_, F);
              VL(
                tex((fm === "n" ? "q=" : "c=") + fmt(Q_)),
                (fm === "n" ? "q = " : "c = ") + fmt(Q_),
                0,
                0,
                Q_,
                F,
                true,
              );
            }
          }
        }
      });
    if (details && zero) {
      const sf = "700 14px " + canvasFont;
      act.forEach((i) => {
        const f = L[i];
        if (md === "l") {
          const x = linearRoot(f.a, f.b);
          if (x !== null) cross(X(x), Y(0), COL[i]);
        } else if (md === "p") {
          if (domainOf(md, f).contains(0) && f.a !== 0)
            cross(X(0), Y(0), COL[i]);
        } else if (md === "e") {
          if (domainOf(md, f).contains(0)) cross(X(0), Y(fns[i](0)), tc);
        } else if (md === "s") {
          if (f.a !== 0 && f.b !== 0) {
            const stp = (deg ? 180 : Math.PI) / f.b,
              ka = Math.ceil(Math.min(x0 / stp, x1 / stp)),
              kb = Math.floor(Math.max(x0 / stp, x1 / stp));
            if (kb - ka < 300)
              for (let k = ka; k <= kb; k++) cross(X(k * stp), Y(0), COL[i]);
          }
        } else if (md === "q") {
          const { roots, vertex } = quadraticFacts(f);
          for (const x of roots) cross(X(x), Y(0), COL[i]);
          if (vertex) {
            const { x, y } = vertex;
            cross(X(x), Y(y), tc);
            tx("S", X(x) + 12, Y(y) + 16, COL[i], "center", sf);
          }
        }
      });
      if (md === "l" && act.length === 2) {
        const point = lineIntersection(L[act[0]], L[act[1]]);
        if (point) {
          const { x, y } = point;
          cross(X(x), Y(y), tc);
          tx("S", X(x) + 12, Y(y) - 10, tc, "center", sf);
        }
      }
    }
    if (animate && act.length) {
      const i0 = act[0],
        { a, b } = L[i0];
      const xw = deg ? (anim.t * 180) / Math.PI : anim.t;
      const phi = b * anim.t,
        sine = Math.sin(phi),
        sn = a * sine,
        Gx = X(xw),
        Gy = Y(sn);
      const R = Math.min(sc, W / 5, H / 4),
        Cx = Math.max(R + 14, 68),
        Cy = Math.max(R + 12, Math.min(H - R - 72, oy));
      const Px = Cx + R * Math.cos(phi),
        Py = Cy - R * sine;
      if (b !== 0) circleHandle = { Cx, Cy, Px, Py, b };
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = COL[i0];
      ctx.beginPath();
      for (let px = Math.max(0, ox); px <= Math.min(W, Gx); px += 2)
        ctx.lineTo(px, Y(fns[i0]((px - ox) / sx)));
      ctx.lineTo(Gx, Gy);
      ctx.stroke();
      ctx.fillStyle = g("--card");
      ctx.fillRect(2, Cy - R - 10, 2 * Cx, 2 * R + 78);
      ctx.lineWidth = 1;
      ctx.strokeStyle = g("--grid");
      ctx.beginPath();
      ctx.moveTo(Cx - R - 8, Cy);
      ctx.lineTo(Cx + R + 8, Cy);
      ctx.moveTo(Cx, Cy - R - 8);
      ctx.lineTo(Cx, Cy + R + 8);
      ctx.stroke();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = mu;
      ctx.beginPath();
      ctx.arc(Cx, Cy, R, 0, 7);
      ctx.stroke();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = g("--l1");
      ctx.beginPath();
      ctx.moveTo(Cx, Cy);
      ctx.lineTo(Px, Py);
      ctx.stroke();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = g("--l2");
      ctx.beginPath();
      ctx.moveTo(Px, Cy);
      ctx.lineTo(Px, Py);
      ctx.stroke();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = COL[i0];
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(Px, Py);
      ctx.lineTo(Gx, Py);
      ctx.lineTo(Gx, Gy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = tc;
      ctx.beginPath();
      ctx.arc(Cx, Cy, 20, 0, -phi, phi > 0);
      ctx.stroke();
      ctx.fillStyle = COL[i0];
      for (const [qx, qy] of [
        [Px, Py],
        [Gx, Gy],
      ]) {
        ctx.beginPath();
        ctx.arc(qx, qy, 5, 0, 7);
        ctx.fill();
      }
      tx(
        `x = ${deg ? fd(xw) + "°" : fd(xw)}`,
        Cx,
        Cy + R + 22,
        tc,
        "center",
        "700 14px " + canvasFont,
      );
      tx(
        `${NM[i0]}(x) = ${fd(sn)}`,
        Cx,
        Cy + R + 40,
        COL[i0],
        "center",
        "700 14px " + canvasFont,
      );
      tx("sin(bx) = " + d2(sine), Cx, Cy + R + 58, tc);
    }
    if (options.labels === false) return circleHandle;
    // Bezeichnungen wandern mit dem Graphen am Rand
    const lf = "700 15px " + canvasFont,
      items = [];
    act.forEach((i) => {
      const f = L[i],
        fn = fns[i],
        showTerm = f.show || reveal,
        rounded = showTerm && md === "q" && quadraticTermIsRounded(f),
        plain = showTerm
          ? `${NM[i]}(x) ${rounded ? "≈" : "="} ${termOf(md, f)}`
          : NM[i],
        e = showTerm
          ? mimg(
              `${NM[i]}(x)${rounded ? "\\approx " : "="}${ts(md, f)}`,
              COL[i],
              15,
            )
          : null;
      ctx.font = lf;
      const w = e ? e.w : ctx.measureText(plain).width;
      let px = null,
        yc = 0;
      for (let q = W - 22; q >= 8; q -= 2) {
        const y = Y(fn((q - ox) / sx));
        if (isFinite(y) && y > 24 && y < H - 16) {
          px = q;
          yc = y;
          break;
        }
      }
      if (px === null) return;
      const yl = Y(fn((px - w - ox) / sx)),
        below = isFinite(yl) && yl < yc - 3;
      items.push({
        i,
        t: plain,
        e,
        w,
        x: Math.min(px + 6, W - 24 - w),
        y: Math.min(Math.max(below ? yc + 17 : yc - 8, 16), H - 6),
        d: below ? 1 : -1,
      });
    });
    const bx = [];
    items.forEach((o) => {
      for (let k = 0; k < 6; k++) {
        if (
          !bx.some(
            (b) =>
              o.x < b[2] &&
              o.x + o.w > b[0] &&
              o.y - 14 < b[3] &&
              o.y + 4 > b[1],
          )
        )
          break;
        o.y += o.d * 18;
      }
      o.y = Math.min(Math.max(o.y, 16), H - 6);
      bx.push([o.x, o.y - 14, o.x + o.w, o.y + 4]);
      if (o.e) {
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = g("--card");
        ctx.fillRect(o.x - 2, o.y - o.e.b, o.w + 4, o.e.h);
        ctx.globalAlpha = 1;
        ctx.drawImage(o.e.img, o.x, o.y - o.e.b);
      } else tx(o.t, o.x, o.y, COL[o.i], "left", lf);
    });

    return circleHandle;
  }
  // Adapter für die Zeichenoperationen der gemeinsamen Graphendarstellung.
  function zeichneAlsSvg(result, options = {}) {
    const results = Array.isArray(result) ? result : [result];
    const { md, unit, dec } = results[0];
    if (results.some((r) => r.md !== md || r.unit !== unit))
      throw new Error("Funktionsart und Winkelmaß müssen übereinstimmen.");
    const L = results.map((r) => r.f);
    const {
      W = 480,
      H = 360,
      sc = 40,
      ox = W / 2,
      oy = H / 2,
      step = 1,
      gridStep = 1,
    } = options;
    if (
      ![W, H, sc, step, gridStep].every((v) => Number.isFinite(v) && v > 0) ||
      !Number.isFinite(ox) ||
      !Number.isFinite(oy) ||
      Math.max(W, H) > 10000 ||
      Math.max(Math.abs(ox), Math.abs(oy)) > 1e8 ||
      sc * Math.min(step, gridStep) < 0.5
    )
      throw new RangeError("Ungültiger Bildausschnitt");
    const esc = (s) =>
      String(s)
        .replaceAll("&", "&amp;")
        .replaceAll('"', "&quot;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;");
    const n = (x) => Math.round(x * 1000) / 1000;
    let svg = "",
      path = "",
      dash = "",
      outline = "";
    function paint(fill) {
      if (!path) return;
      const attr = fill
        ? 'fill="' + esc(ctx.fillStyle) + '"'
        : `fill="none" stroke="${esc(ctx.strokeStyle)}" stroke-width="${ctx.lineWidth}" stroke-linecap="${ctx.lineCap}" ${dash}`;
      svg += `<path d="${path}" ${attr} opacity="${ctx.globalAlpha}"/>`;
    }
    const ctx = {
      globalAlpha: 1,
      lineCap: "butt",
      lineWidth: 1,
      beginPath() {
        path = "";
      },
      moveTo(x, y) {
        path += "M" + n(x) + " " + n(y);
      },
      lineTo(x, y) {
        path += "L" + n(x) + " " + n(y);
      },
      arc(x, y, r, start, end, ccw) {
        const span = end - start;
        const count = Math.ceil(
          Math.min(2 * Math.PI, Math.abs(span)) * Math.max(4, Math.sqrt(r)),
        );
        for (let i = 0; i <= count; i++) {
          const t =
            start +
            ((ccw ? -1 : 1) * Math.min(2 * Math.PI, Math.abs(span)) * i) /
              (count || 1);
          this[path ? "lineTo" : "moveTo"](
            x + r * Math.cos(t),
            y + r * Math.sin(t),
          );
        }
      },
      setLineDash(a) {
        dash = a.length ? 'stroke-dasharray="' + a.join(" ") + '"' : "";
      },
      stroke() {
        paint(false);
      },
      fill() {
        paint(true);
      },
      fillRect(x, y, w, h) {
        svg += `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${esc(this.fillStyle)}" opacity="${this.globalAlpha}"/>`;
      },
      strokeRect(x, y, w, h) {
        const saved = path;
        path = `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`;
        paint(false);
        path = saved;
      },
      drawImage(label, x, y) {
        svg += `<foreignObject x="${n(x)}" y="${n(y)}" width="${label.w}" height="${label.h}"><div xmlns="http://www.w3.org/1999/xhtml" style="color:${esc(label.color)};font-size:15px;white-space:nowrap">\\(${esc(label.tex)}\\)</div></foreignObject>`;
      },
      measureText(t) {
        return { width: String(t).length * 8 };
      },
      strokeText() {
        outline = `stroke="${esc(this.strokeStyle)}" stroke-width="${this.lineWidth}" paint-order="stroke" stroke-linejoin="round"`;
      },
      fillText(t, x, y) {
        const anchor = { center: "middle", right: "end", left: "start" }[
          this.textAlign
        ];
        svg += `<text x="${n(x)}" y="${n(y)}" text-anchor="${anchor}" font-family="Arial,sans-serif" font-size="${parseInt(this.font.match(/\d+px/)[0])}" font-weight="${this.font.includes("700") ? 700 : 400}" fill="${esc(this.fillStyle)}" ${outline}>${esc(t)}</text>`;
        outline = "";
      },
    };
    const mimg = (tex, color) => {
      if (!options.texLabels) return null;
      const w = Math.min(
        W,
        Math.max(32, tex.replace(/\\[a-z]+/gi, "x").length * 9 + 12),
      );
      const h = tex.includes("\\frac") ? 42 : 28;
      return { w, h, b: h * 0.7, img: { tex, color, w, h } };
    };
    zeichneCanvas(ctx, md, L, { ...options, unit, dec, mimg });
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Funktionsgraph" style="max-width:100%;height:auto;overflow:hidden">${svg}</svg>`;
  }
  function zeichne(ziel, result, options) {
    ziel.innerHTML = zeichneAlsSvg(result, options);
    return ziel.firstElementChild;
  }
  function zeichneAlsTexSvg(result, options) {
    return zeichneAlsSvg(result, { ...options, texLabels: true });
  }
  function arbeitsblatt(result, {ablesen = false} = {}) {
    const {md, xs, werte} = result;
    const sinus = md === "s";
    const linear = md === "l";
    const unitX = sinus ? Math.PI/2 : 1;
    const extentX = sinus ? [0,2*Math.PI] : [xs[0],xs.at(-1)];
    const ys = sinus ? [-Math.abs(result.f.a),Math.abs(result.f.a)] : werte;
    const left = Math.min(0,...extentX)-unitX;
    const right = Math.max(0,...extentX)+unitX;
    const top = Math.ceil(2*Math.max(0,...ys))/2+1;
    const bottom = Math.floor(2*Math.min(0,...ys))/2-1;
    const sc = linear || md==="q" ? 32 : 30;
    const svg = zeichneAlsSvg(result,{
      W:Math.round(sc*(right-left)), H:sc*(top-bottom),
      ox:-left*sc, oy:top*sc, sc, step:1, gridStep:0.5,
      angularGrid:sinus, labels:false, details:!ablesen,
      tri:linear, markSlope:true, zero:linear,
    });
    return {svg, extentX, rows:2*(top-bottom), cols:Math.round(2*(right-left)/unitX)};
  }

  function aufgabenSvg(results, {details, zero, intersection, names} = {}) {
    const solver = MTGFunctionSolver;
    const {md,f} = results[0];
    const list = results.map(r=>r.f);
    const pair = list.length===2 && md==="l";
      const opts = {
        W: 420,
        H: 320,
        sc: 30,
        step: 1,
        gridStep: 0.5,
        zero: zero,
        tri: md === "l" && !pair,
      };
      if (md === "z") Object.assign(opts, { ox: 32, oy: 285 });
      // Achsenabschnitte und wichtige Punkte mit Platz für die Beschriftung.
      const points = results.map((r) => [0, solver.fnOf(md, r.f)(0)]);
      if (pair && intersection) {
        const hit = solver.lineIntersection(...list);
        if (hit) points.push([hit.x, hit.y]);
      }
      if (md === "q") {
        const { vertex, roots } = results[0];
        points.push([vertex.x, vertex.y], ...roots.map((x) => [x, 0]));
      }
      if (md === "s") points.push([0, f.a]);
      for (const [x, y] of points) {
        if (Number.isFinite(y))
          opts.sc = Math.min(opts.sc, 184 / Math.abs(x), 132 / Math.abs(y));
      }
      if (opts.sc < 26) {
        const target = 30 / opts.sc;
        const decade = 10 ** Math.floor(Math.log10(target));
        opts.step = decade * [1, 2, 5, 10].find((v) => v * decade >= target);
        opts.gridStep = opts.step / 2;
      }
    return zeichneAlsSvg(results, {...opts, details, reveal:false, NM:names});
  }
  return {
    arbeitsblatt, aufgabenSvg,
    figur: "funktionen",
    zeichne,
    zeichneCanvas,
    zeichneAlsSvg,
    zeichneAlsTexSvg,
  };
})();
