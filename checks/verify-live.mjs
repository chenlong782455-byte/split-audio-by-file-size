import { chromium, webkit } from "playwright";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

const url = process.env.SHIPSITE_URL;
const browserName = process.env.SHIPSITE_BROWSER || "chromium";
if (!url) {
  console.error("SHIPSITE_URL missing");
  process.exit(1);
}

const controls = [];
const downloads = [];
const overflow = [];
const consoleErrors = [];
const failedRequests = [];
let share = { ok: true, detail: "no share control" };
const realInput = [];

function record(name, ok, detail) {
  controls.push({ name, ok, detail });
}

async function measureOverflow(page, label) {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (extra > 1) overflow.push({ page: label, extra });
}

async function runTool(page, fixturePaths) {
  await page.goto(url + "/", { waitUntil: "domcontentloaded", timeout: 60000 });
  const input = page.locator("input[data-tool-input=recording]");
  await input.waitFor({ state: "attached", timeout: 20000 });
  await input.setInputFiles(fixturePaths, { force: true, timeout: 20000 });
  const start = page.locator("[data-tool-primary]");
  await start.click();
  const out = page.locator("[data-tool-output]");
  await out.waitFor({ state: "visible", timeout: 480000 });
  const text = await out.innerText();
  return text;
}

async function drive(page, label) {
  await page.goto(url + "/", { waitUntil: "domcontentloaded", timeout: 60000 });
  await measureOverflow(page, label + " /");

  const start = page.locator("[data-tool-primary]");
  const before = await start.innerText();
  record("start-not-ready", /recording/i.test(before), before.slice(0, 80));

  const sample = page.getByRole("button", { name: "Try the sample speech" });
  await sample.click();
  await page.locator("[data-tool-output]").waitFor({ state: "visible", timeout: 180000 });
  record("sample-split", true, "sample produced parts");

  const play = page.locator("[data-part-play]").first();
  await play.click();
  await page.waitForTimeout(400);
  const playing = await page.evaluate(() => {
    const a = document.querySelector("audio");
    return a ? !a.paused : false;
  });
  const pauseLabel = await play.getAttribute("aria-label");
  await play.click();
  await page.waitForTimeout(200);
  const paused = await page.evaluate(() => {
    const a = document.querySelector("audio");
    return a ? a.paused : true;
  });
  record("play-pause", playing && paused && /Pause/i.test(pauseLabel || ""), `playing=${playing} paused=${paused} label=${pauseLabel}`);

  const dl = page.locator("[data-part-download]").first();
  const download = await Promise.all([
    page.waitForEvent("download", { timeout: 30000 }),
    dl.click(),
  ]).then((x) => x[0]);
  const saved = path.join(".cache", "part.mp3");
  await download.saveAs(saved);
  const bytes = readFileSync(saved);
  const id3 = bytes.slice(0, 3).toString("latin1") === "ID3" || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);
  downloads.push({ name: "mp3-part", ok: bytes.length > 100 && id3, type: id3 ? "MP3" : "unknown", bytes: bytes.length });

  const zipBtn = page.locator("[data-zip-download]");
  const zip = await Promise.all([
    page.waitForEvent("download", { timeout: 30000 }),
    zipBtn.click(),
  ]).then((x) => x[0]);
  const zipPath = path.join(".cache", "parts.zip");
  await zip.saveAs(zipPath);
  const zipBytes = readFileSync(zipPath);
  const pk = zipBytes.slice(0, 2).toString("latin1") === "PK";
  downloads.push({ name: "zip", ok: zipBytes.length > 100 && pk, type: pk ? "PK" : "unknown", bytes: zipBytes.length });

  const bitrate = page.locator("select").filter({ hasText: "128" }).first();
  if (await bitrate.count()) {
    await bitrate.selectOption("96");
    record("bitrate", true, "selected 96");
  }

  await measureOverflow(page, label + " result");
}

async function main() {
  const browserType = browserName === "webkit" ? webkit : chromium;
  const browser = await browserType.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const t = msg.text();
    if (t.includes("[Report Only]") || t.includes("report-only mode")) return;
    consoleErrors.push(t.slice(0, 180));
  });
  page.on("requestfailed", (req) => {
    const u = req.url();
    if (u.startsWith(url)) failedRequests.push(u.slice(0, 160));
  });
  page.on("response", (res) => {
    if (res.status() >= 400 && res.url().startsWith(url)) failedRequests.push(res.status() + " " + res.url().slice(0, 140));
  });

  if (browserName === "chromium") {
    const manifestPath = process.env.SHIPSITE_FIXTURES;
    if (manifestPath && existsSync(manifestPath)) {
      const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
      const file = manifest.fixtures?.["gettysburg-address"]?.file || "gettysburg-address.mp3";
      const fixture = path.join(process.cwd(), manifest.dir, file);
      const started = Date.now();
      try {
        const text = await runTool(page, [fixture]);
        realInput.push({
          tool: "split-recording",
          fixtures: ["gettysburg-address"],
          ok: /part/i.test(text),
          finished: true,
          seconds: Math.round((Date.now() - started) / 1000),
          detail: text.slice(0, 120).replace(/\s+/g, " "),
        });
      } catch (err) {
        realInput.push({
          tool: "split-recording",
          fixtures: ["gettysburg-address"],
          ok: false,
          finished: false,
          seconds: Math.round((Date.now() - started) / 1000),
          detail: String(err).slice(0, 160),
        });
      }
    }
  }

  await drive(page, "desktop");

  if (browserName === "chromium") {
    const phone = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    await phone.addInitScript(() => { delete Navigator.prototype.gpu; });
    const phonePage = await phone.newPage();
    await drive(phonePage, "phone");
    await phone.close();
  }

  await browser.close();
  const ok = controls.every((c) => c.ok) && downloads.every((d) => d.ok) && overflow.length === 0 && realInput.every((r) => r.ok) && consoleErrors.length === 0;
  console.log("VERIFY_LIVE " + JSON.stringify({ controls, downloads, share, overflow, consoleErrors, failedRequests, realInput }));
  process.exit(ok ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
