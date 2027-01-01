(() => {
  const { PI, cos, sin, hypot } = Math;
  const nets = MTGNetSolver,
    { types, bases, names } = nets;
  const { add, sub, mul, dot, cross, unit } = nets.vectors;
  const $ = (s) => document.querySelector(s),
    download = $("#netSvg"),
    solid = $("#solid"),
    base = $("#base"),
    fields = $("#fields"),
    nav = $("nav"),
    slider = $("input[type=range]"),
    canvas = $("canvas"),
    ctx = canvas.getContext("2d");
  for (const name in types) solid.add(new Option(name, name));
  for (const name in bases) base.add(new Option(name, name));
  const pyramid = $("#pyramid"),
    labels = $("#labels");
  let measures,
    variant = 0,
    model;
  const decimal = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 1,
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
      const symbol = document.createElement("span");
      symbol.textContent = key === "hG" ? "h" : key;
      if (key === "hG") {
        const index = document.createElement("sub");
        index.textContent = "G";
        symbol.append(index);
      }
      input.setAttribute("aria-label", key);
      label.append(symbol, "=", input, key === "α" ? "°" : "");
      fields.append(label);
    }
    if (!pyramid.hidden && pyramid.value === "s") switchPyramid();
    if (!random) {
      variant = 0;
      nav.replaceChildren();
      const labels = nets.varianten(name);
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
    download.disabled = true;
    for (const input of fields.querySelectorAll("input")) {
      if (!input.value || !input.validity.valid) {
        note.textContent =
          "Bitte Werte zwischen 0,1 und " + input.max + " eingeben.";
        return draw();
      }
      values[input.name] = input.valueAsNumber;
    }
    const { a, b, c, r, R } = values;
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
    measures = values;
    const [A, B, C, D] = ["a₁", "b₁", "a₂", "b₂"].map((k) => values[k]);
    if (R && r >= R)
      note.textContent = "Der kleine Radius r muss kleiner als R sein.";
    if (A && (C >= A || D >= B))
      note.textContent =
        "Die oberen Kanten müssen kürzer als die unteren sein.";
    if (note.textContent) return draw();
    const result = nets.berechne(name, { base: base.value, variant, values });
    model = result.model;
    download.disabled = false;
    download.onclick = () => {
      const link = document.createElement("a");
      const url = URL.createObjectURL(
        new Blob(
          [MTGNetRenderer.zeichneAlsSvg(result, { width: 640, height: 480 })],
          { type: "image/svg+xml" },
        ),
      );
      link.href = url;
      link.download = name + "-Netz-" + (variant + 1) + ".svg";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    draw();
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
    if (lid) {
      arc(r, h);
      ctx.fillStyle = "#ffc66d";
      if (!wireframe) ctx.fill();
      stroke(colorFor(r));
    }
    ctx.restore();
  }
  // Clip a segment to the half-planes of a projected face and its depth plane.
  function clipSegment(a, b, planes) {
    let start = 0,
      end = 1;
    for (const [x, y, z, offset] of planes) {
      const u = x * a[0] + y * a[1] + z * a[2] + offset;
      const v = x * b[0] + y * b[1] + z * b[2] + offset;
      if (u < 0 && v < 0) return null;
      if (u < 0) start = Math.max(start, u / (u - v));
      if (v < 0) end = Math.min(end, u / (u - v));
      if (start >= end) return null;
    }
    return [start, end];
  }
  function faceOccluder(part, tolerance) {
    const [origin, ...vertices] = part.points;
    const normal = vertices
      .slice(1)
      .reduce(
        (sum, point, i) =>
          add(sum, cross(sub(vertices[i], origin), sub(point, origin))),
        [0, 0, 0],
      );
    if (Math.abs(normal[2]) <= 1e-8 * hypot(...normal)) return null;

    const winding = Math.sign(normal[2]);
    const outline = (points) =>
      points.flatMap((a, i) => {
        const b = points[(i + 1) % points.length];
        const dx = b[0] - a[0],
          dy = b[1] - a[1];
        const length = hypot(dx, dy);
        if (length <= 1e-10) return [];
        const x = (-dy * winding) / length,
          y = (dx * winding) / length;
        return [[x, y, 0, -x * a[0] - y * a[1] + tolerance]];
      });
    // Larger projected z is closer. Only points behind this face are hidden.
    const depth = mul(normal, -1 / normal[2]);
    const xs = part.points.map(([x]) => x),
      ys = part.points.map(([, y]) => y);
    return {
      planes: [
        ...outline(part.points),
        [...depth, -dot(depth, origin) - tolerance],
      ],
      left: Math.min(...xs) - tolerance,
      right: Math.max(...xs) + tolerance,
      bottom: Math.min(...ys) - tolerance,
      top: Math.max(...ys) + tolerance,
    };
  }
  function drawWireframe(parts, silhouettes, scale, colorFor, t) {
    const tolerance = 0.001 / scale;
    const faces =
      t === 1
        ? []
        : parts
            .filter((p) => !p.line)
            .map((p) => faceOccluder(p, tolerance))
            .filter(Boolean);
    const curves = new Map(),
      edges = new Set(),
      strokes = [[], []];
    function segment(a, b, color, width, offset = 0) {
      const delta = sub(b, a);
      const length = hypot(delta[0], delta[1]);
      if (length <= tolerance) return;
      const hidden = [];
      const left = Math.min(a[0], b[0]),
        right = Math.max(a[0], b[0]),
        bottom = Math.min(a[1], b[1]),
        top = Math.max(a[1], b[1]);
      for (const face of faces) {
        if (
          right < face.left ||
          left > face.right ||
          top < face.bottom ||
          bottom > face.top
        )
          continue;
        const interval = clipSegment(a, b, face.planes);
        if (interval) hidden.push(interval);
      }
      const queue = (start, end, obscured) => {
        if (end > start)
          strokes[obscured].push({
            a: add(a, mul(delta, start)),
            b: add(a, mul(delta, end)),
            color,
            width,
            offset: offset + start * length,
          });
      };
      let end = 0;
      for (const [from, to] of hidden.sort(([a], [b]) => a - b)) {
        queue(end, from, 0);
        queue(Math.max(end, from), to, 1);
        end = Math.max(end, to);
      }
      queue(end, 1, 0);
    }
    const pointKey = (point) =>
      point.map((v) => Math.round(v / tolerance)).join(",");
    for (const p of [...parts, ...silhouettes]) {
      if (p.skin) continue;
      if (p.edges) {
        p.edges.forEach((color, i) => {
          const a = p.points[i],
            b = p.points[(i + 1) % p.points.length];
          const key = [pointKey(a), pointKey(b)].sort().join("/");
          if (edges.has(key)) return;
          edges.add(key);
          segment(a, b, color, 2.8);
        });
      } else if (p.line) {
        if (p.seam || !p.curve) {
          segment(...p.points, colorFor(p.length), p.seam ? 3.5 : 2.2);
        } else {
          if (!curves.has(p.curve)) curves.set(p.curve, [p.points[0]]);
          curves.get(p.curve).push(p.points[1]);
        }
      }
    }
    for (const p of parts) {
      // When closed, the cap rims coincide with the mantle rims.
      if (t > 0 && p.radius) drawCurve(p.points, colorFor(p.radius));
      if (p.line && !p.seam && curves.has(p.curve)) {
        drawCurve(curves.get(p.curve), colorFor(p.length));
        curves.delete(p.curve);
      }
    }
    function drawCurve(points, color) {
      let offset = 0;
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1],
          b = points[i];
        segment(a, b, color, 2.2, offset);
        offset += hypot(b[0] - a[0], b[1] - a[1]);
      }
    }
    ctx.save();
    for (const obscured of [1, 0]) {
      ctx.setLineDash(obscured ? [5 / scale, 4 / scale] : []);
      for (const { a, b, color, width, offset } of strokes[obscured]) {
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.strokeStyle = color;
        ctx.lineWidth = (obscured ? 1.4 : width) / scale;
        ctx.lineDashOffset = offset;
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  let yaw = 0,
    pitch = 0,
    drag = null,
    saved = null;
  const resetView = $("#resetView"),
    view = $("#view");
  const isPressed = (button) => button.getAttribute("aria-pressed") === "true";
  function draw() {
    const flat = slider.value === slider.max;
    canvas.classList.toggle("rotatable", !flat);
    resetView.disabled = flat || (!yaw && !pitch);
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      dpr = devicePixelRatio;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    if (!model || !w || !h) return;
    const wireframe = isPressed($("#wireframe"));
    const t = slider.value / 1000,
      cone = solid.value.startsWith("Kegel"),
      oblique = isPressed(view),
      az = ((oblique ? 0 : cone ? 0.16 : 0.55) + yaw) * (1 - t),
      el = ((oblique ? PI / 2 : 1.05) + pitch) * (1 - t) + (cone ? PI * t : 0),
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
    const marks = !saved && (t === 0 || t === 1) ? dimensions(parts, t) : [];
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
    if (round && oblique && !yaw && !pitch && t > 0) {
      const lid = parts.find((p) => p.lid);
      if (lid) lid.depth = Math.max(...parts.map((p) => p.depth)) + 4 / scale;
    }
    const silhouettes = [];
    if (round && wireframe && (!oblique || yaw || pitch) && t === 0) {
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
        silhouettes.push({
          points: [a, b],
          line: true,
          length: current.generatorLength,
        });
      }
    }
    if (round && oblique && !yaw && !pitch && t === 0) {
      drawSchoolSolid(parts, scale, colorFor, wireframe);
    } else if (wireframe) {
      drawWireframe(parts, silhouettes, scale, colorFor, t);
    } else
      for (const p of parts.sort(
        (a, b) =>
          a.depth +
          (a.line ? 2 / scale : 0) -
          (b.depth + (b.line ? 2 / scale : 0)),
      )) {
        ctx.beginPath();
        path(p.points);
        if (!p.line) ctx.closePath();
        if (!p.line) {
          ctx.fillStyle = ["#ffc66d", "#76c5ee", "#50cebe"][p.color];
          if (cone && p.skin) {
            const [a, b, , d] = p.points;
            const normal = cross(sub(b, a), sub(d, a));
            const light = normal[2] / (hypot(...normal) || 1);
            ctx.fillStyle = light > 0 ? "#c8ebfa" : "#62b9e8";
          }
          ctx.fill();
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
      if (name === "Kegelstumpf") radius(caps[1].points, "r", 90);
      const cone = name.startsWith("Kegel");
      if (!flat) mark("h", bottom, add(bottom, [0, 0, m.h]), true);
      if (!flat && cone && !yaw && !pitch && isPressed(view)) {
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
        if (m.b) mark("b", d ? b : a, c);
        if (!d) mark("c", b, c);
        if (m.c) {
          mark("b", b, c);
          mark("c", c, d);
        }
        if (d) {
          mark("e", a, c, true);
          mark("f", b, d, true);
        }
        if (m.α || m.hG) {
          const point = d || c;
          mark(m.hG ? "h_G" : "h_a", point, [point[0], a[1], 0], true);
        }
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
          const side = parts[2].points;
          mark(
            "h_a",
            mid(front[0], front[1]),
            pyr ? front[2] : mid(front[2], front[3]),
            true,
          );
          mark(
            "h_b",
            mid(side[0], side[1]),
            pyr ? side[2] : mid(side[2], side[3]),
            true,
          );
          mark("d_G", a, c, true);
          if (!flat) mark("h", [0, 0, 0], [0, 0, m.h], true);
        } else {
          if (name === "Quader") mark("c", front[1], front[2]);
          mark("d_F", a, c, true);
          if (!flat) mark("d_R", a, top[2], true);
        }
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
    const fontSize = w < 500 ? 13 : 15;
    const font = (size) => "600 " + size + "px system-ui";
    ctx.font = font(fontSize);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const boxes = [];
    const showGuides = isPressed($("#guides"));
    for (const { key, a, b, guide, value } of marks) {
      if (guide && !showGuides) continue;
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
      if (labels.value === "none") continue;
      const number =
        value.toLocaleString("de-DE", {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        }) + (key === "α" ? "°" : "");
      const [symbol, index] = key.split("_");
      const runs = [];
      if (labels.value !== "value")
        runs.push({ text: symbol, subscript: false });
      if (index && labels.value !== "value")
        runs.push({ text: index, subscript: true });
      if (labels.value !== "key") {
        runs.push({
          text: labels.value === "both" ? " = " + number : number,
          subscript: false,
        });
      }
      let width = 0;
      for (const run of runs) {
        ctx.font = font(run.subscript ? fontSize * 0.75 : fontSize);
        run.width = ctx.measureText(run.text).width;
        width += run.width;
      }
      const half = width / 2 + 6;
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
      boxes.push({ ...box, runs, color });
    }
    for (const { u, v, half, runs, color } of boxes) {
      ctx.fillStyle = "#fffffff2";
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(u - half, v - 11, half * 2, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      let x = u - half + 6;
      for (const { text, subscript, width } of runs) {
        ctx.font = font(subscript ? fontSize * 0.75 : fontSize);
        ctx.fillText(
          text,
          x + width / 2,
          v + (subscript ? fontSize * 0.25 : 0),
        );
        x += width;
      }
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
    input.parentNode.firstChild.textContent = input.name;
    input.setAttribute("aria-label", input.name);
    input.max = side ? 125 : 100;
    input.min = 0.1;
    if (Number.isFinite(length)) {
      const minimum = side ? (Math.floor(half * 10) + 1) / 10 : 0.1;
      input.value = Math.max(minimum, rounded(length));
    } else input.value = "";
  }
  pyramid.onchange = () => {
    switchPyramid();
    update();
  };
  labels.onchange = draw;
  solid.onchange = base.onchange = () => setup();
  $("#random").onclick = () => setup(true);
  fields.oninput = ({ target }) => {
    update();
  };
  fields.onchange = ({ target }) => {
    if (target.value) target.value = rounded(target.valueAsNumber);
    update();
  };
  function resetRotation() {
    yaw = pitch = 0;
    draw();
  }
  resetView.onclick = resetRotation;
  canvas.onpointerdown = (event) => {
    if (drag || event.button !== 0 || slider.value === slider.max) return;
    canvas.setPointerCapture(event.pointerId);
    drag = event;
  };
  canvas.onpointermove = (event) => {
    if (drag?.pointerId !== event.pointerId) return;
    yaw += (event.clientX - drag.clientX) * 0.01;
    pitch -= (event.clientY - drag.clientY) * 0.01;
    drag = event;
    draw();
  };
  canvas.onlostpointercapture = () => {
    drag = null;
  };
  view.onclick = () => {
    view.setAttribute("aria-pressed", !isPressed(view));
    resetRotation();
  };
  const fullscreen = $("#fullscreen");
  fullscreen.hidden = !document.fullscreenEnabled;
  fullscreen.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      $("#note").textContent = "Der Browser hat den Vollbildwechsel blockiert.";
    }
  };
  document.onfullscreenchange = () => {
    fullscreen.textContent = document.fullscreenElement
      ? "Vollbild beenden"
      : "Vollbild";
    draw();
  };

  const answers = $("#answers"),
    feedback = $("#feedback"),
    quizNet = $("#quizNet");

  let quizFrame = 0,
    quizSolved = false;
  for (const name of names) {
    const tile = document.createElement("button");
    tile.textContent = name;
    tile.setAttribute("aria-pressed", "false");
    tile.onclick = () => checkAnswer(name, tile);
    answers.append(tile);
  }
  function cancelQuizAnimation() {
    cancelAnimationFrame(quizFrame);
    quizFrame = 0;
  }
  function enableAnswers(enabled) {
    for (const tile of answers.children) tile.disabled = !enabled;
  }
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  function nextQuestion(previous) {
    cancelQuizAnimation();
    quizNet.hidden = true;
    quizSolved = false;
    solid.value = pick(names.filter((name) => name !== previous));
    // Avoid rectangular prisms that also qualify as cuboids.
    base.value = pick(nets.quizBases);
    slider.value = slider.max;
    $("footer").hidden = true;
    resetView.hidden = true;
    feedback.textContent = "";
    enableAnswers(true);
    for (const tile of answers.children)
      tile.setAttribute("aria-pressed", "false");
    yaw = pitch = 0;
    setup();
    variant = Math.floor(Math.random() * nav.children.length);
    setup(true);
  }
  function checkAnswer(name, selected) {
    quizSolved = name === solid.value;
    feedback.textContent = quizSolved ? "Richtig!" : "Versuch es noch einmal.";
    enableAnswers(false);
    for (const tile of answers.children)
      tile.setAttribute("aria-pressed", tile === selected);
    $("footer").hidden = resetView.hidden = false;
    quizNet.hidden = false;
    slider.value = slider.max;
    draw();
    quizNet.width = canvas.width;
    quizNet.height = canvas.height;
    quizNet.getContext("2d").drawImage(canvas, 0, 0);
    const start = performance.now();
    function animate(now) {
      const progress = Math.min(1, (now - start) / 3000);
      slider.value = Math.round(Number(slider.max) * (1 - progress));
      draw();
      if (progress < 1) quizFrame = requestAnimationFrame(animate);
      else {
        quizFrame = 0;
        if (!quizSolved) enableAnswers(true);
      }
    }
    quizFrame = requestAnimationFrame(animate);
  }
  $("#next").onclick = () => nextQuestion(solid.value);
  $("#quizMode").onclick = () => {
    const entering = !saved;
    $("#quizMode").setAttribute("aria-pressed", entering);
    $("#quizMode").textContent = entering
      ? "Aufgaben beenden"
      : "Aufgabenmodus";
    $("#quiz").hidden = !entering;
    solid.closest("section").hidden = nav.hidden = entering;
    if (entering) {
      saved = {
        solid: solid.value,
        base: base.value,
        variant,
        yaw,
        pitch,
        position: slider.value,
        inputs: Array.from(
          fields.querySelectorAll("input"),
          (input) => input.value,
        ),
      };
      nextQuestion();
    } else {
      cancelQuizAnimation();
      quizNet.hidden = true;
      solid.value = saved.solid;
      base.value = saved.base;
      slider.value = saved.position;
      $("footer").hidden = resetView.hidden = false;
      setup();
      fields
        .querySelectorAll("input")
        .forEach((input, i) => (input.value = saved.inputs[i]));
      ({ variant, yaw, pitch } = saved);
      saved = null;
      update();
    }
  };
  $("#wireframe").onclick = ({ currentTarget: button }) => {
    button.setAttribute("aria-pressed", !isPressed(button));
    draw();
  };
  $("#guides").onclick = $("#wireframe").onclick;
  slider.oninput = () => {
    if (quizFrame) {
      cancelQuizAnimation();
      if (!quizSolved) enableAnswers(true);
    }
    draw();
  };
  new ResizeObserver(draw).observe(canvas);
  new MutationObserver(draw).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  setup();
})();
