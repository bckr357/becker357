(() => {
  const kegel = MTGSolidSolver.berechne("kegel", {r: 3, h: 4});
  for (const figure of document.querySelectorAll("[data-kegel]")) {
    figure.innerHTML = MTGKoerperRenderer.zeichneAlsSvg(kegel, {
      darstellung: figure.dataset.kegel,
      zeige: {berechneteWerte: false},
      hilfslinien: {mantellinie: true},
    });
  }

  for (const task of document.querySelectorAll("[data-kegelaufgabe]")) {
    let previous;
    function generate() {
      let pair;
      do {
        pair = Math.floor(Math.random() * 36);
      } while (pair === previous);
      previous = pair;
      const r = 2 + pair % 6;
      const h = 3 + Math.floor(pair / 6);
      const result = MTGSolidSolver.berechne("kegel", {r, h}, {
        loesungFuer: ["volumen"], formelsatz: "html",
      });
      task.querySelector('[data-loesung] > button[aria-expanded="true"]')?.click();
      task.querySelector("[data-masse]").textContent = "r = " + r + " cm und h = " + h + " cm";
      task.querySelector("[data-rechnung]").innerHTML = result.kurzHtml;
    }
    task.querySelector("[data-neu]").onclick = generate;
    generate();
  }
})();
