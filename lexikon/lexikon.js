"use strict";

const catalog = window.MTGTaskTypes;
const codec = window.MTGShareLinkModule.createCodec(
  window.MTGShareLinkTypeRegistry,
);
const search = document.querySelector("#search");
const topic = document.querySelector("#topic");
const grade = document.querySelector("#grade");
const results = document.querySelector("#results");
const gradeName = (key) => key.replace("klasse", "Klasse ");
const topics = Object.entries(catalog.TOPICS).filter(
  ([key]) => key !== "grundschule",
);

for (const [key, name] of topics) topic.add(new Option(name, key));
for (const key of catalog.GRADES) {
  if (key !== "grundschule") grade.add(new Option(gradeName(key), key));
}

function append(parent, tag, text = "") {
  const node = document.createElement(tag);
  // Wie im Generator bis Klasse 7 den Malpunkt vor einer Variablen zeigen.
  const withDot =
    grade.value && Number(grade.value.slice(6)) <= 7 && text.includes("$");
  node.textContent = withDot
    ? text.replace(/\$[^$]+\$/g, (formula) =>
        formula
          .replace(/(\d)(?=[abxyk]\b|\()/g, "$1\\cdot ")
          .replace(/\b([ab])([abcxy])\b/g, "$1\\cdot $2")
          .replace(/(\b[abxy])(?=\()/g, "$1\\cdot ")
          .replace(/\)x\b/g, ")\\cdot x"),
      )
    : text;
  parent.append(node);
  return node;
}

function disclosure(parent, title, className, open) {
  const row = append(parent, "details");
  row.className = className;
  append(row, "summary", title);
  row.open = open;
  return row;
}

function links(parent, video, types, level, title, part) {
  const eligible = types.filter((type) =>
    catalog.isAvailable(type, "quiz", level),
  );
  if (!video && !eligible.length) return;
  const nav = append(parent, "nav");
  if (video) {
    const link = append(nav, "a", "Lernvideos auf YouTube ↗");
    link.href =
      "https://www.youtube.com/results?" +
      new URLSearchParams({
        search_query:
          "Mathe " + video + " " + gradeName(level) + " einfach erklärt",
      });
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }
  if (eligible.length) {
    let label = "Im Quiz üben";
    if (eligible.length > 1) label = "Gemischtes Quiz";
    else if (!part || part.mixed)
      label = "Quiz gemischt · " + catalog.definitions[eligible[0]].label;
    const quiz = append(nav, "a", label + " · " + gradeName(level));
    quiz.className = "quiz";
    quiz.title = eligible
      .map((type) => catalog.definitions[type].label)
      .join(", ");
    const url = new URL("../quiz-auto/index.html", location.href);
    const number = Number(level.slice(6));
    if (eligible.length === 1) {
      url.search = new URLSearchParams({
        grade: number,
        taskType: eligible[0],
      });
      if (part?.variant) url.searchParams.set("variant", part.variant);
      quiz.href = url.href;
    } else {
      quiz.href = codec.write(url.href, {
        grade: number,
        types: eligible,
      }).href;
    }
  }
  nav.setAttribute("aria-label", title);
}

function relatedLinks(article, part) {
  const targets = (relatedSections[part.type] || []).filter((id) => {
    const target = catalog.definitions[id];
    return (
      !grade.value ||
      target.modes.some((mode) => catalog.isAvailable(id, mode, grade.value))
    );
  });
  if (!targets.length) return;
  const list = append(article, "ul");
  list.className = "related-links";
  for (const id of targets) {
    const link = append(
      append(list, "li"),
      "a",
      "Zum Abschnitt „" + catalog.definitions[id].label + "“ →",
    );
    link.className = "related";
    link.href = "#" + id;
  }
}

function openSection() {
  const id = location.hash.slice(1);
  if (!Object.hasOwn(catalog.definitions, id)) return;
  if (!document.getElementById(id)) {
    search.value = "";
    topic.value = "";
    render();
  }
  const target = document.getElementById(id);
  if (!target) return;
  for (let row = target; row; row = row.parentElement.closest("details"))
    row.open = true;
  target.querySelector("summary").focus({ preventScroll: true });
  requestAnimationFrame(() => target.scrollIntoView({ block: "start" }));
}

// Dritter Eintrag eines Beispiel- oder Begriffspaars ist die optionale Mindestklasse.
function visibleRows(rows = []) {
  return rows.filter(
    ([, , from = 5]) => !grade.value || from <= Number(grade.value.slice(6)),
  );
}

function visibleUnits() {
  return einheitenTabellen.filter(
    (group) => !grade.value || group.from <= Number(grade.value.slice(6)),
  );
}

function unitTables(article) {
  const grid = append(article, "div");
  grid.className = "units";
  for (const group of visibleUnits()) {
    const table = append(grid, "table");
    const caption = append(table, "caption", group.title);
    append(caption, "small", group.names.split(" ").join(" · "));
    const body = append(table, "tbody");
    for (const [from, factor, to] of group.rows) {
      const tr = append(body, "tr");
      append(tr, "td", tex`$1\,\text{${from}}$`);
      append(tr, "td", "$=$");
      append(
        tr,
        "td",
        tex`$${factor === 1000 ? "1\\,000" : factor}\,\text{${to}}$`,
      );
    }
  }
}

function exampleList(article, examples) {
  const list = append(article, "dl");
  list.className = "examples";
  for (const [question, answer] of examples) {
    append(list, "dt", question);
    append(list, "dd", answer);
  }
}

function content(row, hint, examples, diagram, title) {
  const article = append(row, "article");
  // Die statistischen Kenngrößen beziehen sich auf die gemeinsame Datenreihe.
  if (title === "Statistik") exampleList(article, examples);
  if (begriffe[title]) {
    const glossary = append(article, "dl");
    glossary.className = "terms";
    for (const [term, meaning] of visibleRows(begriffe[title])) {
      append(glossary, "dt", term);
      append(glossary, "dd", meaning);
    }
  }
  if (title === "Einheiten") unitTables(article);
  if (hint) append(article, "p", hint);
  if (diagram !== undefined) {
    const figure = append(article, "div");
    figure.className = "angles";
    figure.append(
      document
        .querySelector("#angles")
        .content.querySelectorAll("svg")
        [diagram].cloneNode(true),
    );
  }
  if (examples.length && title !== "Statistik") exampleList(article, examples);
  row.addEventListener("toggle", () => {
    if (!row.open || !row.isConnected || article.dataset.rendered) return;
    MathJax.typeset([article]);
    article.dataset.rendered = "true";
  });
  return article;
}

function normalize(value) {
  return value
    .toLowerCase()
    .replaceAll("ä", "ae")
    .replaceAll("ö", "oe")
    .replaceAll("ü", "ue")
    .replaceAll("ß", "ss");
}

function matches(item, part, area, words) {
  const def = catalog.definitions[part.type];
  if (
    !def.modes.length ||
    (grade.value &&
      !def.modes.some((mode) =>
        catalog.isAvailable(part.type, mode, grade.value),
      ))
  )
    return false;
  const units =
    part.type === "einheiten"
      ? visibleUnits().flatMap((group) => [
          group.title,
          group.names,
          ...group.rows.flat(),
        ])
      : [];
  const terms = normalize(
    [
      item.title,
      item.hint,
      item.video,
      ...(item.common || []).flat(),
      ...visibleRows(begriffe[item.title]).flatMap(([term, meaning]) => [
        term,
        meaning,
      ]),
      ...units,
      def.label,
      part.title,
      part.video || "",
      part.hint,
      ...part.examples.flatMap(([question, answer]) => [question, answer]),
    ]
      .join(" ")
      .replace(/\\[a-z]+|[{}$&]/gi, " "),
  );
  return (
    words.every((word) => terms.includes(word)) ||
    words.join(" ") === normalize(area)
  );
}

function showTopic(group, item, parts, searching) {
  const nested = item.parts.length > 1;
  const row = disclosure(group, item.title, "subject", searching);
  if (nested) {
    const shared = content(
      row,
      item.hint,
      item.common || [],
      undefined,
      item.title,
    );
    const quizTypes = item.quiz || [];
    const level =
      grade.value ||
      catalog.GRADES.findLast((key) =>
        item.parts.some((part) => catalog.definitions[part.type].from === key),
      );
    links(shared, item.video, quizTypes, level, item.title);
  }
  for (const part of parts) {
    const leaf = nested
      ? disclosure(row, part.title, "part", searching && parts.length === 1)
      : row;
    leaf.dataset.type = part.type;
    if (item.parts.filter((other) => other.type === part.type).length === 1)
      leaf.id = part.type;
    const article = content(
      leaf,
      part.hint,
      part.examples,
      part.diagram,
      nested ? undefined : item.title,
    );
    links(
      article,
      part.video,
      part.quiz,
      grade.value || catalog.definitions[part.type].from,
      part.title,
      part,
    );
    relatedLinks(article, part);
  }
}

function render() {
  MathJax.typesetClear([results]);
  results.replaceChildren();
  const query = normalize(search.value.trim());
  const words = query.split(/\s+/);
  let count = 0;
  for (const [key, name] of topics) {
    if (topic.value && topic.value !== key) continue;
    let group;
    for (const item of lexikonTopics) {
      if (catalog.definitions[item.parts[0].type].topic !== key) continue;
      const parts = item.parts
        .map((part) => ({ ...part, examples: visibleRows(part.examples) }))
        .filter((part) => matches(item, part, name, words));
      if (!parts.length) continue;
      group ??= disclosure(results, name, "topic", !!(topic.value || query));
      showTopic(group, item, parts, !!query);
      count++;
    }
  }
  document.querySelector("[role=status]").textContent =
    count === 0
      ? "Keine Treffer. Ändere die Suche oder die Filter."
      : count === 1
        ? "1 Thema"
        : count + " Themen";
}

MathJax.startup.promise.then(() => {
  for (const control of [search, topic, grade])
    control.addEventListener("input", () => {
      if (location.hash)
        history.replaceState(null, "", location.href.split("#")[0]);
      render();
    });
  window.addEventListener("hashchange", openSection);
  results.addEventListener("click", (event) => {
    if (
      event.target.matches("a.related") &&
      event.target.hash === location.hash
    )
      openSection();
  });
  render();
  openSection();
});
