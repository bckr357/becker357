"""Integrationstest mit echtem Generator und temporären Arbeitsblättern."""
import asyncio
import json
import re
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

from playwright.async_api import async_playwright, Page

from production import choose_project, setup, MAX_SHEET_ATTEMPTS, read_generator_links, launch_pdf_browser


async def check_series(base):
    async with async_playwright() as pw:
        browser = await launch_pdf_browser(pw)
        context = await browser.new_context()
        ui = await context.new_page()
        project = choose_project()
        assert project is not None, "Lokales Generatorprojekt auswählen."
        await setup(ui, browser, base, project=project, settings_dir=base)
        await ui.click("#production summary")

        async def choose_folder(folder):
            folder.mkdir(exist_ok=True)
            with patch("production.dialog", return_value=str(folder)):
                await ui.click("#folder")
                await ui.wait_for_function("path => document.querySelector('#path').textContent === path",
                                           arg=str(folder))

        async def click(action):
            await ui.click(f'[data-action="{action}"]')
            await ui.wait_for_function("document.querySelector('#stop').disabled", timeout=240000)
            status = await ui.inner_text("#status")
            assert status.startswith(("Fertig.", "URLs und")), status

        await ui.fill("#sheets", "2")
        await ui.fill("#size", "6")
        await ui.fill("#count", "6")
        assert await ui.locator("#grades, #level").count() == 0
        assert await ui.inner_text("#productionGrade") == "8"
        folder = base / "Klasse 8"
        await choose_folder(folder)
        await click("links")
        assert not list(base.rglob("GU*.json"))
        await click("all")
        assert not list(base.rglob("*.pdf"))
        await ui.click('[data-tab="weeks"]')
        await ui.wait_for_selector("#weekList tbody tr")
        assert await ui.locator("#weekGrades button").all_text_contents() == ["Klasse 8"]
        details = (folder / "Detailansicht.html").read_text(encoding="utf8")
        matrix_html = (folder / "Jahresmatrix.html").read_text(encoding="utf8")
        assert "<h2>Klasse 8</h2>" in matrix_html and "<h2>Klasse 9</h2>" not in matrix_html
        assert await ui.locator("#matrixHtml").get_attribute("href") == (folder / "Jahresmatrix.html").as_uri()
        assert '01/GU_08_01.json' in details
        assert not (folder / "Uebungssammlung").exists()
        grade = 8
        await ui.get_by_role("button", name=f"Klasse {grade}", exact=True).click()
        rows = ui.locator("#weekList tbody tr")
        assert await rows.count() == 2
        blocks = (folder / "URLs.txt").read_text(encoding="utf8").strip().split("\n\n")
        for i, row in enumerate(await rows.all()):
            assert await row.locator("td").nth(2).inner_text() == "–"
            links = await row.locator("a").evaluate_all("links => links.map(a => a.href)")
            assert links[0] == (folder / f"{i+1:02d}" / f"GU_{grade:02d}_{i+1:02d}.json").as_uri()
            assert blocks[i].splitlines() == [f"Nummer {i+1:02d}", f"Generator: {links[1]}", f"Quiz-Auto: {links[2]}"]
            assert links[1].startswith("https://becker357.de/generator/?")
            assert links[2].startswith("https://becker357.de/quiz-auto/?")
            text = (folder / f"{i+1:02d}" / "Links.txt").read_text(encoding="utf8")
            assert text.splitlines() == ["Generator", links[1], "", "Quiz-Auto", links[2]]
            generator, quiz = [parse_qs(urlsplit(url).query) for url in links[1:]]
            assert generator["m"][0].endswith("gh")
            assert generator["m"][0].startswith(str(grade))
            assert quiz == {"t": generator["t"], "m": [f"{grade}o22"]}
        for i in (0, 1):
            async with context.expect_page() as opened:
                await rows.first.locator("button").nth(i).click()
            sheet = await opened.value
            await ui.wait_for_function("!document.querySelector('#weekList button:disabled')")
            assert await sheet.evaluate("""() => {
                const app = document.querySelector('#app')._vnode.component.proxy;
                return [app.tasks.length, app.showWorksheetSolutions];
            }""") == [6, bool(i)]
            await sheet.close()
        await ui.click('[data-tab="types"]')
        assert len(re.findall(r'data-column="tasks">6</td>', details)) == 2
        assert len(re.findall(r'data-column="types">6</td>', details)) == 2
        assert not list(base.rglob("*.xlsx"))
        for i in (1, 2):
            path = folder / f"{i:02d}" / f"GU_{grade:02d}_{i:02d}.json"
            doc = json.loads(path.read_bytes())
            assert len(doc["tasks"]) == 6
            assert doc["pageUrl"].startswith("https://becker357.de/generator/?")

        original = folder / "01" / "GU_08_01.json"
        old = original.read_bytes()
        await ui.click("#roll")
        await ui.set_input_files("#file", folder / "config.json")
        await ui.wait_for_function("!document.querySelector('#file').value")
        await click("all")
        assert original.read_bytes() == old
        pdf = original.with_suffix(".pdf")
        for layout in ("1", "2"):
            await ui.select_option("#pdfFormat", layout)
            for mode in ("tasks", "solutions"):
                await ui.check('#pdf input[value="tasks"]')
                await ui.set_checked('#pdf input[value="solutions"]', mode == "solutions")
                await click("all")
                assert original.read_bytes() == old
                assert len(list(pdf.parent.glob("*.pdf"))) == (2 if mode == "solutions" else 1)
                if mode == "solutions":
                    answers = pdf.with_name("GU_08_01_Loesungen.pdf").read_bytes()
                    assert answers.startswith(b"%PDF-") and answers != pdf.read_bytes()
                    assert b"/ToUnicode" in answers and b"/StructTreeRoot" in answers
                content = pdf.read_bytes()
                assert content.startswith(b"%PDF-")
                assert b"/ToUnicode" in content and b"/StructTreeRoot" in content
                boxes = re.findall(rb"/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]", content)
                assert len(boxes) <= 2
                assert boxes and all((float(w) > float(h)) == (layout == "2") for w, h in boxes)
                if mode == "tasks":
                    pages = len(boxes)
                else:
                    assert len(boxes) == pages
        await ui.click('[data-tab="weeks"]')
        await ui.wait_for_selector("#weekList tbody tr")
        assert await ui.locator("#weekGrades button").all_text_contents() == ["Klasse 8"]
        await ui.click('[data-tab="types"]')

        original_pdf = Page.pdf
        async def long_solution(page, **options):
            if await page.evaluate("document.querySelector('#app')._vnode.component.proxy.showWorksheetSolutions"):
                await page.set_content('<p>1</p><p style="break-before:page">2</p><p style="break-before:page">3</p>')
            return await original_pdf(page, **options)

        with patch.object(Page, "pdf", long_solution):
            await click("all")
            answers = pdf.with_name("GU_08_01_Loesungen.pdf").read_bytes()
            assert len(re.findall(rb"/Type\s*/Page\b", answers)) == 3
        await ui.check('#pdf input[value="practice"]')
        await click("all")
        practice = original.with_stem(original.stem + "_Uebung")
        practice_data = practice.read_bytes()
        collection = folder / "Uebungssammlung"
        assert (collection / practice.with_suffix(".pdf").name).read_bytes() == practice.with_suffix(".pdf").read_bytes()
        assert b"/StructTreeRoot" in practice.with_suffix(".pdf").read_bytes()
        practice_links = (collection / "Links.html").read_text(encoding="utf8")
        assert ">Online-Arbeitsblatt</a>" in practice_links and ">Quiz</a>" in practice_links
        assert f'href="{practice.with_suffix(".pdf").name}">PDF mit Lösung</a>' in practice_links
        assert 'scope="row">01<' in practice_links and 'scope="row">02<' in practice_links
        links = re.findall(r'href="([^"]+)"', practice_links)
        assert len(links) == 6
        assert len([link for link in links if link.endswith("_Uebung.pdf")]) == 2
        assert all(link.startswith(("https://becker357.de/generator/", "https://becker357.de/quiz-auto/"))
                   or link.endswith("_Uebung.pdf")
                   for link in links)
        await ui.click('[data-tab="weeks"]')
        await ui.wait_for_selector("#practiceHtml:visible")
        assert await ui.locator("#practiceHtml").get_attribute("href") == (collection / "Links.html").as_uri()
        assert await ui.locator("#detailHtml").get_attribute("href") == (folder / "Detailansicht.html").as_uri()
        details = await context.new_page()
        await details.goto((folder / "Detailansicht.html").as_uri())
        assert await details.get_by_role("link", name=original.name).get_attribute("href") == f"01/{original.name}"
        await details.close()
        await ui.click('[data-tab="types"]')
        assert json.loads(practice_data)["tasks"] != json.loads(old)["tasks"]
        assert len(list(original.parent.glob("*.pdf"))) == 3
        assert json.loads(practice_data)["metadata"]["pages"] == 1
        assert parse_qs(urlsplit(json.loads(practice_data)["pageUrl"]).query)["m"][0].endswith("gh")
        boxes = re.findall(rb"/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]", practice.with_suffix(".pdf").read_bytes())
        assert len(boxes) >= 2 and all(float(w) < float(h) for w, h in boxes)
        await click("all")
        assert practice.read_bytes() == practice_data
        assert not practice.with_name("GU_08_01_Uebung_Loesungen.pdf").exists()
        await ui.uncheck('#pdf input[value="practice"]')
        await ui.uncheck('#pdf input[value="solutions"]')
        content = pdf.read_bytes()
        await click("single")
        assert next((original.parent / "Sicherungen").glob("*.json")).read_bytes() == old
        assert next((original.parent / "Sicherungen").glob("*-GU_08_01.pdf")).read_bytes() == content

        # Im echten Chromium-Druck genau drei Seiten erzwingen.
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
            await ui.uncheck('#pdf input[value="tasks"]')
            await ui.check('#pdf input[value="practice"]')
            reject = 1
            await click("single")
            assert len(calls) == 1 and practice.with_suffix(".pdf").exists()
            assert len(re.findall(rb"/Type\s*/Page\b", practice.with_suffix(".pdf").read_bytes())) == 3
            calls.clear()
            await ui.uncheck('#pdf input[value="practice"]')
            await ui.check('#pdf input[value="tasks"]')
            other = folder / "02" / "GU_08_02.json"
            unchanged = other.read_bytes()
            reject = 1
            await click("single")
            assert len(calls) == 2 and calls[0] == calls[1]
            assert other.read_bytes() == unchanged
            reject = MAX_SHEET_ATTEMPTS
            calls.clear()
            await click("single")
            assert len(calls) == reject
            flagged = folder / "01" / "GU_08_01__WARNUNG__.json"
            flagged_pdf = pdf.parent / "GU_08_01__WARNUNG__.pdf"
            assert not original.exists() and not pdf.exists()
            saved = flagged.read_bytes(), flagged_pdf.read_bytes()
            assert len(json.loads(saved[0])["tasks"]) == 5
            assert json.loads(saved[0])["metadata"]["omittedForPrint"] == ["prozentrechnung"]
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
            await ui.click('[data-tab="types"]')
            await ui.fill("#groupName", "Schriftlich")
            await ui.click("#addGroup")
            for select in await ui.locator('#list select[aria-label^="schriftlich rechnen"]').all():
                await select.select_option("g0")
            await ui.fill("#size", "9")
            await ui.fill("#count", "9")
            await ui.select_option("#pdfFormat", "1")
            new = base / "Einzelserie"
            await choose_folder(new)
            await click("all")
            assert len(calls) == reject + 1, calls
            series = selections[-6:]
            assert [n for n, _ in series] == [9, 9, 9, 8, 7, 9]
            assert series[0] == series[1] == series[2]
            assert set(series[2][1]) - set(series[3][1]) == {"prozentrechnung"}
            written, = set(series[3][1]) - set(series[4][1])
            assert written in {"schriftliche_addition_subtraktion", "schriftliche_multiplikation_division"}
            doc = json.loads((new / "01" / "GU_08_01__WARNUNG__.json").read_bytes())
            assert len(doc["tasks"]) == doc["metadata"]["taskCount"] == 7
            assert doc["metadata"]["omittedForPrint"] == ["prozentrechnung", written]
            await ui.click('[data-tab="matrix"]')
            await ui.wait_for_function("document.querySelectorAll('#matrix td.omitted').length === 2")
            matrix_page = await context.new_page()
            await matrix_page.goto((new / "Jahresmatrix.html").as_uri())
            assert await matrix_page.locator("td.omitted").all_text_contents() == ["○"] * 2
            assert "●" in await matrix_page.locator("td.hit").all_text_contents()
            measure = "cells => cells.map(cell => cell.getBoundingClientRect().width)"
            assert await matrix_page.locator("thead th").evaluate_all(measure) == [220, 48, 32, 32]
            assert await ui.locator("#matrix thead th").evaluate_all(measure) == [220, 48, 32, 32]
            assert await matrix_page.locator("tfoot td").all_text_contents() == ["", "7", "9"]
            assert await ui.locator("#matrix tfoot td").all_text_contents() == ["", "7", "9"]
            await matrix_page.close()
            assert len(json.loads((new / "02" / "GU_08_02.json").read_bytes())["tasks"]) == 9
            assert not (new / "01" / "GU_08_01.json").exists()
            assert not (new / "01" / "GU_08_01.pdf").exists()
            assert (new / "01" / "GU_08_01__WARNUNG__.json").exists()
            assert (new / "01" / "GU_08_01__WARNUNG__.pdf").exists()
            assert (new / "02" / "GU_08_02.json").exists()
            assert (new / "02" / "GU_08_02.pdf").exists()
            details = (new / "Detailansicht.html").read_text(encoding="utf8")
            assert 'href="01/GU_08_01__WARNUNG__.json"' in details
            assert 'href="02/GU_08_02.json"' in details
            assert 'data-column="tasks">7</td>' in details
            omitted = re.search(r'data-column="omitted">([^<]+)</td>', details)[1]
            assert len(omitted.split(", ")) == 2
            reject = 3
            calls.clear()
            await click("single")
            assert len(calls) == 4
            await ui.wait_for_function("document.querySelectorAll('#matrix td.omitted').length === 1")
            assert await ui.locator("#matrix tfoot td").all_text_contents() == ["", "8", "9"]
            reduced = new / "01" / "GU_08_01.json"
            saved = reduced.read_bytes()
            assert len(json.loads(saved)["tasks"]) == 8
            assert not (new / "01" / "GU_08_01__WARNUNG__.json").exists()
            await click("all")
            assert reduced.read_bytes() == saved
            url = read_generator_links(new / "URLs.txt")[0]
            decoded = await ui.evaluate("""url =>
                window.MTGShareLinkModule.createCodec(window.MTGShareLinkTypeRegistry).read(url)
            """, url)
            assert decoded["taskCount"] == 8
            assert set(decoded["types"]) == set(json.loads(saved)["metadata"]["types"])

        await ui.select_option("#pdfFormat", "auto")
        await ui.select_option("#worksheetGrading", "points")
        await ui.click('[data-tab="types"]')
        await ui.click("#groups button")
        await ui.fill("#foldername", "Blatt {Klasse}-{Nr}")
        for grade, mode in [("5", "standard"), ("10", "calculator")]:
            await ui.select_option("#grade", grade)
            assert await ui.inner_text("#productionGrade") == grade
            await ui.select_option("#mode", mode)
            await ui.fill("#size", "5")
            await ui.fill("#count", "7")
            await ui.fill("#sheets", "1")
            await ui.select_option("#format", "1")
            await ui.select_option("#order", "random")
            if grade == "5":
                assert await ui.locator("#list .row").count() == 0
                assert await ui.locator("#newHeading").inner_text() == "Ab Klasse 5"
                release_controls = ui.locator("#newTypes select")
                assert set(await release_controls.evaluate_all("items => items.map(item => item.value)")) == {"0"}
                assert "Nummer 1" in await ui.locator("#error").inner_text()
                for control in await release_controls.all():
                    await control.select_option("1")
            output = base / ("Serie " + grade)
            await choose_folder(output)
            await click("all")
            assert list((output / f"Blatt {int(grade):02d}-01").glob("GU*.json"))
            assert list((output / f"Blatt {int(grade):02d}-01").glob("GU*.pdf"))
            assert parse_qs(urlsplit(read_generator_links(output / "URLs.txt")[0]).query)["m"][0].endswith("gp")
            if grade == "5":
                sheet = next((output / "Blatt 05-01").glob("GU*.json"))
                assert json.loads(sheet.read_bytes())["metadata"]["grade"] == 5

        await ui.select_option("#grade", "8")
        await ui.select_option("#mode", "standard")
        # Allow a full rotation of the growing catalog after sheet 3.
        sheets = 18
        await ui.fill("#sheets", str(sheets))
        await ui.fill("#size", "13")
        await ui.fill("#count", "13")
        await ui.uncheck('#pdf input[value="tasks"]')
        new_type = ui.locator("#newTypes select").first
        assert await new_type.input_value() == "0"
        assert await new_type.locator("option").count() == sheets + 1
        await new_type.select_option("3")
        released = base / "Mit Aufgaben aus Klasse 8"
        await choose_folder(released)
        await click("all")
        config = json.loads((released / "config.json").read_bytes())
        [key] = [key for key, start in config["startNumbers"].items() if start == 3]
        found = False
        for i in range(1, sheets + 1):
            doc = json.loads((released / f"Blatt 08-{i:02d}" / f"GU_08_{i:02d}.json").read_bytes())
            types = {task["aufgabentyp"] for task in doc["tasks"]}
            assert len(types) == 13
            assert doc["metadata"]["grade"] == 8
            if key in types:
                assert i >= 3
                found = True
        assert found
        await browser.close()


if __name__ == "__main__":
    with TemporaryDirectory() as directory:
        asyncio.run(check_series(Path(directory)))
    print("Serienproduktion erfolgreich geprüft.")
