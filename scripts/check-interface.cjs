// Run from the project root. See docs/interface.md for the offline fixtures.
const { chromium } = require("playwright-core");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const root = process.cwd();
const output = path.join(root, "temp", "interface");
const audit = process.argv.includes("--audit");
const update = process.argv.includes("--update");
const compare = process.argv.includes("--compare");
const modules = [
  "",
  "lexikon/",
  "visualisierung/",
  "generator/?mode=standard&p=2",
  "quiz-auto/",
  "quiz-auto/teacher-dashboard.html",
  "powerpoint/",
  "quiz/",
  "jahresgenerator/",
];
const tools = fs
  .readdirSync("visualisierung/tools")
  .filter((f) => f.endsWith(".html"))
  .map((f) => "visualisierung/tools/" + f);
const screenshots = new Set([
  "portal",
  "catalog",
  "lexicon",
  "editor",
  "practice",
  "dashboard",
  "slides",
  "battle",
  "planner",
]);
async function route(r) {
  const u = new URL(r.request().url());
  if (u.hostname === "unpkg.com" && u.pathname.includes("/vue"))
    return r.fulfill({ path: require.resolve("vue/dist/vue.global.prod.js") });
  if (u.hostname === "cdn.jsdelivr.net") {
    const resource = u.pathname
      .replace(/^\/npm\//, "")
      .replace(/@4[.0-9]*\//, "/");
    if (/^(mathjax|@mathjax\/mathjax-(stix2|newcm)-font)\//.test(resource)) {
      const fixture = path.join(
        path.dirname(require.resolve("mathjax/tex-mml-chtml.js")),
        "..",
        resource,
      );
      if (fs.existsSync(fixture)) return r.fulfill({ path: fixture });
    }
  }
  if (u.pathname === "/quiz-auto/presence.js")
    return r.fulfill({
      contentType: "text/javascript",
      body: "window.MTGPresence={authReady:Promise.resolve(null),getCurrentSession:()=>null,assignmentGroups:()=>[]}",
    });
  if (u.origin !== "http://localhost") return r.abort();
  const f = path.resolve(
    root,
    "." +
      decodeURIComponent(u.pathname) +
      (u.pathname.endsWith("/") ? "index.html" : ""),
  );
  if (
    !f.startsWith(root + path.sep) ||
    !fs.existsSync(f) ||
    !fs.statSync(f).isFile()
  )
    return r.abort();
  return r.fulfill({ path: f });
}
async function run() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
  const issues = [];
  try {
    for (const colorScheme of ["light", "dark"]) {
      const page = await browser.newPage({ colorScheme });
      await page.route("**/*", route);
      await page.addInitScript(() => {
        localStorage.setItem("mtg_cookie_notice", "acknowledged");
        let seed=357;
        Math.random=()=>((seed=seed*16807%2147483647)/2147483647);
      });
      page.on("console", (m) => {
        if (
          m.type() === "error" &&
          !m.text().includes("Failed to load resource")
        )
          issues.push([page.url(),m.text().slice(0, 240)]);
      });
      page.on("pageerror", (e) =>
        issues.push([page.url(), e.message.slice(0, 120)]),
      );
      for (const url of process.argv.includes("--quick")
        ? [modules[3], modules[7]]
        : process.argv.includes("--modules") ? modules : [...modules, ...tools]) {
        const desktop = /^(powerpoint|jahresgenerator|quiz)\//.test(url);
        for (const width of desktop ? [1440] : [390, 1440]) {
          await page.setViewportSize({ width, height: 900 });
          await page.goto("http://localhost/" + url);
          await page.evaluate(() =>
            window.MathJax?.startup?.promise?.then(() => true),
          );
          await page.evaluate(() => document.fonts.ready.then(() => true));
          await page.waitForTimeout(180);
          const state = await page.evaluate(() => ({
            name: document.body.dataset.ui,
            font: getComputedStyle(document.body).fontFamily,
            theme: document.documentElement.dataset.theme,
            overflow: document.documentElement.scrollWidth - innerWidth,
            menu: !!document.querySelector(".site-hamburger"),
            empty: !document.body.innerText.trim(),
            missingIcons: [...document.querySelectorAll(".ui-icon")].some(
              (i) => getComputedStyle(i).maskImage === "none",
            ),
          }));
          const label = [url, width, colorScheme].join(" ");
          if (
            state.theme !== colorScheme ||
            !state.font.includes("Reddit Sans") ||
            state.empty ||
            state.missingIcons ||
            state.overflow > 1
          )
            issues.push([label, state]);
          if (
            !url.startsWith("visualisierung/tools/") &&
            !desktop &&
            !state.menu
          )
            issues.push([label, "Missing navigation"]);
          if (audit) {
            await page.addScriptTag({
              path: require.resolve("axe-core/axe.min.js"),
            });
            const violations = await page.evaluate(async () =>
              (
                await axe.run({
                  runOnly: {
                    type: "rule",
                    values: [
                      "color-contrast",
                      "button-name",
                      "select-name",
                      "label",
                      "link-name",
                    ],
                  },
                })
              ).violations.map((v) => [
                v.id,
                v.nodes.length,
                ...v.nodes
                  .slice(0, 3)
                  .map(
                    (n) => n.target[0] + " " + (n.any[0]?.data?.fgColor || ""),
                  ),
              ]),
            );
            if (violations.length) issues.push([label, violations]);
            continue;
          }
          if (state.menu) {
            const trigger = page.locator(".site-hamburger").first();
            await trigger.focus();
            await page.keyboard.press("Enter");
            const menu = page.locator("#module-navigation");
            assert(await menu.isVisible(), label);
            assert.equal(
              await menu.locator("[aria-current=page]").count(),
              1,
              label,
            );
            await page.keyboard.press("Escape");
            assert(
              await trigger.evaluate((e) => document.activeElement === e),
              label,
            );
            await trigger.evaluate((e) => e.blur());
          }
          if (screenshots.has(state.name)) {
            const file = state.name + "-" + width + "-" + colorScheme + ".png";
            const baseline = path.join(output, "baseline", file);
            await page.evaluate(() =>
              Promise.all(
                document
                  .getAnimations()
                  .filter((a) => a instanceof CSSTransition)
                  .map((a) => a.finished.catch(() => {})),
              ),
            );
            const shot = await page.screenshot({
              path: path.join(output, update ? "baseline" : "actual", file),
              animations: "disabled",
            });
            if (
              compare &&
              (!fs.existsSync(baseline) ||
                !shot.equals(fs.readFileSync(baseline)))
            )
              issues.push([label, "Screenshot changed: " + file]);
          }
          if (state.name === "battle") {
            await page
              .locator("input[type=file]")
              .setInputFiles({
                name: "demo.json",
                mimeType: "application/json",
                buffer: Buffer.from(
                  JSON.stringify([{ aufgabe: "\\(12 + 5\\)", loesung: "17" }]),
                ),
              });
            await page.locator(".btn--start").click({ timeout: 3000 });
            await page.locator(".battle-zone").waitFor({ timeout: 3000 });
            await page.locator(".btn-next").click();
            await page.locator(".math-text").waitFor({ timeout: 3000 });
            await page
              .locator(".math-text mjx-container")
              .waitFor({ timeout: 3000 });
            for (const [w, h] of [
              [1024, 768],
              [1280, 800],
              [1920, 1080],
              [3840, 2160],
            ]) {
              await page.setViewportSize({ width: w, height: h });
              const clipped = await page.evaluate(() =>
                [
                  ...document.querySelectorAll(
                    ".group-card,.control-bar,.quiz-view",
                  ),
                ].some(
                  (e) =>
                    e.scrollWidth > e.clientWidth + 1 ||
                    e.scrollHeight > e.clientHeight + 1,
                ),
              );
              if (clipped) issues.push([label, "Presentation overflow " + w]);
            }
          }
          if (state.name === "portal") {
            await page.locator("[data-site-bar] .ui-theme").click();
            assert.notEqual(
              await page.getAttribute("html", "data-theme"),
              colorScheme,
            );
            await page.locator("[data-site-bar] .ui-theme").click();
          }
          if (state.name === "editor") {
            const format = page.locator("[name=worksheetA5Pages]");
            if (width === 1440) await format.selectOption("1");

            await page
              .getByText("Zufälliges Arbeitsblatt erzeugen", { exact: true })
              .click({ timeout: 3000 });
            await page
              .locator(".worksheet-sheet-header")
              .first()
              .waitFor({ timeout: 4000 });

            assert(await page.locator(".worksheet-sheet").first().evaluate(e => e.getBoundingClientRect().right <= innerWidth+1), "Worksheet preview exceeds viewport");
            await page.emulateMedia({ media: "print" });
            assert.equal(
              await page
                .locator(".site-hamburger:visible,.worksheet-toolbar:visible")
                .count(),
              0,
            );
            const paperWidth = await page
              .locator(".worksheet-sheet")
              .first()
              .evaluate((e) => e.getBoundingClientRect().width);
            assert(
              Math.abs(
                paperWidth - ((width === 1440 ? 186 : 269) * 96) / 25.4,
              ) < 2,
              "Print width " + paperWidth,
            );
            assert.equal(
              await page
                .locator(".worksheet-sheet")
                .first()
                .evaluate((e) => getComputedStyle(e).backgroundColor),
              "rgb(255, 255, 255)",
            );
            await page.emulateMedia({ media: "screen" });
          }
        }
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
  console.log(JSON.stringify(issues));
  assert.equal(issues.length, 0);
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
