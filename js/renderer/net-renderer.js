// Das flache Netz ist die Endposition der Animation. Die z-Koordinate entfällt.
globalThis.MTGNetRenderer = (() => {
  function zeichneAlsSvg(result, { width = 148, height = 108 } = {}) {
    if (![width, height].every((x) => Number.isFinite(x) && x > 0))
      throw RangeError("Ungültige Bildgröße");
    const parts = result.model(1);
    const faces = parts.filter((p) => !p.skin && !p.line);
    const strips = parts.filter((p) => p.skin);
    // Nur der Umriss des Mantels gehört ins Netz, keine Hilfslinien der Animation.
    if (strips.length) {
      const lo = [strips[0].points[0], ...strips.map((p) => p.points[1])];
      const hi = [strips[0].points[3], ...strips.map((p) => p.points[2])];
      faces.unshift({ color: 1, points: [...lo, ...hi.reverse()] });
    }
    const points = faces.flatMap((p) => p.points);
    const bounds = (i) => [
      Math.min(...points.map((p) => p[i])),
      Math.max(...points.map((p) => p[i])),
    ];
    const [left, right] = bounds(0),
      [bottom, top] = bounds(1);
    const scale =
      Math.min(width / (right - left), height / (top - bottom)) * 0.945;
    const n = (v) => +v.toFixed(3);
    const X = (x) => n(width / 2 + (x - (left + right) / 2) * scale);
    const Y = (y) => n(height / 2 - (y - (top + bottom) / 2) * scale);
    const shapes = faces
      .map(({ points, radius, color }) => {
        const fill = ["#d9eaff", "#edf5ff", "#e1efff"][color];
        if (radius) {
          const a = points[0],
            b = points[60];
          return `<circle cx="${X((a[0] + b[0]) / 2)}" cy="${Y((a[1] + b[1]) / 2)}" r="${n(radius * scale)}" fill="${fill}"/>`;
        }
        return `<polygon points="${points.map(([x, y]) => X(x) + "," + Y(y)).join(" ")}" fill="${fill}"/>`;
      })
      .join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Körpernetz" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" style="display:block;max-width:100%;height:auto;margin:0.25em auto"><g stroke="#254364" stroke-width="${n(Math.min(width, height) / 90)}" stroke-linejoin="round">${shapes}</g></svg>`;
  }
  function zeichne(ziel, result, options) {
    ziel.innerHTML = zeichneAlsSvg(result, options);
    return ziel.firstElementChild;
  }
  return { zeichne, zeichneAlsSvg };
})();
