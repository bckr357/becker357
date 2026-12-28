(() => {
  "use strict";

  // Counts refer to pieces, including those in subsequent wholes.
  function render(n, d, { model = "streifen", first = n, orange = false } = {}) {
    if (![n, d, first].every(Number.isSafeInteger) || n < 0 || d < 1 ||
        first < 0 || first > n || d > 360 || n > 10 * d) {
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
      const width = 336 * rows / d;
      const h = (height - 16) / rows;
      const point = i => {
        const angle = 2 * Math.PI * i / d;
        return `${180 + 96 * Math.sin(angle)} ${104 - 96 * Math.cos(angle)}`;
      };
      for (let i = 0; i < d; i++) {
        const index = unit * d + i;
        const color = index >= n ? "#edf2f7" : orange || index >= first ? "#ffa65b" : "#51b6e8";
        const x = 12 + Math.floor(i / rows) * width;
        if (line) {
          if (index < n) svg += `<path d="M${x} 26h${width}" stroke="${color}" stroke-width="12"/>`;
        } else if (model === "kreis") {
          svg += d === 1 ? `<circle cx="180" cy="104" r="96" fill="${color}"/>`
            : `<path fill="${color}" d="M180 104L${point(i)}A96 96 0 0 1 ${point(i + 1)}Z"/>`;
        } else {
          svg += `<rect x="${x}" y="${8 + i % rows * h}" width="${width}" height="${h}" fill="${color}"/>`;
        }
      }
      if (line) {
        for (let i = 0; i <= d; i++) svg += `<path d="M${12 + i * width} 14v24"/>`;
      }
      svg += "</g>";
    }
    return svg + "</svg>";
  }

  globalThis.MTGFractionRenderer = Object.freeze({ render });
})();
