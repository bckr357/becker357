// Gemeinsame Solver-Anbindung von Geometrie-UI und Customizer.
globalThis.MTGGeometryOutput = (() => {
  const Base = MTGSolverBase;
  const esc = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;");
  function groups(list) {
    const groups = [[], [], [], []];
    for (const g of list)
      groups[g.gegeben ? 1 : g.ziel ? 0 : g.benoetigt ? 2 : 3].push(g);
    return groups;
  }
  function compute(st, solver, input, options, goals) {
    const rechtwinklig = st.dom === "dreieck" && st.typ === "rechtwinklig";
    const typ = st.dom === "dreieck" ? "dreieck" : st.typ;
    if (rechtwinklig) {
      const n = (key) =>
        input[key] === undefined
          ? undefined
          : Base.zahlAus(
              input[key],
              key,
              key === "alpha" || key === "beta" ? "°" : options.einheit?.laenge,
            );
      const c = n("c");
      for (const key of ["a", "b"])
        if (c > 0 && n(key) >= c)
          throw Error(
            "Die Hypotenuse c muss länger als die Kathete " + key + " sein.",
          );
      for (const key of ["alpha", "beta"])
        if (n(key) >= 90)
          throw Error(
            "Gib für " +
              (key === "alpha" ? "α" : "β") +
              " einen spitzen Winkel kleiner als 90° ein.",
          );
    }
    const masse = rechtwinklig ? { ...input, gamma: 90 } : input;
    return solver.berechne(
      typ,
      masse,
      goals?.length ? { ...options, loesungFuer: goals } : options,
    );
  }
  function sequence(sections) {
    const list = [];
    let intro = [];
    for (const section of sections) {
      for (const el of section.elemente) {
        if (el.typ === "text") {
          intro.push(el);
          continue;
        }
        list.push({ title: section.titel, el, intro });
        intro = [];
      }
    }
    return list;
  }
  function stepList(l) {
    const sizes = new Map(
      [...l.groessen, ...l.zwischenwerte].map((g) => [g.schluessel, g]),
    );
    return sequence(l.schritte).map((step) => {
      const g = sizes.get(step.el.schluessel);
      const satz = l.saetze?.[step.el.schluessel];
      const name = g?.bezeichnung || step.title;
      return {
        ...step,
        brief: step.el.kurz,
        g,
        label: satz ? name + " - " + esc(satz) : name,
      };
    });
  }
  function math(l, elements) {
    return Base.schritteZuHtml(
      l.typ,
      l.bezeichnung,
      {},
      [{ titel: "", elemente: elements }],
      { einheit: l.einheit, formelsatz: "tex", given: false },
    );
  }
  const beideFlaechenziele = "__flaecheninhaltUndUmfang";
  const flaechenThema = { ziel: beideFlaechenziele };
  const dreieckThemen = {
    rechtwinklig: {
      "Satz des Pythagoras": { ziel: "c", varianten: [["a", "b"]] },
      "Sinus, Kosinus, Tangens": {
        ziel: "alpha",
        varianten: [
          ["a", "c"],
          ["b", "c"],
          ["a", "b"],
        ],
      },
      "Flächeninhalt und Umfang": flaechenThema,
    },
    dreieck: {
      Sinussatz: {
        ziel: "b",
        varianten: [["a", "alpha", "beta"]],
        vorlagenZiel: "gamma",
      },
      Kosinussatz: {
        ziel: "c",
        varianten: [["a", "b", "gamma"]],
        vorlagenZiel: "c",
      },
      "Flächeninhalt und Umfang": flaechenThema,
    },
  };
  function labelEvents(offsets, update, enabled = () => true) {
    let drag = null;
    const editableLabel = (e) =>
      enabled() ? e.target.closest("[data-label]") : null;
    const handlers = {};
    handlers.pointerdown = (e) => {
      const node = editableLabel(e);
      if (!node || drag || e.button !== 0) return;
      const id = node.dataset.label;
      const inverse = node.parentNode.getScreenCTM().inverse();
      const start = new DOMPoint(e.clientX, e.clientY).matrixTransform(inverse);
      drag = {
        node,
        id,
        inverse,
        start,
        pointer: e.pointerId,
        initial: offsets()[id] || { x: 0, y: 0 },
      };
      node.setPointerCapture(e.pointerId);
      e.preventDefault();
    };
    handlers.pointermove = (e) => {
      if (!drag || drag.pointer !== e.pointerId) return;
      const { node, initial, start, inverse } = drag;
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(inverse);
      const x = initial.x + p.x - start.x,
        y = initial.y + p.y - start.y;
      if (!drag.offset && Math.hypot(x - initial.x, y - initial.y) < 1) return;
      drag.offset = {
        x: Math.round(x * 10) / 10,
        y: Math.round(y * 10) / 10,
      };
      node.setAttribute("transform", `translate(${x} ${y})`);
    };
    handlers.pointerup =
      handlers.lostpointercapture =
      handlers.pointercancel =
        (e) => {
          if (!drag || drag.pointer !== e.pointerId) return;
          const { id, offset, node, initial } = drag;
          drag = null;
          if (!offset) return;
          if (e.type === "pointerup" && node.isConnected) {
            update(id, offset);
          } else if (node.isConnected) {
            node.setAttribute(
              "transform",
              "translate(" + initial.x + " " + initial.y + ")",
            );
          }
        };
    handlers.dblclick = (e) => {
      const id = editableLabel(e)?.dataset.label;
      if (id && offsets()[id]) {
        update(id, null);
      }
    };
    return handlers;
  }
  return {
    labelEvents,
    beideFlaechenziele,
    flaechenThema,
    dreieckThemen,
    compute,
    sequence,
    stepList,
    math,
    groups,
    esc,
  };
})();
