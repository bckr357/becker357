(() => {
  "use strict";

  // Counts refer to pieces, including those in subsequent wholes.
  function render(
    n,
    d,
    {
      model = "streifen",
      first = n,
      orange = false,
      columns = 0,
      group = 1,
      crossFrom = n,
      marked,
      alternate = 0,
      compact = false,
      template = false,
      endpoints = true,
      point: markPoint = false,
    } = {},
  ) {
    if (
      ![n, d, first].every(Number.isSafeInteger) ||
      n < 0 ||
      d < 1 ||
      first < 0 ||
      first > n ||
      d > 360 ||
      n > 10 * d ||
      ![columns, group, crossFrom, alternate].every(Number.isSafeInteger) ||
      columns < 0 ||
      (columns && d % columns) ||
      group < 1 ||
      d % group ||
      crossFrom < 0 ||
      crossFrom > n ||
      alternate < 0
    ) {
      throw new RangeError("Ungültige Bruchdarstellung");
    }
    const heights = { kreis: 208, rechteck: 168, streifen: 68, strecke: 68 };
    if (!Object.hasOwn(heights, model) || typeof model !== "string") {
      throw new TypeError("Unbekanntes Bruchmodell");
    }
    const height = heights[model];
    const count = Math.max(1, Math.ceil(n / d));
    const size = compact
      ? `width="${{ rechteck: 34, streifen: 43, strecke: 48, kreis: 36 }[model]}mm"`
      : `width="360" height="${height * count}"`;
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${n} von je ${d} Teilen" ${size} viewBox="0 0 360 ${height * count}" style="max-width:100%;height:auto;vertical-align:middle" stroke="#30455b" stroke-width="${compact ? 2 : 1}">`;
    for (let unit = 0; unit < count; unit++) {
      svg += `<g transform="translate(0 ${height * unit})">`;
      const line = model === "strecke";
      if (line) {
        svg += '<path d="M12 26H348" stroke-width="3"/>';
        if (endpoints)
          svg += `<g stroke="none" fill="currentColor" text-anchor="middle" font-size="16"><text x="12" y="61">${unit}</text><text x="348" y="61">${unit + 1}</text></g>`;
      }
      let rows = model === "rechteck" ? Math.floor(Math.sqrt(d)) : 1;
      while (d % rows) rows--;
      if (model === "rechteck" && columns) rows = d / columns;
      const width = (336 * rows) / d;
      const h = (height - 16) / rows;
      const point = (i, radius = 96) => {
        const angle = (2 * Math.PI * i) / d;
        return `${180 + radius * Math.sin(angle)} ${104 - radius * Math.cos(angle)}`;
      };
      let edges = "";
      let crosses = "";
      const edge = (i, path) => {
        const dash = i % group ? ' stroke-dasharray="4 3"' : "";
        edges += `<path d="${path}"${dash} fill="none" pointer-events="none"/>`;
      };
      for (let i = 0; i < d; i++) {
        const index = unit * d + i;
        const active = marked ? marked.has(index) : index < n;
        const second = alternate
          ? Math.floor(index / alternate) % 2
          : orange || (!marked && index >= first);
        const color = !active
          ? compact
            ? "#fff"
            : "#edf2f7"
          : second
            ? "#ffa65b"
            : compact
              ? "#a4d5ef"
              : "#51b6e8";
        const part = marked ? ` data-part="${index}"` : "";
        const x = 12 + Math.floor(i / rows) * width;
        const y = 8 + (i % rows) * h;
        const remove = index >= crossFrom && index < n;
        if (line) {
          if (active && !markPoint)
            svg += `<path d="M${x} 26h${width}" stroke="${color}" stroke-width="12"/>`;
          if (marked)
            svg += `<rect${part} x="${x}" y="4" width="${width}" height="44" stroke="none" fill="transparent"/>`;
          if (!template || i === 0) edge(i, `M${x} 14v24`);
        } else if (model === "kreis") {
          svg +=
            d === 1
              ? `<circle${part} cx="180" cy="104" r="96" fill="${color}"/>`
              : `<path${part} stroke="none" fill="${color}" d="M180 104L${point(i)}A96 96 0 0 1 ${point(i + 1)}Z"/>`;
          if (d > 1) edge(i, `M180 104L${point(i)}`);
        } else {
          if (!template || marked || active)
            svg += `<rect${part} stroke="none" x="${x}" y="${y}" width="${width}" height="${h}" fill="${color}"/>`;
          if (template) {
            if (i > 0 && i < rows) edge(i, `M12 ${y}h336`);
          } else if (!(i % rows)) edge(i, `M${x} 8v${height - 16}`);
          else edge(i, `M${x} ${y}h${width}`);
        }
        if (remove) {
          const path =
            model === "kreis"
              ? `M${point(i + 0.18, 48)}L${point(i + 0.82, 88)}M${point(i + 0.82, 48)}L${point(i + 0.18, 88)}`
              : `M${x} ${y}l${width} ${line ? 36 : h}M${x + width} ${y}l${-width} ${line ? 36 : h}`;
          crosses += `<path d="${path}" stroke="#881b32" stroke-width="2.5"/>`;
        }
      }
      if (line) edge(d, "M348 14v24");
      else if (model === "kreis")
        edges += '<circle cx="180" cy="104" r="96" fill="none"/>';
      else edge(d, `M12 8h336v${height - 16}H12Z`);
      svg += edges + crosses;
      if (line && markPoint && n > 0 && unit === count - 1)
        svg += `<circle cx="${12 + (n - unit * d) * width}" cy="26" r="7" fill="#438ec4" pointer-events="none"/>`;
      svg += "</g>";
    }
    return svg + "</svg>";
  }

  // Rows represent the first factor, columns the second.
  function productArea(n, d, m, e, overlap = true, compact = false) {
    if (
      ![n, d, m, e].every(Number.isSafeInteger) ||
      n < 0 ||
      m < 0 ||
      d < 1 ||
      e < 1 ||
      n > d ||
      m > e ||
      d > 360 ||
      e > 360
    )
      throw new RangeError("Ungültiges Flächenmodell");
    const w = 336 / e,
      h = 152 / d;
    const title = overlap
      ? `${n * m} von ${d * e} Feldern`
      : `${m} von ${e} Spalten`;
    let svg = `<svg role="img" aria-label="${title}" width="${compact ? "34mm" : "360"}" viewBox="0 0 360 168" style="max-width:100%">
      <rect x="12" y="8" width="336" height="152" fill="#edf2f7"/>
      <rect x="12" y="8" width="${m * w}" height="152" fill="#ffa65b"/>`;
    if (overlap)
      svg += `<rect x="12" y="8" width="336" height="${n * h}" fill="#51b6e8"/>
      <rect x="12" y="8" width="${m * w}" height="${n * h}" fill="#53c599"/>`;
    for (let i = 0; i <= e; i++)
      svg += `<path stroke="#30455b" d="M${12 + i * w} 8v152"/>`;
    for (let j = 0; j <= d; j++) {
      const inner = j > 0 && j < d;
      if (inner && !overlap) continue;
      svg += `<path stroke="#30455b" ${inner ? 'stroke-dasharray="4 3"' : ""} d="M12 ${8 + j * h}h336"/>`;
    }
    return { title, svg: svg + "</svg>" };
  }

  // Zoom in on the unit containing the result when a grid would be too dense.
  function interval({ num, den }) {
    if (!Number.isSafeInteger(num) || !Number.isSafeInteger(den) || den < 1)
      throw new RangeError("Ungültiger Streckenabschnitt");
    const start = Math.floor(num / den);
    const x = 24 + (312 * (num % den)) / den;
    return `<svg role="img" aria-label="${num}/${den}" width="48mm" viewBox="0 0 360 70" style="max-width:100%;height:auto">
      <path d="M24 10v28M24 24H336M336 10v28" fill="none" stroke="currentColor" stroke-width="2"/>
      <circle cx="${x}" cy="24" r="7" fill="#438ec4"/>
      <g text-anchor="middle" fill="currentColor" font-size="24"><text x="24" y="65">${start}</text><text x="336" y="65">${start + 1}</text></g>
    </svg>`;
  }
  globalThis.MTGFractionRenderer = Object.freeze({
    render,
    productArea,
    interval,
  });
})();
