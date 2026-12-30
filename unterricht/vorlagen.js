// Vor Renderer, Player und MathJax lesen, damit nur die Vorlage kopiert wird.
for (const section of document.querySelectorAll("main > section")) {
  if (section.id === "farben") continue;
  const html = section.outerHTML;
  const panel = document.createElement("details");
  panel.className = "vorlage";
  panel.dataset.step = "1";
  const title = document.createElement("summary");
  title.textContent = "HTML-Vorlage";
  const copy = document.createElement("button");
  copy.textContent = "Abschnitt kopieren";
  const code = document.createElement("pre");
  code.textContent = html;
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(html);
      copy.textContent = "Kopiert";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      window.getSelection().removeAllRanges();
      window.getSelection().addRange(range);
      copy.textContent = "Markiert – mit Strg+C kopieren";
    }
  };
  panel.append(title, copy, code);
  section.append(panel);
}

// Farbcodes aus unterricht.css übernehmen, auch nach einem Themewechsel.
const colors = {
  rot: "Titel, Fachbegriff und Merksatz", rosa: "Merksatzfläche",
  gruen: "Teilüberschrift", orange: "Achtung", gelb: "Warnfläche",
  accent: "Beispiel, Übung und Lösung", wash: "Beispiel- und Übungsfläche",
  bg: "Hintergrund und Definition", paper: "Seitenfläche", ink: "Schrift",
  muted: "Nebeninfo und Tabellenlinien", line: "Rahmen", streifen: "Bruchstreifen",
  karo: "Kästchen", hauptlinie: "Jede fünfte Linie",
};
function showPalette() {
  const styles = getComputedStyle(document.documentElement);
  const palette = document.querySelector("#palette");
  palette.replaceChildren();
  for (const [key, name] of Object.entries(colors)) {
    const item = document.createElement("div");
    const sample = document.createElement("i");
    const code = document.createElement("code");
    code.textContent = styles.getPropertyValue("--" + key).trim();
    sample.style.setProperty("--farbe", code.textContent);
    item.append(sample, name, code);
    palette.append(item);
  }
}
showPalette();
window.MTGSiteTheme.onChange(showPalette);
