globalThis.MTGNetSolver = (() => {
  const { PI, cos, sin, hypot, acos } = Math;
  const add = (a, b) => a.map((x, i) => x + b[i]),
    sub = (a, b) => a.map((x, i) => x - b[i]),
    mul = (a, s) => a.map((x) => x * s);
  const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
  const unit = (a) => mul(a, 1 / hypot(...a));
  const cross = ([x, y, z], [u, v, w]) => [
    y * w - z * v,
    z * u - x * w,
    x * v - y * u,
  ];
  function rotate(p, a, u, t) {
    const v = sub(p, a);
    return add(
      a,
      add(
        add(mul(v, cos(t)), mul(cross(u, v), sin(t))),
        mul(u, dot(u, v) * (1 - cos(t))),
      ),
    );
  }

  // Faces share vertex objects. The first face stays fixed while each
  // child turns around its common edge in the parent's coordinate system.
  function shell(points, h, top = points) {
    const bottom = points.map(([x, y]) => [x, y, 0]);
    const lid = top?.map(([x, y]) => [x, y, h]),
      apex = [0, 0, h];
    const sides = bottom.map((p, i) => {
      const j = (i + 1) % points.length;
      return [p, bottom[j], ...(lid ? [lid[j], lid[i]] : [apex])];
    });
    return [bottom.reverse(), ...sides, ...(lid ? [lid] : [])];
  }
  function unfold(faces, tree, t) {
    const normal = ([a, b, c]) => unit(cross(sub(b, a), sub(c, a)));
    const transforms = [(p) => p];
    for (const [i, j] of tree) {
      const f = faces[i],
        g = faces[j];
      const k = f.findIndex(
        (p, n) => g.includes(p) && g.includes(f[(n + 1) % f.length]),
      );
      const a = f[k],
        u = unit(sub(f[(k + 1) % f.length], a));
      const angle =
        -t * acos(Math.max(-1, Math.min(1, dot(normal(f), normal(g)))));
      transforms[j] = (p) => transforms[i](rotate(p, a, u, angle));
    }
    return faces.map((f, i) => f.map(transforms[i]));
  }
  const rect = (a, b) =>
    [
      [-a, -b],
      [a, -b],
      [a, b],
      [-a, b],
    ].map((p) => mul(p, 0.5));
  const star = (n) => Array.from({ length: n }, (_, i) => [0, i + 1]);
  // Enumerate spanning trees of the cube. Identify equal layouts up to
  // translation, quarter turns and reflection.
  function cubeNets() {
    const faces = shell(rect(1, 1), 1),
      nets = new Map();
    function visit(edges, start) {
      if (edges.length < 5) {
        for (let k = start; k < 12; k++) visit([...edges, links[k]], k + 1);
        return;
      }
      const seen = new Set([0]),
        tree = [];
      for (const i of seen)
        for (const edge of edges) {
          if (!edge.includes(i)) continue;
          const j = edge.find((x) => x !== i);
          if (!seen.has(j)) {
            seen.add(j);
            tree.push([i, j]);
          }
        }
      if (seen.size !== 6) return;
      let cells = unfold(faces, tree, 1).map((f) =>
        mul(f.reduce(add), 0.25).slice(0, 2).map(Math.round),
      );
      const keys = [];
      for (let i = 0; i < 8; i++) {
        const min = [0, 1].map((k) => Math.min(...cells.map((p) => p[k])));
        keys.push(
          cells
            .map((p) => sub(p, min).join(","))
            .sort()
            .join("|"),
        );
        cells = cells.map(([x, y]) => (i === 3 ? [x, -y] : [-y, x]));
      }
      const key = keys.sort()[0];
      if (!nets.has(key)) nets.set(key, tree);
    }
    const links = [
      ...star(4),
      [1, 5],
      [2, 5],
      [3, 5],
      [4, 5],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 1],
    ];
    visit([], 0);
    return [...nets.values()];
  }

  let cubes;
  const types = {
    Würfel: { a: 4 },
    Quader: { a: 5, b: 3, c: 4 },
    Prisma: { h: 5 },
    Pyramide: { a: 5, b: 5, h: 4 },
    Pyramidenstumpf: { "a₁": 6, "b₁": 5, "a₂": 3, "b₂": 2, h: 4 },
    Zylinder: { r: 2, h: 5 },
    Kegel: { r: 3, h: 5 },
    Kegelstumpf: { R: 4, r: 2, h: 5 },
  };
  const bases = {
    Dreieck: [
      { a: 5, b: 4, α: 60 },
      (a, b, w) => [
        [0, 0],
        [a, 0],
        [b * cos(w), b * sin(w)],
      ],
    ],
    Quadrat: [{ a: 4 }, (a) => rect(a, a)],
    Rechteck: [{ a: 5, b: 3 }, rect],
    Raute: [{ a: 4, α: 65 }, (a, w) => parallel(a, a, w)],
    Parallelogramm: [{ a: 5, b: 3, α: 70 }, parallel],
    "Gleichschenkliges Trapez": [
      { a: 6, c: 3, hG: 3 },
      (a, c, h) => [
        [-a / 2, 0],
        [a / 2, 0],
        [c / 2, h],
        [-c / 2, h],
      ],
    ],
  };
  function parallel(a, b, w) {
    const x = b * cos(w),
      y = b * sin(w);
    return [
      [0, 0],
      [a, 0],
      [a + x, y],
      [x, y],
    ];
  }

  const names = Object.keys(types).filter((name) => !name.endsWith("stumpf"));
  const quizBases = [
    "Dreieck",
    "Raute",
    "Parallelogramm",
    "Gleichschenkliges Trapez",
  ];
  function varianten(name) {
    if (name === "Würfel" || name === "Quader")
      return (cubes ??= cubeNets()).map((_, i) => "Netz " + (i + 1));
    if (name === "Prisma") return ["Stern", "Streifen", "Versetzt"];
    if (name === "Pyramide") return ["Stern", "Fächer"];
    if (name === "Pyramidenstumpf") return ["Längsseite", "Querseite"];
    return ["Mittig", "Versetzt"];
  }
  function berechne(name, { base = "Dreieck", variant = 0, values = {} } = {}) {
    if (
      !Object.hasOwn(types, name) ||
      !Object.hasOwn(bases, base) ||
      !Number.isInteger(variant) ||
      !varianten(name)[variant]
    )
      throw RangeError("Ungültiges Netz");
    values = {
      ...types[name],
      ...(name === "Prisma" ? bases[base][0] : {}),
      ...values,
    };
    const { a, b, c, h, r, R } = values;
    let model;
    const [A, B, C, D] = ["a₁", "b₁", "a₂", "b₂"].map((k) => values[k]);
    if (r) {
      model = (t) =>
        roundBody(
          variant,
          t,
          R || r,
          name === "Kegel" ? 0 : name === "Kegelstumpf" ? r : R || r,
          h,
        );
    } else {
      let faces, tree;
      if (name === "Prisma") {
        const [defaults, make] = bases[base];
        const points = make(
          ...Object.keys(defaults).map((k) =>
            k === "α" ? (values[k] * PI) / 180 : values[k],
          ),
        );
        const n = points.length;
        faces = shell(points, h);
        tree = variant
          ? [
              ...Array.from({ length: n }, (_, i) => [i, i + 1]),
              [variant === 1 ? 1 : n, n + 1],
            ]
          : [...star(n), [1, n + 1]];
      } else if (name === "Pyramide") {
        faces = shell(rect(a, b), h, null);
        tree = variant
          ? [
              [0, 1],
              [1, 2],
              [2, 3],
              [3, 4],
            ]
          : star(4);
      } else if (A) {
        faces = shell(rect(A, B), h, rect(C, D));
        tree = [...star(4), [variant + 1, 5]];
      } else {
        faces = shell(rect(a, b || a), c || a);
        tree = cubes[variant];
      }
      model = (t) =>
        unfold(faces, tree, t).map((points, i) => ({
          points,
          color:
            i === 0 || (i === faces.length - 1 && name !== "Pyramide")
              ? 0
              : 1 + (i % 2),
        }));
    }

    return { name, base, variant, values, model };
  }
  const samples = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
  // Develop the mantle along a fixed generator. Its changing radius
  // compensates for the decreasing sweep angle, preserving arc length.
  function roundBody(variant, t, R, r, h) {
    const parts = [],
      s = hypot(h, R - r),
      start = Math.atan2(R - r, h);
    const tilt = start + t * (PI / 2 - start),
      k = cos(t * (PI / 2 - start)),
      // Am Ende liegt der Kreissektor exakt in der Netzebene.
      delta = t === 1 && R !== r ? 0 : tilt - Math.asin(Math.min(1, sin(start) / k));

    function edge(radius, d) {
      return samples(120, (f) => {
        const w = (2 * f - 1) * PI * k;
        const x = k < 1e-8 ? (2 * f - 1) * PI * radius : (radius * sin(w)) / k;
        const rise = (2 * radius * sin(w / 2) ** 2) / k;
        return [
          x,
          d * sin(tilt) + rise * cos(delta),
          d * cos(tilt) - rise * sin(delta),
        ];
      });
    }
    function mantle(lo, hi) {
      const a = edge(lo, 0),
        b = edge(hi, s);
      for (let i = 0; i < 120; i++)
        parts.push({
          points: [a[i], a[i + 1], b[i + 1], b[i]],
          color: 1,
          skin: true,
          generatorLength: s,
        });
      for (const points of [a, b, [a[0], b[0]], [a[120], b[120]]])
        for (let i = 1; i < points.length; i++)
          parts.push({
            points: [points[i - 1], points[i]],
            line: true,
            curve: points,
            length: points.length === 2 ? s : points === a ? lo : hi,
            seam: points.length === 2,
          });
    }
    mantle(R, r);
    function cap(radius, d, angle) {
      // The disk touches the mantle at one point along the circular rim.
      const shift = variant ? (d ? -25 : 25) : 0;
      const anchor = edge(radius, d)[60 + shift];
      const w = (shift * PI * k) / 60;
      const tangent = [cos(w), sin(w) * cos(delta), -sin(w) * sin(delta)];
      const radial = [-sin(w), cos(w) * cos(delta), -cos(w) * sin(delta)];
      const inward = rotate(radial, [0, 0, 0], tangent, delta - angle);
      const circle = (q) =>
        samples(120, (f) =>
          add(
            anchor,
            add(
              mul(tangent, q * sin(2 * PI * f)),
              mul(inward, radius - q * cos(2 * PI * f)),
            ),
          ),
        );
      parts.push({
        points: circle(radius),
        lid: d > 0,
        radius,
        color: 0,
      });
    }
    cap(R, 0, PI * t);
    if (r) cap(r, s, 0);
    return parts;
  }

  return {
    berechne,
    varianten,
    names,
    quizBases,
    types,
    bases,
    vectors: { add, sub, mul, dot, cross, unit },
  };
})();
