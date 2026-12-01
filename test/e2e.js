// Uçtan uca test: gerçek Chromium'a eklentiyi yükler, demo.html üzerinde senaryoları dener.
// Kullanım: npm i playwright-core && CHROME=<chromium yolu> node test/e2e.js
const { chromium } = require(process.env.PW || "playwright-core");
const http = require("http"), fs = require("fs"), path = require("path"), assert = require("assert");

const ROOT = path.join(__dirname, "..");
const EXT = path.join(ROOT, "extension");
const OUT = path.join(ROOT, "docs");
fs.mkdirSync(OUT, { recursive: true });

const server = http.createServer((req, res) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end(fs.readFileSync(path.join(ROOT, "demo.html")));
}).listen(8765);

const step = (m) => console.log("•", m);

(async () => {
  const ctx = await chromium.launchPersistentContext("", {
    executablePath: process.env.CHROME,
    headless: false,
    viewport: { width: 1280, height: 760 },
    recordVideo: { dir: path.join(OUT, "raw"), size: { width: 1280, height: 760 } },
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, "--autoplay-policy=no-user-gesture-required"]
  });
  const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent("serviceworker"));
  const extId = new URL(sw.url()).host;
  step("eklenti yüklendi: " + extId);

  const page = await ctx.newPage();
  await page.goto("http://localhost:8765/demo.html");
  await page.waitForTimeout(1500);
  const frame = () => page.frameLocator("#refleksdost-player");
  const visible = () => page.locator("#refleksdost-player").count();

  // 1) Elle tetikleme: metin kartı (mola tarzı)
  await sw.evaluate(() => chrome.storage.local.set({ tarz: "mola", siklik: "sik" }));
  const tabId = await sw.evaluate(async () => (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0].id);
  assert(await sw.evaluate((id) => sendShow(id, "panik_odak_kaybi"), tabId), "elle tetikleme başarısız");
  await page.waitForSelector("#refleksdost-player");
  await frame().locator(".quote").waitFor();
  const txt = await frame().locator(".quote").innerText();
  step("mola kartı göründü: " + txt);
  await page.screenshot({ path: path.join(OUT, "1-mola-karti.png") });

  // 2) Esc ile kapanma
  await frame().locator("body").press("Escape");
  await page.waitForTimeout(500);
  assert.strictEqual(await visible(), 0, "Esc kartı kapatmadı");
  step("Esc ile kapandı");

  // 3) Video (mim tarzı) + 👎 kaydı
  await sw.evaluate(() => chrome.storage.local.set({ tarz: "meme", lastId: "x", ratings: { m_beyin_1: -1, m_beyin_2: -1, m_beyin_3: -1 } }));
  let sawVideo = false;
  for (let i = 0; i < 6 && !sawVideo; i++) {
    await sw.evaluate((id) => sendShow(id, "beyin_yandi_anlamadi"), tabId);
    await page.waitForSelector("#refleksdost-player");
    await page.waitForTimeout(800);
    sawVideo = (await frame().locator("video").count()) > 0;
    if (!sawVideo) await frame().locator("#close").click(), await page.waitForTimeout(400);
  }
  assert(sawVideo, "mim videosu hiç seçilmedi");
  const playing = await frame().locator("video").evaluate((v) => !v.paused && v.readyState > 2);
  step("video oynuyor: " + playing);
  await page.screenshot({ path: path.join(OUT, "2-mim-video.png") });
  await frame().locator("#down").click();
  await page.waitForTimeout(500);
  const ratings = await sw.evaluate(async () => (await chrome.storage.local.get("ratings")).ratings);
  assert.strictEqual(ratings.m_beyin_v, -1, "👎 kaydedilmedi");
  assert.strictEqual(await visible(), 0, "👎 kartı kapatmadı");
  step("👎 kaydedildi ve kart kapandı");

  // 4) Otomatik tetikleme: hızlı kaydırma -> odak kaybı
  await sw.evaluate(() => chrome.storage.session.set({ lastTriggerAt: 0 }));
  await sw.evaluate(() => chrome.storage.local.set({ tarz: "karisik" }));
  await page.mouse.move(600, 400);
  for (let i = 0; i < 8; i++) { await page.mouse.wheel(0, i % 2 ? -2500 : 2500); await page.waitForTimeout(60); }
  await page.waitForSelector("#refleksdost-player", { timeout: 8000 });
  const status = await sw.evaluate(() => latestStatus);
  step("otomatik karar: " + status.lastEtiket + " " + JSON.stringify(status.skor));
  assert.strictEqual(status.lastEtiket, "panik_odak_kaybi");
  await page.screenshot({ path: path.join(OUT, "3-otomatik-panik.png") });
  await frame().locator("#close").click();

  // 5) Otomatik tetikleme: hareketsizlik -> sıkıldı (~50 sn)
  await sw.evaluate(() => chrome.storage.session.set({ lastTriggerAt: 0 }));
  await page.waitForTimeout(1000);
  step("50 sn hareketsiz bekleniyor…");
  await page.waitForSelector("#refleksdost-player", { timeout: 70000 });
  const st2 = await sw.evaluate(() => latestStatus);
  assert.strictEqual(st2.lastEtiket, "uyukluyor_sikildi");
  step("hareketsizlikte 'sıkıldı' tetiklendi");
  await page.screenshot({ path: path.join(OUT, "4-otomatik-sikildi.png") });

  // 6) 🔕 bu sitede sustur -> otomatik tetikleme durur
  await frame().locator("#mute").click();
  await page.waitForTimeout(500);
  const muted = await sw.evaluate(async () => (await chrome.storage.local.get("mutedSites")).mutedSites);
  assert.deepStrictEqual(muted, ["localhost"]);
  step("site susturuldu");

  // 7) Popup: skorlar + paket yükleme
  const popup = await ctx.newPage();
  await popup.setViewportSize({ width: 320, height: 620 });
  await popup.goto(`chrome-extension://${extId}/popup.html`);
  await popup.locator("#pack").setInputFiles(path.join(ROOT, "packs", "ornek-paket.json"));
  await popup.waitForFunction(() => /4 içerik/.test(document.getElementById("feedback").textContent));
  step("paket yüklendi: " + (await popup.locator("#feedback").innerText()));
  await page.bringToFront(); await page.waitForTimeout(3500); await popup.bringToFront(); await popup.waitForTimeout(1200);
  await popup.screenshot({ path: path.join(OUT, "5-popup.png") });

  // 8) Paket içeriği gerçekten seçiliyor mu
  await page.bringToFront();
  await sw.evaluate((id) => sendShow(id, "harika_gidiyor_tebrik"), tabId);
  await frame().locator(".quote").waitFor();
  assert.match(await frame().locator(".quote").innerText(), /çay/);
  step("paket içeriği gösterildi");
  await page.waitForTimeout(2500);

  await ctx.close();
  server.close();
  console.log("E2E: tüm senaryolar geçti ✓");
})().catch((e) => { console.error("E2E HATA:", e.message); process.exit(1); });
