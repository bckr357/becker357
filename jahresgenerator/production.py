"""Lokale Serienproduktion mit dem bestehenden Arbeitsblatt-Export."""
import asyncio
import json
import random
import re
from collections import Counter
from datetime import datetime
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from openpyxl.utils import get_column_letter
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent
UI = (ROOT / "index.html").as_uri()
PROJECT_PATH_FILE = ROOT / "projektpfad.txt"
CATALOG_FILES = ("generator/task-types.js", "js/modules/share-link.js")
MAX_SHEET_ATTEMPTS = 5
OVERFLOW_SUFFIX = "__WARNUNG__"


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


def check(doc, job, index, removed=None):
    c = job["config"]
    meta = doc["metadata"]
    tasks = doc["tasks"]
    actual = Counter(t["aufgabentyp"] for t in tasks)
    planned = set(job["pages"][index])
    fixed = planned.intersection(c["standard"])
    selected = set(meta["types"])
    omitted = planned - selected
    expected = removed if removed is not None else meta.get("omittedForPrint", [])
    if (omitted != set(expected) or len(omitted) > MAX_SHEET_ATTEMPTS - 2
            or selected - planned or not selected or omitted & fixed
            or len(tasks) != c["count"] - len(omitted)
            or set(actual) - selected or meta["grade"] != job["level"]
            or meta["taskMode"] != c["mode"]
            or any(not t.get("aufgabe") or "loesung" not in t for t in tasks)):
        raise ValueError("JSON stimmt nicht mit der Planung überein.")
    if not fixed.issubset(actual):
        raise ValueError("Standardaufgaben fehlen. Gewichte oder Aufgabenanzahl anpassen.")
    return actual


async def open_generator(page, job, index):
    url = job["urls"][index]
    if url.split("?")[0] != job["generator_url"] or urlsplit(url).fragment:
        raise ValueError("Ungültiger Generator-Link.")
    await page.goto(url, wait_until="domcontentloaded", timeout=45000)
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
        doc["pageUrl"] = page.url
        data = json.dumps(doc, ensure_ascii=False, indent=2).encode()
    return data, counts


def pdf_path(path):
    return path.parent / "PDF" / path.with_suffix(".pdf").name


def save_pdf(path, data):
    target = pdf_path(path)
    target.parent.mkdir(exist_ok=True)
    write_file(target, data)


async def render_pdf(page, job, index, path, existing):
    c = job["config"]
    layout = c["format"] if c["pdfFormat"] == "auto" else c["pdfFormat"]
    if existing:
        await open_generator(page, job, index)
    await page.emulate_media(media="print")
    try:
        await page.add_style_tag(content="@media print { .cookie-notice { display:none !important } }")
        await asyncio.wait_for(page.evaluate("""async ({raw, copies, solutions}) => {
            const app = document.querySelector('#app')._vnode.component.proxy;
            if (raw && !await app.importWorksheetJSON(new File([raw], 'blatt.json')))
                throw Error('JSON-Import fehlgeschlagen');
            app.worksheetA5Pages = copies;
            await app.$nextTick();
            async function ready() {
                await window.MathJax.startup.promise;
                await window.MathJax.typesetPromise([document.querySelector('.worksheet-sheet')]);
                await document.fonts.ready;
                await Promise.all([...document.querySelectorAll('.worksheet-sheet img')].map(img=>img.decode()));
                await new Promise(resolve=>requestAnimationFrame(resolve));
            }
            await ready();
            if (solutions) {
                // Die Fragen vor dem Umschalten sichern, ohne Aufgaben neu zu erzeugen.
                const questions = document.querySelector('.worksheet-sheet').cloneNode(true);
                await app.toggleWorksheetSolutions();
                await ready();
                const answers = document.querySelector('.worksheet-sheet');
                answers.style.breakBefore = 'page';
                answers.before(questions);
            }
        }""", {"raw": path.read_text(encoding="utf8") if existing else None,
               "copies": int(layout), "solutions": c["pdf"] == "solutions"}), 45)
        # @page im Generator bestimmt die Ränder. Keine weiteren Druckerränder.
        data = await page.pdf(format="A4", landscape=layout == "2",
                              prefer_css_page_size=True, print_background=True,
                              display_header_footer=False, scale=1,
                              margin=dict.fromkeys(("top","right","bottom","left"), "0mm"))
        return data
    finally:
        await page.emulate_media(media="screen")


def excel(folder, job, results):
    book = Workbook()
    matrix = book.active
    matrix.title = "Jahresmatrix"
    overview = book.create_sheet("Jahresübersicht")
    c = job["config"]
    names = job["names"]
    matrix.append(["Aufgabentyp", "Kategorie", "Σ", "Blätter", *range(1, len(results)+1)])
    for key, label in job["labels"].items():
        fixed = key in c["standard"]
        excluded = key in c["excluded"]
        category = "Standard" if fixed else "Ausgeschlossen" if excluded else "Wechselnd"
        counts = [r[key] if r is not None else None for r in results]
        matrix.append([label, category, sum(x or 0 for x in counts), sum(bool(x) for x in counts),
                       *[x or None for x in counts]])
        row = matrix[matrix.max_row]
        color = "DCF4E9" if fixed else "E2E8F0" if excluded else "DBEAFE"
        for i, cell in enumerate(row):
            if i < 2 or (i >= 4 and cell.value):
                repeat = i > 4 and row[i-1].value and not fixed
                cell.fill = PatternFill("solid", fgColor="FFD391" if repeat else color)
    overview.append(["Blatt", "Aufgaben", "Typen", "Datei", "Generator-URL", "Enthaltene Aufgaben", "Geplant, entfallen"])
    for i, r in enumerate(results):
        url = job["urls"][i]
        if r and sum(r.values()) < c["count"]:
            saved_url = json.loads((folder / names[i]).read_bytes()).get("pageUrl", "")
            if saved_url.startswith(job["generator_url"] + "?"):
                url = saved_url
        labels = job["labels"]
        overview.append([i+1, sum(r.values()) if r else None, len(r) if r else None,
                         names[i] if r else "Offen", url,
                         ", ".join(f"{n} × {labels[k]}" for k, n in (r or {}).items()),
                         ", ".join(labels[k] for k in job["pages"][i] if r and k not in r)])
        if r:
            overview.cell(i+2, 4).hyperlink = names[i]
        overview.cell(i+2, 5).hyperlink = url
    for sheet, widths, freeze in [(matrix, [55,20,10,10], "E2"),
                                   (overview, [10,14,10,35,42,90,45], "B2")]:
        sheet.freeze_panes = freeze
        sheet.auto_filter.ref = sheet.dimensions
        for cell in sheet[1]:
            cell.font = Font(bold=True, color="FFFFFF")
            cell.fill = PatternFill("solid", fgColor="12665D")
        for i, width in enumerate(widths, 1):
            sheet.column_dimensions[get_column_letter(i)].width = width
    out = BytesIO()
    book.save(out)
    write_file(folder / "Jahresplanung.xlsx", out.getvalue())


def plan_settings(config):
    return {k:v for k,v in config.items() if k not in ("pdf","pdfFormat")}


def prepare(base, job):
    c = job["config"]
    folder = base / f"Klasse {int(c['grade'])}"
    folder.mkdir(exist_ok=True)
    if folder.resolve().parent != base.resolve():
        raise ValueError("Ungültiger Klassenordner.")
    names = job["names"]
    for name in names:
        if (not re.fullmatch(r"[\w .()-]+\.json", name) or name.lower() == "config.json"
                or name.split(".")[0].upper() in {"CON","PRN","NUL","AUX",*(f"{x}{i}" for x in ("LPT","COM") for i in range(10))}):
            raise ValueError("Ungültiger Dateiname. Buchstaben, Ziffern, Leerzeichen, Punkt, Klammern und Bindestrich verwenden.")
    if len(set(map(str.lower, names))) != len(names):
        raise ValueError("Der Dateiname braucht {Nr}.")
    config = folder / "config.json"
    links = folder / "URLs.txt"
    urls = "\n".join(job["urls"])
    if config.exists():
        if plan_settings(json.loads(config.read_bytes())) != plan_settings(c) or (links.exists() and links.read_text(encoding="utf8") != urls):
            raise ValueError(f"{folder} enthält eine andere Planung. Gespeicherte config.json laden oder neuen Ausgabeordner wählen.")
    elif any(folder.iterdir()):
        raise ValueError(f"{folder} ist nicht leer. Bitte einen anderen Ausgabeordner wählen.")
    write_file(config, json.dumps(c, ensure_ascii=False, indent=2).encode())
    write_file(links, urls.encode())
    return folder


async def create_sheet(page, job, i, path, action, report, done, total, stopped, failures):
    folder = path.parent
    pdf = job["config"]["pdf"] != "off"
    limit = MAX_SHEET_ATTEMPTS if pdf else 3
    reason = ""
    target = path.with_stem(path.stem.removesuffix(OVERFLOW_SUFFIX))
    rotating = [k for k in job["pages"][i] if k not in job["config"]["standard"]]
    random.shuffle(rotating)
    removed = []
    overflows = 0
    for attempt in range(1, limit+1):
        if overflows >= 2 and rotating and len(job["pages"][i]) > len(removed)+1:
            removed.append(rotating.pop())
        count = job["config"]["count"] - len(removed)
        await report(done, total, f"{folder.name} · Blatt {i+1} · {reason}Versuch {attempt}/{limit} · {count} Aufgaben")
        try:
            data, counts = await export_page(page, job, i, removed)
            # Beide Dateien erst nach Prüfung des vollständigen Drucklayouts freigeben.
            if pdf:
                document = await render_pdf(page, job, i, path, False)
                try:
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
                failures.append(f"{folder.name}, {path.name} – nach {limit} Versuchen verworfen: {str(exc)[:180]}")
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
            previous = pdf_path(path)
            if previous.exists():
                previous.rename(backup / (prefix+previous.name))
        write_file(target, data)
        if pdf:
            save_pdf(target, document)
        job["names"][i] = target.name
        return counts
    return None


async def run(browser, base, jobs, action, number, report, stopped):
    folders = [prepare(base, job) for job in jobs]
    if action == "links":
        return "URLs und Konfigurationen gespeichert."
    page = await browser.new_page()
    await page.add_init_script("Object.defineProperty(window,'showSaveFilePicker',{value:undefined})")
    page.set_default_timeout(15000)
    failures = []
    marked = []
    done = 0
    total = sum(len(j["pages"]) for j in jobs)
    try:
        for folder, job in zip(folders, jobs):
            pdf = job["config"]["pdf"] != "off"
            results = [None] * len(job["pages"])
            todo = []
            for i, name in enumerate(job["names"]):
                path = folder / name
                variants = [path, marked_path(path)]
                existing_paths = [p for p in variants if p.exists()]
                if existing_paths:
                    if len(existing_paths) > 1:
                        raise ValueError(f"{folder.name}: {name} liegt doppelt vor. Bitte beide Varianten prüfen.")
                    path = existing_paths[0]
                    job["names"][i] = path.name
                if path.exists():
                    try:
                        results[i] = check(json.loads(path.read_bytes()), job, i)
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
                    counts = await create_sheet(page, job, i, path, action, report, done, total, stopped, failures)
                    if counts is None:
                        done += 1
                        continue
                    results[i] = counts
                elif pdf:
                    await report(done, total, f"{folder.name} · Blatt {i+1} · PDF")
                    try:
                        document = await render_pdf(page, job, i, path, True)
                        check_pdf_length(document)
                        save_pdf(path, document)
                    except SheetTooLong as exc:
                        failures.append(f"{folder.name}, {path.name} – {exc}. Original unverändert. „Einzelblatt neu erzeugen“ oder A4 wählen.")
                    except Exception as exc:
                        failures.append(f"{folder.name}, {path.name} – PDF: {str(exc)[:220]}")
                done += 1
            marked.extend(f"{folder.name}/{name}" for name in job["names"]
                          if Path(name).stem.endswith(OVERFLOW_SUFFIX))
            try:
                excel(folder, job, results)
            except PermissionError:
                failures.append(f"{folder.name} – Jahresplanung.xlsx schließen und Excel aktualisieren.")
            if stopped():
                return "Angehalten. Mit derselben Konfiguration fortsetzen."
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


async def setup(ui, worker, base=None, project=None):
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
        if name in ("config.json", "URLs.txt"):
            path = dialog(name)
            if path:
                write_file(Path(path), data.encode())

    async def report(done, total, message):
        await ui.evaluate("""([done,total,message])=>{
            const progress=document.getElementById('progress')
            progress.max=total
            progress.value=done
            document.getElementById('status').textContent=done+' / '+total+'   '+message
        }""", [done,total,message])

    async def start(source, jobs, action, number):
        trusted(source)
        if lock.locked() or not base:
            raise ValueError("Ausgabeordner fehlt oder Produktion aktiv.")
        for job in jobs:
            job["generator_url"] = generator_url
        async with lock:
            stop.clear()
            return await run(worker, base, jobs, action, number, report, stop.is_set)

    await ui.expose_binding("localFolder", choose)
    await ui.expose_binding("localRun", start)
    await ui.expose_binding("localSave", save)
    await ui.expose_binding("localStop", lambda source: stop.set())
    # Nur die lokale Oberfläche erhält den Katalog und den URL-Codec.
    scripts = "\n".join((project / name).read_text(encoding="utf-8") for name in CATALOG_FILES)
    await ui.add_init_script(
        f"if (window === window.top && location.href === {json.dumps(UI)}) {{\n"
        f"{scripts}\nwindow.MTGGeneratorUrl = {json.dumps(generator_url)};\n}}"
    )
    await ui.goto(UI)
    if base:
        await ui.locator("#path").evaluate("(e,path)=>e.textContent=path", str(base))


async def main():
    project = choose_project()
    if project is None:
        return
    async with async_playwright() as pw:
        exe = pw.chromium.executable_path
        browser = await pw.chromium.launch(headless=False, executable_path=exe)
        worker = await pw.chromium.launch(executable_path=exe)
        try:
            ui = await browser.new_page(no_viewport=True)
            await setup(ui, worker, project=project)
            await ui.wait_for_event("close", timeout=0)
        finally:
            await worker.close()
            await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
