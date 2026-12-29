(() => {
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
  const cubes = cubeNets();
  const $ = (s) => document.querySelector(s),
    solid = $("#solid"),
    base = $("#base"),
    fields = $("#fields"),
    nav = $("nav"),
    slider = $("input[type=range]"),
    canvas = $("canvas"),
    ctx = canvas.getContext("2d");
  const types = {
    Würfel: { a: 4 },
    Quader: { a: 5, b: 3, c: 4 },
    Prisma: { h: 5 },
    Pyramide: { a: 5, b: 5, h: 4 },
    Pyramidenstumpf: { "a₁": 6, "b₁": 5, "a₂": 3, "b₂": 2, h: 4 },
    Zylinder: { r: 2, h: 5 },
    Hohlzylinder: { R: 3, r: 2, h: 5 },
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
    Drachen: [
      { e: 5, f: 4, x: 2 },
      (e, f, x) => [
        [0, 0],
        [x, -f / 2],
        [e, 0],
        [x, f / 2],
      ],
    ],
    "Gleichschenkliges Trapez": [
      { a: 6, c: 3, hG: 3 },
      (a, c, h) => [
        [-a / 2, 0],
        [a / 2, 0],
        [c / 2, h],
        [-c / 2, h],
      ],
    ],
    "Allgemeines Viereck": [
      { a: 6, b: 4, x: 1, y: 3 },
      (a, b, x, y) => [
        [0, 0],
        [a, 0],
        [a * 0.85, b],
        [x, y],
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
  for (const name in types) solid.add(new Option(name, name));
  for (const name in bases) base.add(new Option(name, name));
  const pyramid = $("#pyramid"),
    labels = $("#labels");
  let measures,
    variant = 0,
    model;
  const decimal = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
    useGrouping: false,
  });
  const rounded = (value) => Number(decimal.format(value));
  function setup(random = false) {
    const name = solid.value;
    pyramid.hidden = name !== "Pyramide";
    base.hidden = name !== "Prisma";
    const defaults = {
      ...types[name],
      ...(base.hidden ? {} : bases[base.value][0]),
    };
    fields.replaceChildren();
    for (const [key, value] of Object.entries(defaults)) {
      const label = document.createElement("label"),
        input = document.createElement("input");
      input.type = "number";
      input.min = 0.1;
      input.max = key === "α" ? 175 : 100;
      input.step = "any";
      input.name = key;
      input.value = random
        ? rounded(value * (0.8 + 0.4 * Math.random()))
        : value;
      label.append(key, input, key === "α" ? "°" : "");
      fields.append(label);
    }
    if (!pyramid.hidden && pyramid.value === "s") switchPyramid();
    if (!random) {
      variant = 0;
      nav.replaceChildren();
      const labels = ["Würfel", "Quader"].includes(name)
        ? cubes.map((_, i) => "Netz " + (i + 1))
        : name === "Prisma"
          ? ["Stern", "Streifen", "Versetzt"]
          : name === "Pyramide"
            ? ["Stern", "Fächer"]
            : name === "Pyramidenstumpf"
              ? ["Längsseite", "Querseite"]
              : ["Mittig", "Versetzt"];
      labels.forEach((s, i) => {
        const button = document.createElement("button");
        button.textContent = s;
        button.onclick = () => {
          variant = i;
          update();
        };
        nav.append(button);
      });
    }
    update();
  }
  function update() {
    const name = solid.value;
    Array.from(nav.children).forEach((b, i) =>
      b.setAttribute("aria-pressed", i === variant),
    );
    const values = {},
      note = $("#note");
    note.textContent = "";
    model = null;
    for (const input of fields.querySelectorAll("input")) {
      if (!input.value || !input.validity.valid) {
        note.textContent =
          "Bitte Werte zwischen 0,1 und " + input.max + " eingeben.";
        return draw();
      }
      values[input.name] = input.valueAsNumber;
    }
    const { a, b, c, r, R, x, e } = values;
    if (name === "Pyramide") {
      const half = hypot(a, b) / 2;
      if (values.s !== undefined) {
        if (values.s <= half) {
          note.textContent =
            "Die Seitenkante s muss länger als die halbe Grundflächendiagonale sein.";
          return draw();
        }
        values.h = Math.sqrt((values.s - half) * (values.s + half));
      } else values.s = hypot(half, values.h);
    }
    const { h } = values;
    measures = values;
    const [A, B, C, D] = ["a₁", "b₁", "a₂", "b₂"].map((k) => values[k]);
    if (R && r >= R)
      note.textContent = "Der kleine Radius r muss kleiner als R sein.";
    if (A && (C >= A || D >= B))
      note.textContent =
        "Die oberen Kanten müssen kürzer als die unteren sein.";
    if (e && x >= e)
      note.textContent =
        "Der Abschnitt x muss kürzer als die Diagonale e sein.";
    if (note.textContent) return draw();
    if (r) {
      const hollow = name === "Hohlzylinder";
      model = (t) =>
        roundBody(
          t,
          R || r,
          name === "Kegel" ? 0 : name === "Kegelstumpf" ? r : R || r,
          h,
          hollow ? r : 0,
        );
    } else {
      let faces, tree;
      if (name === "Prisma") {
        const [defaults, make] = bases[base.value];
        const points = make(
          ...Object.keys(defaults).map((k) =>
            k === "α" ? (values[k] * PI) / 180 : values[k],
          ),
        );
        const n = points.length;
        if (
          points.some((p, i) => {
            const q = points[(i + 1) % n],
              s = points[(i + 2) % n];
            return cross([...sub(q, p), 0], [...sub(s, q), 0])[2] <= 0;
          })
        ) {
          note.textContent = "Bitte x und y für ein konvexes Viereck anpassen.";
          return draw();
        }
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
    draw();
  }
  const samples = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
  // Develop the mantle along a fixed generator. Its changing radius
  // compensates for the decreasing sweep angle, preserving arc length.
  function roundBody(t, R, r, h, inner) {
    const parts = [],
      s = hypot(h, R - r),
      start = Math.atan2(R - r, h);
    const tilt = start + t * (PI / 2 - start),
      k = cos(t * (PI / 2 - start)),
      delta = tilt - Math.asin(Math.min(1, sin(start) / k));

    function edge(radius, d, offset = 0) {
      return samples(120, (f) => {
        const w = (2 * f - 1) * PI * k;
        const x = k < 1e-8 ? (2 * f - 1) * PI * radius : (radius * sin(w)) / k;
        const rise = (2 * radius * sin(w / 2) ** 2) / k;
        return [
          x,
          d * sin(tilt) + rise * cos(delta) + offset,
          d * cos(tilt) - rise * sin(delta),
        ];
      });
    }
    function mantle(lo, hi, offset) {
      const a = edge(lo, 0, offset),
        b = edge(hi, s, offset);
      for (let i = 0; i < 120; i++)
        parts.push({
          points: [a[i], a[i + 1], b[i + 1], b[i]],
          color: offset > 0 ? 2 : 1,
          skin: true,
          generatorLength: s,
        });
      for (const points of [a, b, [a[0], b[0]], [a[120], b[120]]])
        for (let i = 1; i < points.length; i++)
          parts.push({
            points: [points[i - 1], points[i]],
            line: true,
            length: points.length === 2 ? s : points === a ? lo : hi,
            seam: points.length === 2,
          });
    }
    mantle(R, r, 0);
    if (inner) mantle(inner, inner, R - inner + t * (inner + R + 1 + h));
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
        hole: inner ? circle(inner) : null,
        color: 0,
      });
    }
    cap(R, 0, PI * t);
    if (r) cap(r, s, 0);
    return parts;
  }
  // The silhouette touches both ellipses at the same parameter angle.
  // Draw continuous arcs here instead of depth-sorting individual strips.
  function drawSchoolSolid(parts, scale, colorFor, wireframe) {
    const caps = parts.filter((p) => p.radius);
    const [base, lid] = caps;
    const R = base.radius,
      r = lid?.radius || 0,
      h = measures.h;
    const y = (base.points[0][1] + base.points[60][1]) / 2;
    const angle = Math.asin(Math.min(1, (R - r) / (2 * h)));
    const side = colorFor(hypot(h, R - r));
    function arc(radius, level, from = 0, to = 2 * PI) {
      ctx.beginPath();
      ctx.ellipse(0, y + level, radius, radius / 2, 0, from, to);
    }
    function stroke(color, hidden = false) {
      ctx.lineWidth = (hidden ? 1.4 : 2.4) / scale;
      ctx.strokeStyle = color;
      ctx.setLineDash(hidden ? [5 / scale, 4 / scale] : []);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.save();
    ctx.fillStyle = "#76c5ee";
    arc(R, 0);
    if (!wireframe) ctx.fill();
    if (angle < PI / 2) {
      const x = cos(angle),
        v = sin(angle) / 2;
      ctx.beginPath();
      ctx.moveTo(-R * x, y + R * v);
      ctx.lineTo(R * x, y + R * v);
      ctx.lineTo(r * x, y + h + r * v);
      ctx.lineTo(-r * x, y + h + r * v);
      if (!wireframe) ctx.fill();
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(sign * R * x, y + R * v);
        ctx.lineTo(sign * r * x, y + h + r * v);
        stroke(side);
      }
      arc(R, 0, angle, PI - angle);
      stroke(colorFor(R), true);
    }
    arc(R, 0, PI - angle, 2 * PI + angle);
    stroke(colorFor(R));
    if (base.hole) {
      const inner = measures.r;
      arc(inner, 0);
      stroke(colorFor(inner), true);
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(sign * inner, y);
        ctx.lineTo(sign * inner, y + h);
        stroke(side, true);
      }
    }
    if (lid) {
      arc(r, h);
      ctx.fillStyle = "#ffc66d";
      if (!wireframe) ctx.fill();
      stroke(colorFor(r));
      if (base.hole) {
        const inner = measures.r;
        arc(inner, h);
        if (wireframe) {
          stroke(colorFor(inner));
          ctx.restore();
          return;
        }
        ctx.fillStyle = "#50cebe";
        ctx.fill();
        stroke(colorFor(inner));
        ctx.clip();
        arc(inner, 0);
        ctx.globalCompositeOperation = "destination-out";
        ctx.fill();
        ctx.globalCompositeOperation = "source-over";
        stroke(colorFor(inner));
      }
    }
    ctx.restore();
  }
  function draw() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      dpr = devicePixelRatio;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    if (!model || !w || !h) return;
    const wireframe = $("#wireframe").checked;
    const t = slider.value / 1000,
      cone = solid.value.startsWith("Kegel"),
      oblique = $("#view").value === "cavalier",
      az = (oblique ? 0 : cone ? 0.16 : 0.55) * (1 - t),
      el = (oblique ? PI / 2 : 1.05) * (1 - t) + (cone ? PI * t : 0),
      round = !!measures.r,
      // As in the solid renderer, standing circles use vertical half-depth.
      shear = oblique ? (round ? 1 : Math.SQRT1_2) * 0.5 * (1 - t) ** 2 : 0;
    function project([x, y, z]) {
      // Look at the cut from the front and follow it as the sector opens.
      if (cone) y = -y;
      const v = x * sin(az) + y * cos(az);
      const depth = -v * sin(el) + z * cos(el);
      return [
        x * cos(az) - y * sin(az) - (round ? 0 : shear * depth),
        v * cos(el) + z * sin(el) - shear * depth,
        depth,
      ];
    }
    const parts = model(t);
    const palette = [
      "#144eb3",
      "#ad2546",
      "#006852",
      "#7437aa",
      "#944600",
      "#006680",
      "#8a286f",
      "#445516",
    ];
    const colors = new Map();
    function colorFor(length) {
      const key = +length.toPrecision(10);
      if (!colors.has(key))
        colors.set(key, palette[colors.size % palette.length]);
      return colors.get(key);
    }
    const poly = !measures.r;
    if (poly) {
      for (const part of parts)
        part.edges = part.points.map((a, i, points) =>
          colorFor(hypot(...sub(a, points[(i + 1) % points.length]))),
        );
    } else {
      for (const length of [measures.R, measures.r, measures.h])
        if (length) colorFor(length);
      for (const part of parts) if (part.length) colorFor(part.length);
    }
    const marks =
      labels.value !== "none" && (t === 0 || t === 1)
        ? dimensions(parts, t)
        : [];
    let left = Infinity,
      right = -Infinity,
      low = Infinity,
      high = -Infinity;
    for (const part of parts) {
      part.points = part.points.map(project);
      part.depth = 0;
      for (const [x, y, z] of part.points) {
        left = Math.min(x, left);
        right = Math.max(x, right);
        low = Math.min(y, low);
        high = Math.max(y, high);
        part.depth += z / part.points.length;
      }
    }
    const scale =
      Math.min((w - 48) / (right - left), (h - 32) / (high - low)) * 0.88;
    ctx.scale(dpr, dpr);
    ctx.translate(w / 2, h / 2);
    ctx.scale(scale, -scale);
    ctx.translate(-(left + right) / 2, -(low + high) / 2);
    ctx.lineJoin = "round";
    function path(points) {
      ctx.moveTo(...points[0].slice(0, 2));
      for (const [x, y] of points) ctx.lineTo(x, y);
    }
    if (round && oblique && t > 0) {
      const lid = parts.find((p) => p.lid);
      if (lid) lid.depth = Math.max(...parts.map((p) => p.depth)) + 4 / scale;
    }
    if (round && wireframe && !oblique && t === 0) {
      // The visible outline runs where adjacent mantle strips face opposite ways.
      const facing = (part) => {
        const [a, b, , d] = part.points;
        return cross(sub(b, a), sub(d, a))[2] > 0;
      };
      for (let i = 1; i < parts.length; i++) {
        const previous = parts[i - 1],
          current = parts[i];
        if (
          !previous.skin ||
          !current.skin ||
          facing(previous) === facing(current)
        )
          continue;
        const [a, , , b] = current.points;
        ctx.beginPath();
        path([a, b]);
        ctx.strokeStyle = colorFor(current.generatorLength);
        ctx.lineWidth = 2.2 / scale;
        ctx.stroke();
      }
    }
    if (round && oblique && t === 0) {
      drawSchoolSolid(parts, scale, colorFor, wireframe);
    } else
      for (const p of parts.sort(
        (a, b) =>
          a.depth +
          (a.line ? 2 / scale : 0) -
          (b.depth + (b.line ? 2 / scale : 0)),
      )) {
        if (wireframe && p.skin) continue;
        ctx.beginPath();
        path(p.points);
        if (!p.line) ctx.closePath();
        if (!p.line && !wireframe) {
          if (p.hole) {
            path(p.hole.map(project));
            ctx.closePath();
          }
          ctx.fillStyle = ["#ffc66d", "#76c5ee", "#50cebe"][p.color];
          if (cone && p.skin) {
            const [a, b, , d] = p.points;
            const normal = cross(sub(b, a), sub(d, a));
            const light = normal[2] / (hypot(...normal) || 1);
            ctx.fillStyle = light > 0 ? "#c8ebfa" : "#62b9e8";
          }
          ctx.fill("evenodd");
        }
        if (p.edges) {
          ctx.lineWidth = 2.8 / scale;
          p.edges.forEach((color, i) => {
            ctx.beginPath();
            path([p.points[i], p.points[(i + 1) % p.points.length]]);
            ctx.strokeStyle = color;
            ctx.stroke();
          });
        } else {
          ctx.strokeStyle = p.skin
            ? ctx.fillStyle
            : colorFor(p.radius || p.length || measures.r);
          ctx.lineWidth = (p.skin ? 0.85 : p.seam ? 3.5 : 2.2) / scale;
          ctx.stroke();
          if (p.hole) {
            ctx.beginPath();
            path(p.hole.map(project));
            ctx.strokeStyle = colorFor(measures.r);
            ctx.stroke();
          }
        }
      }
    if (marks.length) paintLabels(marks, project, colorFor, w, h, dpr);
  }
  // Use the unprojected vertices so lengths stay independent of the camera.
  function dimensions(parts, flat) {
    const marks = [],
      name = solid.value,
      m = measures;
    const mark = (key, a, b, guide = false, value = hypot(...sub(a, b))) =>
      marks.push({ key, a, b, guide, value });
    const mid = (a, b) => mul(add(a, b), 0.5);
    if (m.r) {
      const caps = parts.filter((p) => p.color === 0);
      function radius(p, key, index) {
        const center = mid(p[0], p[60]);
        mark(key, center, p[index], true);
        return center;
      }
      const bottom = radius(caps[0].points, m.R ? "R" : "r", 30);
      if (caps[0].hole) radius(caps[0].hole, "r", 90);
      if (name === "Kegelstumpf") radius(caps[1].points, "r", 90);
      const cone = name.startsWith("Kegel");
      if (!flat) mark("h", bottom, add(bottom, [0, 0, m.h]), true);
      if (!flat && cone && $("#view").value === "cavalier") {
        // Attach s to the right silhouette, away from the central height.
        const R = caps[0].radius,
          r = caps[1]?.radius || 0;
        const v = Math.min(1, (R - r) / (2 * m.h));
        const radial = [Math.sqrt(1 - v * v), -v, 0];
        mark(
          "s",
          add(bottom, mul(radial, R)),
          add(bottom, add(mul(radial, r), [0, 0, m.h])),
        );
      } else if (flat || cone) {
        const [a, , , b] = parts[cone || flat ? 0 : 60].points;
        mark(cone ? "s" : "h", a, b, !flat && !cone);
      }
    } else {
      const [bottom, front] = parts.map((p) => p.points);
      const top = parts.at(-1).points;
      const [a, b, c, d] = bottom.slice().reverse();
      const stump = name === "Pyramidenstumpf",
        pyr = name === "Pyramide";
      if (name === "Prisma") {
        mark("a", a, b);
        if (m.y) {
          mark("b", [c[0], 0, 0], c, true);
          mark("x", a, [d[0], 0, 0], true);
          mark("y", [d[0], 0, 0], d, true);
        } else if (m.b) mark("b", d ? b : a, c);
        if (m.c) mark("c", c, d);
        if (m.e) {
          mark("e", a, c, true);
          mark("f", b, d, true);
          mark("x", a, mid(b, d), true);
        }
        if (m.hG) mark("hG", d, [d[0], a[1], 0], true);
        if (m.α)
          mark(
            "α",
            a,
            add(
              a,
              mul(
                add(unit(sub(b, a)), unit(sub(d || c, a))),
                Math.min(m.a, m.b || m.a) * 0.22,
              ),
            ),
            false,
            m.α,
          );
        mark("h", front[1], front[2]);
      } else {
        mark(stump ? "a₁" : "a", a, b);
        if (name !== "Würfel") mark(stump ? "b₁" : "b", b, c);
        if (stump) {
          mark("a₂", top[0], top[1]);
          mark("b₂", top[1], top[2]);
        }
        if (pyr || stump) {
          mark("s", front[1], front[2]);
          if (!flat) mark("h", [0, 0, 0], [0, 0, m.h], true);
        } else if (name === "Quader") mark("c", front[1], front[2]);
      }
    }
    return marks;
  }

  function paintLabels(marks, project, colorFor, w, h, dpr) {
    const matrix = ctx.getTransform();
    function screen(point) {
      const [x, y] = project(point);
      const p = matrix.transformPoint({ x, y });
      return [p.x / dpr, p.y / dpr];
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = "600 " + (w < 500 ? 13 : 15) + "px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const boxes = [];
    for (const { key, a, b, guide, value } of marks) {
      const color = key === "α" ? "#334966" : colorFor(value);
      const start = screen(a),
        end = screen(b);
      if (guide) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 3]);
        ctx.beginPath();
        ctx.moveTo(...start);
        ctx.lineTo(...end);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      const number =
        value.toLocaleString("de-DE", { maximumFractionDigits: 2 }) +
        (key === "α" ? "°" : "");
      const text =
        labels.value === "key"
          ? key
          : labels.value === "value"
            ? number
            : key + " = " + number;
      const half = ctx.measureText(text).width / 2 + 6;
      const [x, y] = mul(add(start, end), 0.5);
      const angle = Math.atan2(end[1] - start[1], end[0] - start[0]) + PI / 2;
      let box;
      for (const offset of [0, 18, -18, 32, -32, 50, -50, 70, -70]) {
        const u = Math.max(
          half + 1,
          Math.min(w - half - 1, x + offset * cos(angle)),
        );
        const v = Math.max(13, Math.min(h - 13, y + offset * sin(angle)));
        box = { u, v, half };
        if (
          !boxes.some(
            (p) =>
              Math.abs(p.u - u) < p.half + half + 3 && Math.abs(p.v - v) < 25,
          )
        )
          break;
      }
      boxes.push({ ...box, text, color });
    }
    for (const { u, v, half, text, color } of boxes) {
      ctx.fillStyle = "#fffffff2";
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(u - half, v - 11, half * 2, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.fillText(text, u, v);
    }
  }
  function switchPyramid() {
    const [a, b, input] = fields.querySelectorAll("input");
    if (input.name === pyramid.value) return;
    const half = hypot(+a.value, +b.value) / 2;
    const side = pyramid.value === "s";
    const length = side
      ? hypot(+input.value, half)
      : Math.sqrt((+input.value) ** 2 - half ** 2);
    input.name = pyramid.value;
    input.parentNode.firstChild.data = input.name;
    input.max = side ? 125 : 100;
    input.min = side ? 0.1 : 0.000001;
    input.value = Number.isFinite(length) ? rounded(length) : "";
  }
  pyramid.onchange = () => {
    switchPyramid();
    update();
  };
  labels.onchange = draw;
  solid.onchange = base.onchange = () => setup();
  $("#random").onclick = () => setup(true);
  fields.oninput = ({ target }) => {
    if (target.value && target.valueAsNumber !== rounded(target.valueAsNumber))
      target.value = rounded(target.valueAsNumber);
    update();
  };
  fields.onchange = ({ target }) => {
    if (target.value) target.value = rounded(target.valueAsNumber);
    update();
  };
  $("#view").onchange = draw;
  $("#wireframe").onchange = draw;
  slider.oninput = draw;
  new ResizeObserver(draw).observe(canvas);
  new MutationObserver(draw).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  setup();
})();
