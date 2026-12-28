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
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${n} von je ${d} Teilen" width="360" height="${height * count}" viewBox="0 0 360 ${height * count}" style="max-width:100%;height:auto" stroke="#30455b" stroke-width="1">`;
    for (let unit = 0; unit < count; unit++) {
      svg += `<g transform="translate(0 ${height * unit})">`;
      const line = model === "strecke";
      if (line) {
        svg += `<path d="M12 26H348" stroke-width="3"/><g stroke="none" fill="currentColor" text-anchor="middle" font-size="16"><text x="12" y="61">${unit}</text><text x="348" y="61">${unit + 1}</text></g>`;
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
        const color = !active ? "#edf2f7" : second ? "#ffa65b" : "#51b6e8";
        const part = marked ? ` data-part="${index}"` : "";
        const x = 12 + Math.floor(i / rows) * width;
        const y = 8 + (i % rows) * h;
        const remove = index >= crossFrom && index < n;
        if (line) {
          if (active)
            svg += `<path d="M${x} 26h${width}" stroke="${color}" stroke-width="12"/>`;
          if (marked)
            svg += `<rect${part} x="${x}" y="4" width="${width}" height="44" stroke="none" fill="transparent"/>`;
          edge(i, `M${x} 14v24`);
        } else if (model === "kreis") {
          svg +=
            d === 1
              ? `<circle${part} cx="180" cy="104" r="96" fill="${color}"/>`
              : `<path${part} stroke="none" fill="${color}" d="M180 104L${point(i)}A96 96 0 0 1 ${point(i + 1)}Z"/>`;
          if (d > 1) edge(i, `M180 104L${point(i)}`);
        } else {
          svg += `<rect${part} stroke="none" x="${x}" y="${y}" width="${width}" height="${h}" fill="${color}"/>`;
          if (!(i % rows)) edge(i, `M${x} 8v${height - 16}`);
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
      svg += "</g>";
    }
    return svg + "</svg>";
  }

  globalThis.MTGFractionRenderer = Object.freeze({ render });
})();
