"""Integrationstest mit echtem Generator und temporären Arbeitsblättern."""
import asyncio
import json
import re
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from openpyxl import load_workbook
from playwright.async_api import async_playwright, Page

from production import choose_project, setup, MAX_SHEET_ATTEMPTS


async def check_series(base):
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=pw.chromium.executable_path)
        ui = await browser.new_page()
        project = choose_project()
        assert project is not None, "Lokales Generatorprojekt auswählen."
        await setup(ui, browser, base, project=project)
        await ui.click("#production summary")

        async def click(action):
            await ui.click(f'[data-action="{action}"]')
            await ui.wait_for_function("document.querySelector('#stop').disabled", timeout=240000)
            status = await ui.inner_text("#status")
            assert status.startswith(("Fertig.", "URLs und")), status

        await ui.fill("#sheets", "2")
        await ui.fill("#size", "6")
        await ui.fill("#count", "6")
        await ui.check('#grades input[value="9"]')
        await click("links")
        assert not list(base.rglob("GU*.json"))
        await click("all")
        assert not list(base.rglob("*.pdf"))
        for folder in base.iterdir():
            book = load_workbook(folder / "Jahresplanung.xlsx")
            matrix, overview = book.worksheets
            for i in (1, 2):
                name = overview.cell(i+1, 4).value
                tasks = json.loads((folder / name).read_bytes())["tasks"]
                counts = list(matrix.columns)[i+3][1:]
                assert len(tasks) == sum(x.value or 0 for x in counts) == 6
            book.close()

        folder = base / "Klasse 8"
        original = folder / "GU_08_01.json"
        old = original.read_bytes()
        await ui.uncheck('#grades input[value="9"]')
        await ui.click("#roll")
        await ui.set_input_files("#file", folder / "config.json")
        await ui.wait_for_function("!document.querySelector('#file').value")
        await click("all")
        assert original.read_bytes() == old
        pdf = folder / "PDF" / original.with_suffix(".pdf").name
        for layout in ("1", "2"):
            await ui.select_option("#pdfFormat", layout)
            for mode in ("tasks", "solutions"):
                await ui.select_option("#pdf", mode)
                await click("all")
                assert original.read_bytes() == old
                assert len(list(pdf.parent.glob("*.pdf"))) == 2
                content = pdf.read_bytes()
                assert content.startswith(b"%PDF-")
                boxes = re.findall(rb"/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]", content)
                assert len(boxes) <= 2
                assert boxes and all((float(w) > float(h)) == (layout == "2") for w, h in boxes)
                if mode == "tasks":
                    pages = len(boxes)
                else:
                    assert len(boxes) > pages
        await click("single")
        assert next((folder / "Sicherungen").glob("*.json")).read_bytes() == old
        assert next((folder / "Sicherungen").glob("*.pdf")).read_bytes() == content
        await click("excel")

        # Im echten Chromium-Druck genau drei Seiten erzwingen.
        original_pdf = Page.pdf
        calls = []
        selections = []

        async def oversized(page, **options):
            calls.append(page.url)
            selections.append(await page.evaluate("""() => {
                const app = document.querySelector('#app')._vnode.component.proxy;
                return [app.tasks.length, app.selectedTypes];
            }"""))
            if len(calls) <= reject:
                await page.set_content('<p>1</p><p style="break-before:page">2</p><p style="break-before:page">3</p>')
                data = await original_pdf(page, **options)
                assert len(re.findall(rb"/MediaBox\s*\[", data)) == 3
                return data
            return await original_pdf(page, **options)

        async def expect_rejection(action):
            await ui.click(f'[data-action="{action}"]')
            await ui.wait_for_function("document.querySelector('#stop').disabled", timeout=240000)
            status = await ui.inner_text("#status")
            assert "3 PDF-Seiten" in status, status

        with patch.object(Page, "pdf", oversized):
            other = folder / "GU_08_02.json"
            unchanged = other.read_bytes()
            reject = 1
            await click("single")
            assert len(calls) == 2 and calls[0] == calls[1]
            assert other.read_bytes() == unchanged
            reject = MAX_SHEET_ATTEMPTS
            calls.clear()
            await click("single")
            assert len(calls) == reject
            flagged = folder / "GU_08_01__WARNUNG__.json"
            flagged_pdf = pdf.parent / "GU_08_01__WARNUNG__.pdf"
            assert not original.exists() and not pdf.exists()
            saved = flagged.read_bytes(), flagged_pdf.read_bytes()
            assert len(json.loads(saved[0])["tasks"]) == 6
            assert len(re.findall(rb"/MediaBox\s*\[", saved[1])) == 3
            assert "__WARNUNG__" in await ui.inner_text("#status")
            calls.clear()
            await expect_rejection("all")
            assert len(calls) == 2
            assert saved == (flagged.read_bytes(), flagged_pdf.read_bytes())
            reject = 0
            await click("single")
            assert original.exists() and pdf.exists()
            assert not flagged.exists() and not flagged_pdf.exists()
            reject = MAX_SHEET_ATTEMPTS
            calls.clear()
            await ui.select_option("#grade", "7")
            await ui.fill("#size", "9")
            await ui.fill("#count", "9")
            await ui.select_option("#pdfFormat", "1")
            await click("all")
            new = base / "Klasse 7"
            assert len(calls) == reject + 1, calls
            series = selections[-6:]
            assert [n for n, _ in series] == [9, 9, 8, 7, 6, 9]
            for i in range(2, 5):
                assert set(series[i][1]) < set(series[i-1][1])
            doc = json.loads((new / "GU_07_01__WARNUNG__.json").read_bytes())
            assert len(doc["tasks"]) == doc["metadata"]["taskCount"] == 6
            assert len(set(doc["metadata"]["omittedForPrint"])) == 3
            assert len(json.loads((new / "GU_07_02.json").read_bytes())["tasks"]) == 9
            assert not (new / "GU_07_01.json").exists()
            assert not (new / "PDF" / "GU_07_01.pdf").exists()
            assert (new / "GU_07_01__WARNUNG__.json").exists()
            assert (new / "PDF" / "GU_07_01__WARNUNG__.pdf").exists()
            assert (new / "GU_07_02.json").exists()
            assert (new / "PDF" / "GU_07_02.pdf").exists()
            await click("excel")
            book = load_workbook(new / "Jahresplanung.xlsx")
            assert book.worksheets[1]["D2"].value == "GU_07_01__WARNUNG__.json"
            assert book.worksheets[1]["D2"].hyperlink.target == "GU_07_01__WARNUNG__.json"
            assert book.worksheets[1]["B2"].value == 6
            assert book.worksheets[1]["D3"].value == "GU_07_02.json"
            book.close()
            reject = 2
            calls.clear()
            await click("single")
            assert len(calls) == 3
            reduced = new / "GU_07_01.json"
            saved = reduced.read_bytes()
            assert len(json.loads(saved)["tasks"]) == 8
            assert not (new / "GU_07_01__WARNUNG__.json").exists()
            await click("all")
            assert reduced.read_bytes() == saved
            book = load_workbook(new / "Jahresplanung.xlsx")
            url = book.worksheets[1]["E2"].value
            decoded = await ui.evaluate("""url =>
                window.MTGShareLinkModule.createCodec(window.MTGShareLinkTypeRegistry).read(url)
            """, url)
            assert decoded["taskCount"] == 8
            assert set(decoded["types"]) == set(json.loads(saved)["metadata"]["types"])
            book.close()

        await ui.select_option("#pdfFormat", "auto")
        for grade, mode in [("5", "standard"), ("10", "calculator")]:
            await ui.select_option("#grade", grade)
            await ui.select_option("#mode", mode)
            await ui.fill("#size", "5")
            await ui.fill("#count", "7")
            await ui.fill("#sheets", "1")
            await ui.select_option("#format", "1")
            await ui.select_option("#order", "random")
            await click("all")
            assert list((base / ("Klasse " + grade)).glob("GU*.json"))
            assert list((base / ("Klasse " + grade) / "PDF").glob("GU*.pdf"))
        await browser.close()


if __name__ == "__main__":
    with TemporaryDirectory() as directory:
        asyncio.run(check_series(Path(directory)))
    print("Serienproduktion erfolgreich geprüft.")
