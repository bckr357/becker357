"use strict";

const catalog = window.MTGTaskTypes;
const search = document.querySelector("#search");
const topic = document.querySelector("#topic");
const grade = document.querySelector("#grade");
const results = document.querySelector("#results");
const gradeName = key => key === "grundschule" ? "Grundschule" : key.replace("klasse", "Klasse ");

for (const [key, name] of Object.entries(catalog.TOPICS)) topic.add(new Option(name, key));
for (const key of catalog.GRADES) grade.add(new Option(gradeName(key), key));

function append(parent, tag, text = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  parent.append(node);
  return node;
}

function entry(type, def) {
  const [rule, ...examples] = lexikonBeispiele[type];
  const row = append(results, "details");
  append(row, "summary", articleTitles[type] || def.label);
  const article = append(row, "article");
  if (definitions[type]) {
    const glossary = append(article, "dl");
    glossary.className = "glossary";
    for (const [term, meaning] of definitions[type]) {
      append(glossary, "dt", term);
      append(glossary, "dd", meaning);
    }
  }
  append(article, "p", rule);
  if (type === "winkelsaetze") {
    article.append(document.querySelector("#angles").content.cloneNode(true));
  }
  append(article, "strong", examples.length === 1 ? "Beispielaufgabe" : "Beispielaufgaben");
  const list = append(article, "dl");
  for (const [question, answer] of examples) {
    append(list, "dt", question);
    append(list, "dd", answer);
  }
  const links = append(article, "nav");
  const level = grade.value || def.from;
  const video = append(links, "a", "Lernvideos auf YouTube suchen ↗");
  const query = videoTopics[type] || def.label;
  video.href = "https://www.youtube.com/results?" + new URLSearchParams({
    search_query: "Mathe " + query + " " + gradeName(level) + " einfach erklärt",
  });
  video.target = "_blank";
  video.rel = "noopener noreferrer";
  if (catalog.isAvailable(type, "quiz", level)) {
    const quiz = append(links, "a", "Im Quiz üben · " + gradeName(level));
    quiz.className = "quiz";
    quiz.href = "../quiz-auto/index.html?" + new URLSearchParams({
      grade: level === "grundschule" ? "GS" : level.slice(6),
      taskType: type,
    });
  }
}

function normalize(value) {
  return value.toLowerCase().replaceAll("ä", "ae").replaceAll("ö", "oe")
    .replaceAll("ü", "ue").replaceAll("ß", "ss");
}

function render() {
  results.replaceChildren();
  const words = normalize(search.value.trim()).split(/\s+/);
  let count = 0;
  for (const [key, name] of Object.entries(catalog.TOPICS)) {
    if (topic.value && topic.value !== key) continue;
    let heading;
    for (const [type, def] of Object.entries(catalog.definitions)) {
      if (def.topic !== key || !def.modes.length || !lexikonBeispiele[type]) continue;
      if (grade.value && !def.modes.some(mode => catalog.isAvailable(type, mode, grade.value))) continue;
      const terms = normalize([name, def.label, articleTitles[type], videoTopics[type],
        ...(definitions[type] || []).flat(), ...lexikonBeispiele[type].flat()].join(" "));
      if (!words.every(word => terms.includes(word))) continue;
      heading ??= append(results, "h2", name);
      entry(type, def);
      count++;
    }
  }
  document.querySelector("[role=status]").textContent = count === 0
    ? "Keine Treffer. Ändere die Suche oder die Filter."
    : count === 1 ? "1 Aufgabenart" : count + " Aufgabenarten";
  if (count === 1) results.querySelector("details").open = true;
}

for (const control of [search, topic, grade]) control.addEventListener("input", render);
render();
