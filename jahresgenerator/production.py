"""Lokale Serienproduktion mit dem bestehenden Arbeitsblatt-Export."""
import asyncio
import json
import re
from base64 import b64encode
from collections import Counter
from datetime import datetime
from html import escape
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import parse_qs, unquote, urlencode, urlsplit

from playwright.async_api import Error as PlaywrightError, async_playwright

ROOT = Path(__file__).resolve().parent
UI = (ROOT / "index.html").as_uri()
PUBLIC_GENERATOR = "https://becker357.de/generator/"
PUBLIC_QUIZ = "https://becker357.de/quiz-auto/"
PROJECT_PATH_FILE = ROOT / "projektpfad.txt"
CATALOG_FILES = ("generator/task-types.js", "js/modules/share-link.js")
MAX_SHEET_ATTEMPTS = 5
OVERFLOW_SUFFIX = "__WARNUNG__"
DETAIL_FILE = "Detailansicht.html"
MATRIX_FILE = "Jahresmatrix.html"
PRACTICE_FOLDER = "Uebungssammlung"
PRACTICE_INDEX = "Links.html"


def marked_path(path):
    return path.with_stem(path.stem.removesuffix(OVERFLOW_SUFFIX) + OVERFLOW_SUFFIX)


class SheetTooLong(ValueError):
    pass


def check_pdf_length(data):
    # Nur für die unmittelbar von Chromium erzeugten PDFs. Seitenobjekte
    # gegen den Seitenbaum prüfen, bei unbekanntem Format nichts freigeben.
    pages = len(re.findall(rb"/Type\s*/Page\b", data))
    counts = re.findall(rb"/Type\s*/Pages\b[^<>]*?/Count\s+(\d+)", data)
    if not pages or not counts or pages != max(map(int, counts)):
        raise ValueError("PDF-Seitenzahl nicht eindeutig ermittelbar.")
    if pages > 2:
        raise SheetTooLong(f"{pages} PDF-Seiten statt höchstens zwei")


def write_file(path, data):
    with TemporaryDirectory(dir=path.parent) as temp:
        staged = Path(temp) / "output"
        staged.write_bytes(data)
        staged.replace(path)


PRINT_REDUCTIONS = (
    (4, {"prozentrechnung"}),
    (5, {"schriftliche_addition_subtraktion", "schriftliche_multiplikation_division"}),
)


def print_omissions(job, index, attempt):
    config = job["config"]
    planned = job["pages"][index]
    required = set(config["standard"])
    for group in config.get("groups", []):
        if group["exact"]:
            required.update(group["types"])
    required.difference_update(job["currentTypes"])
    removed = []
    for first_attempt, candidates in PRINT_REDUCTIONS:
        if attempt < first_attempt or len(planned) <= len(removed) + 1:
            break
        match = next((k for k in planned if k in required and k in candidates), None)
        if match:
            removed.append(match)
    return removed


def check(doc, job, index, removed=None):
    c = job["config"]
    meta = doc["metadata"]
    tasks = doc["tasks"]
    actual = Counter(t["aufgabentyp"] for t in tasks)
    planned = set(job["pages"][index])
    current = set(job["currentTypes"])
    fixed = planned.intersection(c["standard"]) - current
    selected = set(meta["types"])
    omitted = planned - selected
    expected = removed if removed is not None else meta.get("omittedForPrint", [])
    valid_reduction = any(omitted == set(print_omissions(job, index, attempt))
                          for attempt, _ in PRINT_REDUCTIONS)
    # Bereits gespeicherte Blätter mit bis zu drei entfallenen Wechseltypen bleiben lesbar.
    legacy = removed is None and len(omitted) <= 3 and not omitted & fixed
    if (omitted != set(expected) or (omitted and not (valid_reduction or legacy))
            or selected - planned or not selected
            or len(tasks) != c["count"] - len(omitted)
            or set(actual) - selected or meta["grade"] != c["grade"]
            or meta["taskMode"] != c["mode"]
            or any(not t.get("aufgabe") or "loesung" not in t for t in tasks)):
        raise ValueError("JSON stimmt nicht mit der Planung überein.")
    if not (fixed - omitted).issubset(actual):
        raise ValueError("Standardaufgaben fehlen. Gewichte oder Aufgabenanzahl anpassen.")
    for group in c.get("groups", []):
        types = set(group["types"]) - current
        hits = sum(actual[k] for k in types)
        if hits > 1 or (group["exact"] and types and hits != (0 if valid_reduction and types & omitted else 1)):
            raise ValueError(f'Gruppenregel für „{group["name"]}“ verletzt.')
    return actual


async def open_generator(page, job, index):
    url = job["urls"][index]
    if url.split("?")[0] != PUBLIC_GENERATOR or urlsplit(url).fragment:
        raise ValueError("Ungültiger Generator-Link.")
    local_url = job["generator_url"] + "?" + urlsplit(url).query
    await page.goto(local_url, wait_until="domcontentloaded", timeout=45000)
    await page.wait_for_selector("#app[data-v-app]", state="attached")


async def generate(page, job, index, removed):
    await open_generator(page, job, index)
    # Vue stellt dieselben Aktionen wie die beiden Schaltflächen bereit.
    await asyncio.wait_for(page.evaluate("""async ({removed, count}) => {
        const app = document.querySelector('#app')._vnode.component.proxy;
        if (removed.length) {
            app.selectedTypes = app.selectedTypes.filter(k => !removed.includes(k));
            app.taskCount = count - removed.length;
            await app.$nextTick();
        }
        await app.generateWorksheet();
        if (!app.tasks.length) throw Error('Keine Aufgaben erzeugt');
        app.exportWorksheetJSON();
    }""", {"removed": removed, "count": job["config"]["count"]}), 45)


async def export_page(page, job, index, removed):
    async with page.expect_download(timeout=60000) as event:
        await generate(page, job, index, removed)
    data = (await (await event.value).path()).read_bytes()
    doc = json.loads(data)
    counts = check(doc, job, index, removed)
    if removed:
        doc["metadata"]["omittedForPrint"] = removed
    doc["pageUrl"] = public_generator_url(page.url if removed else doc["pageUrl"])
    data = json.dumps(doc, ensure_ascii=False, indent=2).encode()
    return data, counts


def pdf_path(path):
    return path.with_suffix(".pdf")


def solution_path(path):
    return path.with_name(path.stem + "_Loesungen.pdf")


def practice_path(path):
    return path.with_stem(path.stem.removesuffix(OVERFLOW_SUFFIX) + "_Uebung")


def week_folder(folder, config, number):
    name = (config.get("foldername", "{Nr}").strip()
            .replace("{Klasse}", f'{config["grade"]:02d}').replace("{Nr}", f"{number:02d}"))
    if (not re.fullmatch(r"[\w .()-]+", name) or name.endswith((".", " "))
            or re.fullmatch(r"CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9]", name.split(".")[0], re.I)
            or name.casefold() in {"config.json", "urls.txt", "links.txt",
                                   DETAIL_FILE.casefold(), MATRIX_FILE.casefold(), PRACTICE_FOLDER.casefold()}):
        raise ValueError("Ungültiger Unterordnername. Erlaubt sind Buchstaben, Ziffern, Leerzeichen, Punkt, Klammern und Bindestrich.")
    directory = folder / name
    if directory.resolve().parent != folder.resolve():
        raise ValueError("Ungültiger Unterordner.")
    return directory


def public_generator_url(url):
    query = urlsplit(url).query
    return PUBLIC_GENERATOR + "?" + query if query else ""


def quiz_url(url):
    params = parse_qs(urlsplit(url).query)
    # Wie Quiz-Auto nur die Stufe und den unveränderten Typencode übernehmen.
    query = {}
    mode = params.get("m", [""])[0]
    if len(mode) >= 4:
        query["m"] = mode[0] + "o22"
    if "t" in params:
        query["t"] = params["t"][0]
    return PUBLIC_QUIZ + "?" + urlencode(query)


def week_path(folder, config, number):
    stem = (config["filename"].strip().replace("{Klasse}", f'{config["grade"]:02d}')
            .replace("{Nr}", f"{number:02d}"))
    if not re.fullmatch(r"[\w .()-]+", stem) or stem.lower() == "config":
        raise ValueError("Ungültiger Dateiname.")
    path = week_folder(folder, config, number) / (stem + ".json")
    return marked_path(path) if not path.exists() and marked_path(path).exists() else path


def sheet_url(path, planned):
    if path.is_file() and not path.is_symlink():
        try:
            doc = json.loads(path.read_bytes())
            if not planned or doc["metadata"].get("omittedForPrint"):
                return public_generator_url(doc.get("pageUrl") or planned)
        except (ValueError, KeyError, TypeError, AttributeError, OSError):
            pass
    return public_generator_url(planned)


def class_folder(base, grade):
    folder = base / f"Klasse {grade}"
    if folder.resolve().parent != base.resolve():
        raise ValueError("Ungültiger Klassenordner.")
    return folder


def read_generator_links(path):
    content = path.read_text(encoding="utf-8-sig")
    return [match[1] for match in re.finditer(r"^Nummer \d+\nGenerator: (\S+)\nQuiz-Auto: \S+$", content, re.M)]


def weeks(base, labels=None):
    classes = []
    if not base:
        return classes
    direct = (base / "config.json").is_file()
    grades = [json.loads((base / "config.json").read_bytes())["grade"]] if direct else range(5, 11)
    for grade in grades:
        folder = base if direct else class_folder(base, grade)
        if not (folder / "config.json").is_file():
            continue
        entry = {"grade": grade, "rows": []}
        classes.append(entry)
        try:
            config = json.loads((folder / "config.json").read_bytes())
            if config["grade"] != grade or not 1 <= config["sheets"] <= 300:
                raise ValueError("Ungültige Klassenplanung.")
            links = folder / "URLs.txt"
            urls = read_generator_links(links) if links.is_file() else []
            for i in range(config["sheets"]):
                path = week_path(folder, config, i+1)
                pdf = pdf_path(path)
                solution = solution_path(path)
                practice = practice_path(path)
                if not practice.exists() and marked_path(practice).exists():
                    practice = marked_path(practice)
                exercise_pdf = pdf_path(practice)
                url = sheet_url(path, urls[i] if i < len(urls) else "")
                entry["rows"].append(dict(
                    number=i+1, name=path.name,
                    json=path.as_uri() if path.is_file() and not path.is_symlink() else None,
                    pdf=pdf.as_uri() if pdf.is_file() and pdf.resolve().is_relative_to(folder.resolve()) else None,
                    solution=solution.as_uri() if solution.is_file() and not solution.is_symlink() else None,
                    practice=exercise_pdf.as_uri() if exercise_pdf.is_file() and not exercise_pdf.is_symlink() else None,
                    practiceGenerator=sheet_url(practice, "") or url or None,
                    generator=url or None,
                    quiz=quiz_url(url) if url else None,
                ))
                if labels is not None and entry["rows"][-1]["json"]:
                    try:
                        doc = json.loads(path.read_bytes())
                        counts = Counter(task["aufgabentyp"] for task in doc["tasks"])
                        planned = dict.fromkeys(doc["metadata"]["types"] + doc["metadata"].get("omittedForPrint", []))
                        entry["rows"][-1].update(
                            tasks=sum(counts.values()), types=len(counts),
                            included=", ".join(f"{n} × {labels.get(key, key)}" for key, n in counts.items()),
                            omitted=", ".join(labels.get(key, key) for key in planned if key not in counts),
                        )
                    except (OSError, ValueError, KeyError, TypeError):
                        pass
        except (OSError, ValueError, KeyError, TypeError, AttributeError) as exc:
            entry["error"] = str(exc)
    return classes


def write_overview(path, title, classes, columns, *, compact=False):
    root = path.parent.as_uri().rstrip("/") + "/"

    def cell(url, label):
        if not url:
            return "–"
        href = url.removeprefix(root)
        return f'<a href="{escape(href, quote=True)}">{escape(label)}</a>'

    sections = []
    for entry in classes:
        sections.append(f'<section><h2>Klasse {escape(str(entry["grade"]))}</h2>')
        if entry.get("error"):
            sections.append(f'<p>{escape(entry["error"])}</p></section>')
            continue
        headings = "".join(f'<th scope="col">{escape(label)}</th>' for _, label in columns)
        sections.append(f'<table><thead><tr><th scope="col">Nummer</th>{headings}</tr></thead><tbody>')
        for row in entry["rows"]:
            cells = []
            for key, label in columns:
                value = row.get(key)
                if key in {"tasks", "types", "included", "omitted"}:
                    rendered = "–" if value in (None, "") else escape(str(value))
                else:
                    rendered = cell(value, row["name"] if key == "json" else label)
                cells.append(f'<td data-column="{key}">{rendered}</td>')
            sections.append(f'<tr><th scope="row">{row["number"]:02d}</th>{"".join(cells)}</tr>')
        sections.append("</tbody></table></section>")

    max_width = "42rem" if compact else "90rem"
    compact_style = ""
    font_license = ""
    if compact:
        fonts = ROOT.parent / "css" / "fonts" / "reddit-sans"
        font_data = b64encode((fonts / "RedditSans-Variable.woff2").read_bytes()).decode("ascii")
        font_license = '<!--\n' + (fonts / "OFL.txt").read_text(encoding="utf-8") + '\n-->'
        compact_style = f"""
@font-face {{
  font-family: "Reddit Sans";
  src: url("data:font/woff2;base64,{font_data}") format("woff2");
  font-weight: 200 900;
  font-display: swap;
}}
html {{ background: #f1f5f9; color: #1e293b; }}
body {{ font: 16px/1.3 "Reddit Sans", system-ui, sans-serif; margin-block: 1.25rem; }}
h1 {{ font-size: clamp(1.6rem, 5vw, 2rem); margin: 0 0 .75rem; }}
section {{ background: white; border: 1px solid #cbd5e1; border-radius: 12px; }}
h2 {{ font-size: 1.125rem; margin: 0; padding: .55rem 1rem; }}
thead {{ background: #e2e8f0; }}
th, td {{ text-align: center; padding: .2rem .25rem; }}
thead th {{ padding-block: .45rem; }}
thead th:nth-child(3), [data-column="generator"] a {{ white-space: nowrap; }}
tbody th {{ font-variant-numeric: tabular-nums; }}
tbody tr:nth-child(even) {{ background: #f8fafc; }}
tbody tr:hover {{ background: #ecfdf5; }}
tbody tr:last-child > * {{ border-bottom: 0; }}
a {{
  display: inline-block;
  padding: .2rem .45rem;
  color: #166534;
  font-weight: 650;
  border-radius: 8px;
  text-underline-offset: .15em;
}}
a:hover {{ background: #dcfce7; }}
a:focus-visible {{ outline: 2px solid currentColor; outline-offset: 2px; }}
[data-column="practice"] a {{ background: #dcfce7; }}
[data-column="practice"] a:hover {{ background: #bbf7d0; }}
@media (max-width: 30rem) {{
  body {{ padding-inline: .35rem; }}
  table {{ font-size: clamp(.75rem, 3.6vw, .95rem); }}
  th, td, a {{ padding-inline: .15rem; }}
}}
"""
    content = f"""<!doctype html>
<html lang="de"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(title)}</title>
{font_license}
<style>
body {{ font: 16px system-ui, sans-serif; margin: 2rem auto; padding: 0 1rem; max-width: {max_width}; }}
section {{ overflow-x: auto; margin-bottom: 2rem; }}
table {{ border-collapse: collapse; width: 100%; }}
th, td {{ text-align: left; padding: .65rem; border-bottom: 1px solid #d6e0e9; }}
thead {{ background: #edf3fa; }}
a {{ color: #00685e; }}
{compact_style}
</style></head><body><main><h1>{escape(title)}</h1>
{''.join(sections)}
</main>{'<script src="../collection-frame.js"></script>' if path.name == PRACTICE_INDEX else ''}</body></html>
"""
    write_file(path, content.encode())


def save_overviews(base, practice, labels):
    classes = weeks(base, labels)
    write_overview(base / DETAIL_FILE, "Detailansicht", classes,
                   [("json", "JSON-Datei"), ("pdf", "Aufgaben-PDF"), ("solution", "Lösungs-PDF"),
                    ("practice", "Übung mit Lösung"), ("generator", "Generator"), ("quiz", "Quiz-Auto"),
                    ("tasks", "Aufgaben"), ("types", "Typen"),
                    ("included", "Enthaltene Aufgaben"), ("omitted", "Geplante, entfallene Typen")])
    if practice:
        collection = base / PRACTICE_FOLDER
        if collection.resolve().parent != base.resolve():
            raise ValueError("Ungültiger Ordner für die Uebungssammlung.")
        collection.mkdir(exist_ok=True)
        exercises = []
        for entry in classes:
            grade = entry["grade"]
            if entry.get("error"):
                continue
            config = json.loads((base / "config.json").read_bytes())
            rows = []
            for row in entry["rows"]:
                practice_pdf = None
                if row["practice"]:
                    filename = unquote(urlsplit(row["practice"]).path.rsplit("/", 1)[-1])
                    source = week_folder(base, config, row["number"]) / filename
                    target = collection / filename
                    write_file(target, source.read_bytes())
                    practice_pdf = target.as_uri()
                generator = row["practiceGenerator"]
                rows.append(dict(number=row["number"], practice=practice_pdf, generator=generator,
                                 quiz=quiz_url(generator) if generator else None))
            exercises.append(dict(grade=grade, rows=rows))
        write_overview(collection / PRACTICE_INDEX, "Uebungssammlung", exercises,
                       [("practice", "PDF mit Lösung"), ("generator", "Online-Arbeitsblatt"),
                        ("quiz", "Quiz")], compact=True)


def save_links(folder, job):
    urls = []
    for number, planned in enumerate(job["urls"], 1):
        path = week_path(folder, job["config"], number)
        path.parent.mkdir(exist_ok=True)
        generator = sheet_url(path, planned)
        quiz = quiz_url(generator)
        urls.append(f"Nummer {number:02d}\nGenerator: {generator}\nQuiz-Auto: {quiz}")
        content = f"Generator\n{generator}\n\nQuiz-Auto\n{quiz}\n"
        links = path.parent / "Links.txt"
        if not links.exists() or links.read_bytes() != content.encode():
            write_file(links, content.encode())
    write_file(folder / "URLs.txt", ("\n\n".join(urls) + "\n").encode())


def save_pdf(path, data, solution):
    for target, content in ((pdf_path(path), data), (solution_path(path), solution)):
        if content:
            write_file(target, content)
        elif target.exists():
            backup = path.parent / "Sicherungen"
            backup.mkdir(exist_ok=True)
            target.rename(backup / (datetime.now().strftime("%Y%m%d-%H%M%S-%f-") + target.name))


async def launch_pdf_browser(pw):
    # Möglichst dieselbe Druck-Engine wie beim manuellen Chrome-Export nutzen.
    try:
        return await pw.chromium.launch(channel="chrome")
    except PlaywrightError:
        return await pw.chromium.launch(executable_path=pw.chromium.executable_path)


async def print_worksheet(page, **options):
    data = await page.pdf(tagged=True, **options)
    # Skia hinterlegt für kopierbaren Text eine Unicode-Zuordnung je Schrift.
    if b"/ToUnicode" not in data:
        raise ValueError("PDF ohne Textzuordnung. Druckdatei wurde nicht gespeichert.")
    return data


async def render_pdf(page, job, index, path, existing):
    c = job["config"]
    layout = c["format"] if c["pdfFormat"] == "auto" else c["pdfFormat"]
    if job["practice"]:
        layout = "1"
    if existing:
        await open_generator(page, job, index)
    await page.emulate_media(media="print")
    try:
        # Filter können Chromium zwingen, ganze Druckbereiche zu rastern.
        await page.add_style_tag(content="""@media print {
            .cookie-notice { display: none !important }
            html, body, #app, .worksheet-view, .worksheet-sheet, .worksheet-sheet * {
                filter: none !important;
                backdrop-filter: none !important;
            }
        }""")
        await asyncio.wait_for(page.evaluate("""async ({raw, copies}) => {
            const app = document.querySelector('#app')._vnode.component.proxy;
            if (raw && !await app.importWorksheetJSON(new File([raw], 'blatt.json')))
                throw Error('JSON-Import fehlgeschlagen');
            app.worksheetA5Pages = copies;
            await app.$nextTick();
            window.prepareWorksheetPrint = async () => {
                await window.MathJax.startup.promise;
                await window.MathJax.typesetPromise([document.querySelector('.worksheet-sheet')]);
                await document.fonts.ready;
                await Promise.all([...document.querySelectorAll('.worksheet-sheet img')].map(img=>img.decode()));
                await new Promise(resolve=>requestAnimationFrame(resolve));
            }
            await window.prepareWorksheetPrint();
        }""", {"raw": path.read_text(encoding="utf8") if existing else None,
               "copies": int(layout)}), 45)
        # @page im Generator bestimmt die Ränder. Keine weiteren Druckerränder.
        options = dict(format="A4", landscape=layout == "2",
                              prefer_css_page_size=True, print_background=True,
                              display_header_footer=False, scale=1,
                              margin=dict.fromkeys(("top","right","bottom","left"), "0mm"))
        if job["practice"]:
            await asyncio.wait_for(page.evaluate("""async () => {
                const app = document.querySelector('#app')._vnode.component.proxy;
                const questions = document.querySelector('.worksheet-sheet').cloneNode(true);
                await app.toggleWorksheetSolutions();
                await window.prepareWorksheetPrint();
                const answers = document.querySelector('.worksheet-sheet');
                answers.style.breakBefore = 'page';
                answers.before(questions);
            }"""), 45)
        data = await print_worksheet(page, **options)
        solution = None
        if job["print_solution"]:
            await asyncio.wait_for(page.evaluate("""async () => {
                const app = document.querySelector('#app')._vnode.component.proxy;
                await app.toggleWorksheetSolutions();
                await window.prepareWorksheetPrint();
            }"""), 45)
            solution = await print_worksheet(page, **options)
        return data, solution
    finally:
        await page.emulate_media(media="screen")


def matrix_rows(job, results):
    results = [result or ({}, ()) for result in results]
    for category, keys in job["matrixGroups"]:
        for key in keys:
            cells = [(counts.get(key, 0), key in omitted) for counts, omitted in results]
            yield job["labels"][key], category, cells


def save_matrix(path, classes):
    sections = []
    for grade, totals, rows in classes:
        sheets = len(totals)
        headings = "".join(f'<th scope="col">{escape(str(label))}</th>'
                           for label in ["Aufgabentyp", "Σ", *range(1, sheets+1)])
        sections.append(f'<section><h2>Klasse {grade}</h2><div class="scroll"><table style="--sheets:{sheets}">'
                        f'<thead><tr>{headings}</tr></thead><tbody>')
        for label, category, cells in rows:
            total = sum(bool(count) for count, _ in cells)
            sections.append(f'<tr class="{escape(category)}"><th scope="row">{escape(label)}</th><td>{total}</td>')
            for count, omitted in cells:
                if omitted:
                    sections.append('<td class="omitted" title="Bei der Druckanpassung entfallen">○</td>')
                elif count:
                    sections.append(f'<td class="hit" title="Anzahl Aufgaben: {count}">●</td>')
                else:
                    sections.append("<td></td>")
            sections.append("</tr>")
        totals_html = "".join(f"<td>{total if total is not None else '–'}</td>" for total in totals)
        sections.append('</tbody><tfoot><tr><th scope="row">Aufgaben insgesamt</th><td></td>'
                        f'{totals_html}</tr></tfoot></table></div></section>')
    matrix_css = (ROOT / "matrix.css").read_text(encoding="utf-8")
    content = """<!doctype html>
<html lang="de"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Jahresmatrix</title>
<style>
body { font: 16px system-ui, sans-serif; margin: 2rem auto; padding: 0 1rem; max-width: 90rem; }
section { margin-bottom: 2rem; }
""" + matrix_css + """</style></head><body><main class="year-matrix">
<h1>Jahresmatrix</h1><p>● Im erzeugten Blatt enthalten · ○ Bei der Druckanpassung entfallen · Σ Anzahl der ausgefüllten Punkte.</p>
""" + "".join(sections) + "</main></body></html>"
    write_file(path, content.encode())


def plan_settings(config):
    return {k:v for k,v in config.items() if k not in ("pdf","pdfFormat")
            and (k not in ("groups", "startNumbers") or v)}


def prepare(folder, job):
    c = job["config"]
    folder.mkdir(exist_ok=True)
    names = job["names"]
    for name in names:
        if (not re.fullmatch(r"[\w .()-]+\.json", name) or name.lower() == "config.json"
                or name.split(".")[0].upper() in {"CON","PRN","NUL","AUX",*(f"{x}{i}" for x in ("LPT","COM") for i in range(10))}):
            raise ValueError("Ungültiger Dateiname. Buchstaben, Ziffern, Leerzeichen, Punkt, Klammern und Bindestrich verwenden.")
    if len(set(map(str.lower, names))) != len(names):
        raise ValueError("Der Dateiname braucht {Nr}.")
    config = folder / "config.json"
    links = folder / "URLs.txt"
    directories = [week_folder(folder, c, i).name.casefold() for i in range(1, len(names)+1)]
    if len(set(directories)) != len(directories):
        raise ValueError("Der Unterordnername braucht {Nr}.")
    if config.exists():
        saved_urls = None
        if links.exists():
            saved_urls = read_generator_links(links)
        expected_urls = [sheet_url(week_path(folder, c, i), url)
                         for i, url in enumerate(job["urls"], 1)]
        links_match = saved_urls is None or (
            len(saved_urls) == len(expected_urls)
            and all(saved in (planned, actual) for saved, planned, actual
                    in zip(saved_urls, job["urls"], expected_urls))
        )
        if plan_settings(json.loads(config.read_bytes())) != plan_settings(c) or not links_match:
            raise ValueError(f"{folder} enthält eine andere Planung. Gespeicherte config.json laden oder neuen Ausgabeordner wählen.")
    elif any(folder.iterdir()):
        raise ValueError(f"{folder} ist nicht leer. Bitte einen anderen Ausgabeordner wählen.")
    write_file(config, json.dumps(c, ensure_ascii=False, indent=2).encode())
    save_links(folder, job)
    return folder


async def create_sheet(page, job, i, path, action, report, done, total, stopped, failures):
    folder = path.parent
    pdf = job["print_tasks"] or job["print_solution"]
    limit = MAX_SHEET_ATTEMPTS if pdf and not job["practice"] else 3
    reason = ""
    target = path.with_stem(path.stem.removesuffix(OVERFLOW_SUFFIX))
    overflows = 0
    for attempt in range(1, limit+1):
        removed = print_omissions(job, i, overflows + 1)
        count = job["config"]["count"] - len(removed)
        await report(done, total, f"{folder.parent.name} · {folder.name} · {job['label']} · {reason}Versuch {attempt}/{limit} · {count} Aufgaben")
        try:
            data, counts = await export_page(page, job, i, removed)
            # Beide Dateien erst nach Prüfung des vollständigen Drucklayouts freigeben.
            if pdf:
                document, solution = await render_pdf(page, job, i, path, False)
                try:
                    if not job["practice"]:
                        check_pdf_length(document)
                except SheetTooLong as exc:
                    overflows += 1
                    if attempt < limit:
                        reason = f"{exc} · "
                        if stopped():
                            break
                        continue
                    target = marked_path(target)
        except Exception as exc:
            reason = ""
            if attempt == limit:
                failures.append(f"{folder.parent.name}/{folder.name}/{path.name} – nach {limit} Versuchen verworfen: {str(exc)[:180]}")
            if stopped():
                break
            continue
        if path.exists():
            if action != "single":
                raise FileExistsError(path)
            backup = folder / "Sicherungen"
            backup.mkdir(exist_ok=True)
            prefix = datetime.now().strftime("%Y%m%d-%H%M%S-%f-")
            if target == path:
                write_file(backup / (prefix+path.name), path.read_bytes())
            else:
                path.rename(backup / (prefix+path.name))
            for previous in (pdf_path(path), solution_path(path)):
                if previous.exists():
                    previous.rename(backup / (prefix+previous.name))
        write_file(target, data)
        if pdf:
            save_pdf(target, document if job["print_tasks"] else None, solution)
        job["names"][i] = target.name
        return counts, removed
    return None


def sheet_jobs(job):
    selected = job["config"]["pdf"]
    yield dict(job, label="Aufgaben", practice=False, print_tasks="tasks" in selected,
               print_solution="solutions" in selected)
    if "practice" in selected:
        names = [practice_path(Path(name)).name for name in job["names"]]
        yield dict(job, names=names, label="Übung", practice=True, urls=job["practiceUrls"],
                   print_tasks=True, print_solution=False)


async def run(browser, base, request, action, number, report, stopped):
    folder = prepare(base, request)
    if action == "links":
        return "URLs und Konfiguration gespeichert."
    page = await browser.new_page()
    await page.add_init_script("Object.defineProperty(window,'showSaveFilePicker',{value:undefined})")
    page.set_default_timeout(15000)
    failures = []
    marked = []
    matrices = []
    done = 0
    series = list(sheet_jobs(request))
    total = sum(len(job["pages"]) for job in series)
    try:
        for job in series:
            pdf = job["print_tasks"] or job["print_solution"]
            results = [None] * len(job["pages"])
            todo = []
            for i, name in enumerate(job["names"]):
                path = week_folder(folder, job["config"], i+1) / name
                variants = [path, marked_path(path)]
                existing_paths = [p for p in variants if p.exists()]
                if existing_paths:
                    if len(existing_paths) > 1:
                        raise ValueError(f"{folder.name}: {name} liegt doppelt vor. Bitte beide Varianten prüfen.")
                    path = existing_paths[0]
                    job["names"][i] = path.name
                if path.exists():
                    try:
                        doc = json.loads(path.read_bytes())
                        results[i] = check(doc, job, i), doc["metadata"].get("omittedForPrint", [])
                    except (ValueError, KeyError, TypeError) as exc:
                        if action != "single" or i+1 != number:
                            failures.append(f"{folder.name}, {name} – vorhandene Datei prüfen oder einzeln neu erzeugen ({exc})")
                if (action == "single" and i+1 == number) or (action == "all" and not path.exists()):
                    todo.append((i, path, False))
                elif action == "all" and pdf and results[i]:
                    todo.append((i, path, True))
                else:
                    done += 1
            for i, path, existing in todo:
                if stopped():
                    break
                if not existing:
                    result = await create_sheet(page, job, i, path, action, report, done, total, stopped, failures)
                    if result is None:
                        done += 1
                        continue
                    results[i] = result
                elif pdf:
                    await report(done, total, f"{folder.name} · Blatt {i+1} · {job['label']} · PDF")
                    try:
                        document, solution = await render_pdf(page, job, i, path, True)
                        if not job["practice"]:
                            check_pdf_length(document)
                        save_pdf(path, document if job["print_tasks"] else None, solution)
                    except SheetTooLong as exc:
                        failures.append(f"{folder.name}, {path.name} – {exc}. Original unverändert. „Einzelblatt neu erzeugen“ oder A4 wählen.")
                    except Exception as exc:
                        failures.append(f"{folder.name}, {path.name} – PDF: {str(exc)[:220]}")
                done += 1
            marked.extend(f"{folder.name}/{week_folder(folder, job['config'], number).name}/{name}"
                          for number, name in enumerate(job["names"], 1)
                          if Path(name).stem.endswith(OVERFLOW_SUFFIX))
            if not job["practice"]:
                save_links(folder, job)
                rows = list(matrix_rows(job, results))
                totals = [sum(result[0].values()) if result is not None else None for result in results]
                matrices.append((job["config"]["grade"], totals, rows))
            if stopped():
                break
        practice = "practice" in request["config"]["pdf"]
        try:
            save_matrix(base / MATRIX_FILE, matrices)
            save_overviews(base, practice, request["labels"])
        except (OSError, ValueError) as exc:
            failures.append(f"HTML-Übersichten oder Uebungssammlung: {exc}")
        if stopped():
            return "Angehalten. Mit derselben Konfiguration fortsetzen." + (" " + " · ".join(failures) if failures else "")
        await report(done, total, "Abgeschlossen")
        note = " Bitte prüfen: " + ", ".join(marked) if marked else ""
        if failures:
            return f"{len(failures)} Fehler. " + " · ".join(failures) + note
        if marked:
            return "Fertig." + note
        return "Fertig. Vorhandene Blätter wurden beibehalten." if action == "all" else "Fertig."
    finally:
        await page.close()



def dialog(name=None):
    import tkinter as tk
    from tkinter import filedialog
    root = tk.Tk()
    root.withdraw()
    root.attributes("-topmost", True)
    try:
        if name:
            return filedialog.asksaveasfilename(parent=root, initialfile=name, defaultextension=Path(name).suffix)
        return filedialog.askdirectory(parent=root, mustexist=True)
    finally:
        root.destroy()


def is_generator_project(path):
    return all((path / name).is_file()
               for name in ("generator/index.html", *CATALOG_FILES))


def choose_project():
    if PROJECT_PATH_FILE.exists():
        saved = Path(PROJECT_PATH_FILE.read_text(encoding="utf-8").strip())
        if saved.is_absolute() and is_generator_project(saved):
            return saved
    elif is_generator_project(ROOT.parent):
        project = ROOT.parent
        PROJECT_PATH_FILE.write_text(str(project), encoding="utf-8")
        return project

    from tkinter import messagebox
    messagebox.showinfo("Jahresgenerator", "Bitte den lokalen Ordner Math-Task-Generator auswählen.")
    while selected := dialog():
        project = Path(selected).resolve()
        if is_generator_project(project):
            PROJECT_PATH_FILE.write_text(str(project), encoding="utf-8")
            return project
        messagebox.showerror("Jahresgenerator", "In diesem Ordner fehlen Dateien des Arbeitsblattgenerators.")
    return None


async def setup(ui, worker, base=None, project=None, settings_dir=ROOT):
    project = ROOT.parent if project is None else project.resolve()
    generator_url = (project / "generator" / "index.html").as_uri()
    stop = asyncio.Event()
    lock = asyncio.Lock()

    def trusted(source):
        if source["frame"] != ui.main_frame or ui.url != UI:
            raise PermissionError("Lokaler Jahresplaner erforderlich")

    def choose(source):
        nonlocal base
        trusted(source)
        path = dialog()
        if path:
            base = Path(path)
        return str(base or "")

    def save(source, name, data):
        trusted(source)
        if name == "URLs.txt":
            path = dialog(name)
            if path:
                write_file(Path(path), data.encode())

    def profile_path(grade):
        return settings_dir / f"{grade}-config.json"

    def profiles(source):
        trusted(source)
        entries = []
        for grade in range(5, 11):
            path = profile_path(grade)
            if not path.is_file():
                continue
            try:
                entries.append(dict(grade=grade, modified=path.stat().st_mtime_ns,
                                    data=path.read_text(encoding="utf-8-sig")))
            except (OSError, UnicodeError) as exc:
                entries.append(dict(grade=grade, modified=0, error=str(exc)))
        return sorted(entries, key=lambda entry: entry["modified"], reverse=True)

    def save_profile(source, config):
        trusted(source)
        grade = config["grade"]
        if type(grade) is not int or grade not in range(5, 11):
            raise ValueError("Ungültige Zielklasse.")
        path = profile_path(grade)
        write_file(path, json.dumps(config, ensure_ascii=False, indent=2).encode())
        return path.name

    async def report(done, total, message):
        await ui.evaluate("""([done,total,message])=>{
            const progress=document.getElementById('progress')
            progress.max=total
            progress.value=done
            document.getElementById('status').textContent=done+' / '+total+'   '+message
        }""", [done,total,message])

    async def start(source, job, action, number):
        trusted(source)
        if lock.locked() or not base:
            raise ValueError("Ausgabeordner fehlt oder Produktion aktiv.")
        job["generator_url"] = generator_url
        async with lock:
            stop.clear()
            return await run(worker, base, job, action, number, report, stop.is_set)

    def list_weeks(source):
        trusted(source)
        detail = base / DETAIL_FILE if base else None
        matrix = base / MATRIX_FILE if base else None
        collection = base / PRACTICE_FOLDER / PRACTICE_INDEX if base else None
        return dict(classes=weeks(base),
                    detail=detail.as_uri() if detail and detail.is_file() else None,
                    matrix=matrix.as_uri() if matrix and matrix.is_file() else None,
                    collection=collection.as_uri() if collection and collection.is_file() else None)

    def matrix_results(source, job):
        trusted(source)
        if not base:
            return []
        config = job["config"]
        folder = base if (base / "config.json").is_file() else class_folder(base, config["grade"])
        try:
            saved = json.loads((folder / "config.json").read_bytes())
        except (OSError, ValueError):
            return []
        if plan_settings(saved) != plan_settings(config):
            return []
        results = []
        for i in range(len(job["pages"])):
            result = None
            try:
                path = week_path(folder, config, i + 1)
                if path.is_file() and not path.is_symlink():
                    doc = json.loads(path.read_bytes())
                    counts = check(doc, job, i)
                    result = dict(count=sum(counts.values()), omitted=doc["metadata"].get("omittedForPrint", []))
            except (OSError, ValueError, KeyError, TypeError):
                pass
            results.append(result)
        return results

    async def open_sheet(source, grade, number, solutions):
        trusted(source)
        if not base or grade not in range(5, 11) or number not in range(1, 301):
            raise ValueError("Ungültige Auswahl.")
        folder = base if (base / "config.json").is_file() else class_folder(base, grade)
        config = json.loads((folder / "config.json").read_bytes())
        if config["grade"] != grade:
            raise ValueError("Bitte die Dateiübersicht aktualisieren.")
        path = week_path(folder, config, number)
        if path.is_symlink() or not path.is_file():
            raise ValueError("Blatt fehlt. Bitte die Dateiübersicht aktualisieren.")
        raw = path.read_text(encoding="utf8")
        page = await ui.context.new_page()
        try:
            await page.goto(generator_url, wait_until="domcontentloaded")
            await page.wait_for_selector("#app[data-v-app]", state="attached")
            await page.evaluate("""async ([raw, solutions, grading]) => {
                const app = document.querySelector('#app')._vnode.component.proxy;
                if (!await app.importWorksheetJSON(new File([raw], 'blatt.json')))
                    throw Error('JSON-Import fehlgeschlagen');
                app.worksheetGrading = grading;
                if (solutions) await app.toggleWorksheetSolutions();
            }""", [raw, solutions, config.get("worksheetGrading", "header")])
            await page.bring_to_front()
        except Exception:
            await page.close()
            raise

    await ui.expose_binding("localWeeks", list_weeks)
    await ui.expose_binding("localMatrixResults", matrix_results)
    await ui.expose_binding("localSheet", open_sheet)
    await ui.expose_binding("localFolder", choose)
    await ui.expose_binding("localRun", start)
    await ui.expose_binding("localSave", save)
    await ui.expose_binding("localProfiles", profiles)
    await ui.expose_binding("localSaveProfile", save_profile)
    await ui.expose_binding("localStop", lambda source: stop.set())
    # Nur die lokale Oberfläche erhält den Katalog und den URL-Codec.
    scripts = "\n".join((project / name).read_text(encoding="utf-8") for name in CATALOG_FILES)
    await ui.add_init_script(
        f"if (window === window.top && location.href === {json.dumps(UI)}) {{\n"
        f"{scripts}\nwindow.MTGGeneratorUrl = {json.dumps(PUBLIC_GENERATOR)};"
        f"\nwindow.MTGQuizUrl = {json.dumps(PUBLIC_QUIZ)};\n}}"
    )
    await ui.goto(UI)
    await ui.evaluate("() => window.profilesReady")
    if base:
        await ui.locator("#path").evaluate("(e,path)=>e.textContent=path", str(base))


async def main():
    project = choose_project()
    if project is None:
        return
    async with async_playwright() as pw:
        exe = pw.chromium.executable_path
        browser = await pw.chromium.launch(headless=False, executable_path=exe,
                                           args=["--window-size=1500,950"])
        worker = await launch_pdf_browser(pw)
        try:
            context = await browser.new_context(no_viewport=True)
            ui = await context.new_page()
            await setup(ui, worker, project=project)
            await ui.wait_for_event("close", timeout=0)
        finally:
            await worker.close()
            await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
