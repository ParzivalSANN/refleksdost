// Uçtan uca test: gerçek Chromium'a eklentiyi yükler ve kullanıcı yolculuğunu baştan sona dener.
// Kullanım: npm i && npx playwright install chromium && npm run e2e
// (Chromium yolu farklıysa: CHROME=<chrome.exe yolu> npm run e2e)
const { chromium } = require(process.env.PW || "playwright-core");
const http = require("http"), fs = require("fs"), path = require("path"), assert = require("assert");

const ROOT = path.join(__dirname, "..");
const EXT = path.join(ROOT, "extension");
const SHOTS = path.join(ROOT, "docs", "img");
fs.mkdirSync(SHOTS, { recursive: true });

// docs/ klasörünü sun: demo.html + GIF testi için küçük bir video
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, "docs", decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!f.startsWith(path.join(ROOT, "docs")) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  const TYPES = { ".mp4": "video/mp4", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".webp": "image/webp" };
  res.setHeader("Content-Type", TYPES[path.extname(f)] || "text/html; charset=utf-8");
  fs.createReadStream(f).pipe(res);
}).listen(8765);

const marks = { t: {} };
const step = (m) => { console.log("•", m); marks[m] = Date.now(); };
const shot = (p, name, opts = {}) => p.screenshot({ path: path.join(SHOTS, name), ...opts });

(async () => {
  const ctx = await chromium.launchPersistentContext("", {
    executablePath: process.env.CHROME,
    headless: false,
    viewport: { width: 1280, height: 760 },
    recordVideo: process.env.RECORD ? { dir: path.join(ROOT, "docs", "raw"), size: { width: 1280, height: 760 } } : undefined,
    // Görünür pencere için: SHOW=1 npm run e2e
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, "--autoplay-policy=no-user-gesture-required", ...(process.env.SHOW ? [] : ["--headless=new"])]
  });
  const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent("serviceworker"));
  const extId = new URL(sw.url()).host;
  const extUrl = (p) => `chrome-extension://${extId}/${p}`;
  step("eklenti yüklendi");

  /* 1) Karşılama sayfası kurulumda kendiliğinden açılır */
  marks.t.ctx = Date.now();
  const welcome = ctx.pages().find((p) => p.url().includes("welcome.html")) || (await ctx.waitForEvent("page", { predicate: (p) => p.url().includes("welcome.html"), timeout: 5000 }));
  await welcome.waitForLoadState();
  await welcome.locator(".st img").first().waitFor();
  await shot(welcome, "welcome.png");
  // Varsayılan tarzlardan "Mim"i kaldır, "Nasreddin Hoca"yı yeniden tıkla -> önizleme
  await welcome.locator(".style:has(input[value=meme])").click();
  await welcome.locator(".style:has(input[value=hoca])").click();
  await welcome.locator(".style:has(input[value=hoca])").click();
  const prev = welcome.frameLocator("#stage iframe");
  await prev.locator(".quote").waitFor();
  const tarzlar = await sw.evaluate(async () => (await chrome.storage.local.get("tarzlar")).tarzlar);
  assert(!tarzlar.includes("meme") && tarzlar.includes("hoca"), "tarz seçimi kaydedilmedi: " + tarzlar);
  await welcome.locator(".tb").nth(3).click();
  await prev.locator(".quote").waitFor();
  await welcome.waitForTimeout(600);
  await shot(welcome, "welcome-dene.png", { fullPage: true });
  step("karşılama: tarz seçimi kaydedildi, önizleme çalışıyor");
  await welcome.close();

  /* 2) Demo makale */
  const page = await ctx.newPage();
  marks.t.page = Date.now();
  await page.goto("http://localhost:8765/demo.html");
  await page.waitForTimeout(1500);
  const frame = () => page.frameLocator("#refleksdost-player");
  const visible = () => page.locator("#refleksdost-player").count();
  const closeCard = async () => { await frame().locator("#close").click(); await page.waitForSelector("#refleksdost-player", { state: "detached" }); };
  const tabId = await sw.evaluate(async () => (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0].id);
  const status = () => sw.evaluate(() => latestStatus);
  // Kart sayfaya eklenince arka plan lastEtiket'i biraz sonra günceller: beklenen etikete dönene kadar bekle
  const etiketOlsun = async (beklenen) => {
    let son;
    for (let i = 0; i < 30; i++) { son = (await status()).lastEtiket; if (son === beklenen) return; await page.waitForTimeout(100); }
    assert.strictEqual(son, beklenen);
  };

  await sw.evaluate(() => chrome.storage.local.set({ tarzlar: ["mola"], siklik: "sik", ses: false }));
  assert(await sw.evaluate((id) => sendShow(id, "panik_odak_kaybi"), tabId), "elle tetikleme başarısız");
  await frame().locator(".quote").waitFor();
  const animOk = await frame().locator(".emoji img").evaluate((i) => i.complete && i.naturalWidth > 0);
  assert(animOk, "animasyonlu emoji yüklenmedi");
  const h = await page.locator("#refleksdost-player").evaluate((f) => parseInt(f.style.height));
  assert(h > 150 && h < 480, "kart boyu içeriğe uymadı: " + h);
  await page.waitForTimeout(700);
  await shot(page, "kart-mola.png");
  step(`mola kartı: animasyonlu emoji ✓, boy ${h}px`);

  await frame().locator("body").press("Escape");
  await page.waitForTimeout(500);
  assert.strictEqual(await visible(), 0, "Esc kartı kapatmadı");
  step("Esc ile kapandı");

  /* 3) 👎 kaydı */
  await sw.evaluate(() => chrome.storage.local.set({ tarzlar: ["hoca"] }));
  await sw.evaluate((id) => sendShow(id, "beyin_yandi_anlamadi"), tabId);
  await frame().locator(".quote").waitFor();
  await page.waitForTimeout(700);
  await shot(page, "kart-hoca.png");
  const shownId = await sw.evaluate(async () => (await chrome.storage.local.get("lastId")).lastId);
  await frame().locator("#down").click();
  let ratings = {};
  for (let i = 0; i < 30 && ratings[shownId] !== -1; i++) { await page.waitForTimeout(100); ratings = (await sw.evaluate(async () => (await chrome.storage.local.get("ratings")).ratings)) || {}; }
  assert.strictEqual(ratings[shownId], -1, "👎 kaydedilmedi");
  await page.waitForSelector("#refleksdost-player", { state: "detached", timeout: 3000 }).catch(() => assert.fail("👎 kartı kapatmadı"));
  step("👎 kaydedildi ve kart kapandı");

  /* 4) GIF yolu (ağsız): sağlayıcı önbelleğini doldur, GIF tarzıyla göster */
  await sw.evaluate(() => chrome.storage.local.set({
    tarzlar: ["gif"], gifSaglayici: "klipy", gifKeys: { klipy: "test" }, gifKelime: { harika_gidiyor_tebrik: "test" },
    "gif:klipy:test": { at: Date.now(), items: [{ id: "klipy_t", durum: "harika_gidiyor_tebrik", tarz: "gif", tip: "video", src: "http://localhost:8765/demo.mp4", metin: "kutlama", kaynak: "KLIPY" }] }
  }));
  await sw.evaluate((id) => sendShow(id, "harika_gidiyor_tebrik"), tabId);
  await frame().locator("video").waitFor();
  await page.waitForTimeout(1200);
  assert(await frame().locator("video").evaluate((v) => !v.paused && v.readyState > 2), "GIF videosu oynamadı");
  assert.match(await frame().locator("#credit").innerText(), /KLIPY/);
  await shot(page, "kart-gif.png");
  await closeCard();
  step("GIF tarzı: video oynuyor, KLIPY atfı görünüyor");

  /* 5) Otomatik: hızlı kaydırma -> odak kaybı */
  await sw.evaluate(() => chrome.storage.local.set({ tarzlar: ["meme", "hoca", "atasozu", "alinti", "mola"] }));
  await sw.evaluate(() => chrome.storage.session.set({ lastTriggerAt: 0 }));
  await page.mouse.move(600, 400);
  for (let i = 0; i < 8; i++) { await page.mouse.wheel(0, i % 2 ? -2500 : 2500); await page.waitForTimeout(60); }
  await page.waitForSelector("#refleksdost-player", { timeout: 8000 });
  await etiketOlsun("panik_odak_kaybi");
  await frame().locator(".quote").waitFor();
  await page.waitForTimeout(700);
  await shot(page, "oto-panik.png");
  await closeCard();
  step("otomatik: hızlı kaydırma -> odak kaybı");

  /* 5b) Otomatik: fareyle iki daire -> anlamadım (beklemeden) */
  // savrulmanın kuyruğu (yumuşak kaydırma) bitene, panik skoru sıfırlanana kadar bekle
  for (let i = 0; i < 20 && ((await status()).skor || {}).panik_odak_kaybi > 0; i++) await page.waitForTimeout(1000);
  await page.waitForTimeout(500);
  await sw.evaluate(() => chrome.storage.session.set({ lastTriggerAt: 0 }));
  for (let tur = 0; tur < 2; tur++)
    for (let a = 0; a <= 360; a += 15) await page.mouse.move(500 + 70 * Math.cos((a * Math.PI) / 180), 380 + 70 * Math.sin((a * Math.PI) / 180), { steps: 2 });
  await etiketOlsun("beyin_yandi_anlamadi");
  await closeCard();
  step("otomatik: fareyle 2 daire -> anlamadım");

  /* 6) Otomatik: hareketsizlik -> sıkıldı */
  await page.waitForTimeout(3500); // kaydırmanın son özetini boşa çıkar
  await sw.evaluate(() => chrome.storage.session.set({ lastTriggerAt: 0 }));
  step("~50 sn hareketsiz bekleniyor…");
  await page.waitForSelector("#refleksdost-player", { timeout: 75000 });
  await etiketOlsun("uyukluyor_sikildi");
  await frame().locator(".quote").waitFor();
  await page.waitForTimeout(700);
  await shot(page, "oto-sikildi.png");
  await closeCard();
  step("otomatik: hareketsizlik -> sıkıldı");

  /* 7) Otomatik: yarıladın (bekleme süresine takılmaz) -> bitirdin */
  await page.evaluate(() => scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * 0.52));
  await page.waitForSelector("#refleksdost-player", { timeout: 8000 });
  await etiketOlsun("yari_yol");
  step("otomatik: yarıladın");
  await frame().locator(".quote").waitFor();
  await page.waitForTimeout(700);
  await shot(page, "oto-yari.png");
  await closeCard();
  await page.waitForTimeout(400);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForSelector("#refleksdost-player", { timeout: 30000 });
  await etiketOlsun("harika_gidiyor_tebrik");
  await frame().locator(".quote").waitFor();
  await page.waitForTimeout(700);
  await shot(page, "oto-bitirdi.png");
  step("otomatik: yarıladın -> bitirdin (Zeigarnik + Peak-End; tebrik için ≥90 sn odak şartı)");

  /* 8) 🔕 bu sitede sustur */
  await frame().locator("#mute").click();
  let muted;
  for (let i = 0; i < 30 && !muted; i++) { await page.waitForTimeout(100); muted = await sw.evaluate(async () => (await chrome.storage.local.get("mutedSites")).mutedSites); }
  assert.deepStrictEqual(muted, ["localhost"]);
  step("site susturuldu");

  /* 9) Popup: canlı skorlar */
  const popup = await ctx.newPage();
  marks.t.popup = Date.now();
  await popup.setViewportSize({ width: 340, height: 660 });
  await popup.goto(extUrl("popup.html"));
  await page.bringToFront(); await page.waitForTimeout(3500); await popup.bringToFront();
  await popup.locator(".row").first().waitFor();
  assert.strictEqual(await popup.locator(".row").count(), 5);
  await popup.waitForTimeout(600);
  await shot(popup, "popup.png", { fullPage: true });
  step("popup: 5 karar skoru görünüyor");

  /* 10) Tarz Stüdyosu: kart ekle, önizle, paket içe aktar */
  const studio = await ctx.newPage();
  marks.t.studio = Date.now();
  await studio.goto(extUrl("studio.html"));
  await studio.locator("#fEmojis button").first().waitFor();
  await studio.selectOption("#fDurum", "uyukluyor_sikildi");
  await studio.locator("#fEmojis button[title='☕']").click();
  await studio.fill("#fMetin", "Kahve molası! Fizik hocası bile 5 dakika ara verirdi.");
  await studio.fill("#fKaynak", "Sınıf iç şakası");
  await studio.waitForTimeout(600);
  assert.match(await studio.frameLocator("#preview").locator(".quote").innerText(), /Kahve molası/);
  await studio.locator("#cardForm button[type=submit]").click();
  await studio.locator(".ucard").first().waitFor();
  const st = await sw.evaluate(async () => chrome.storage.local.get(["userCards", "tarzlar"]));
  assert.strictEqual(st.userCards.length, 1);
  assert(st.tarzlar.includes("benim"), "kart eklenince Kendi tarzım açılmadı");
  await studio.locator("#import").setInputFiles(path.join(ROOT, "packs", "ornek-paket.json"));
  await studio.locator("#packInfo", { hasText: "içerik" }).waitFor();
  await studio.waitForTimeout(500);
  await shot(studio, "studio.png");
  await studio.locator("#gif").scrollIntoViewIfNeeded();
  await shot(studio, "studio-gif.png");
  step("stüdyo: kart eklendi + önizleme + paket içe aktarıldı");

  // Kendi kartı gerçekten seçiliyor mu?
  await sw.evaluate(() => chrome.storage.local.set({ tarzlar: ["benim"], ratings: {} }));
  await page.bringToFront();
  let gotMine = false;
  for (let i = 0; i < 8 && !gotMine; i++) {
    await sw.evaluate((id) => sendShow(id, "uyukluyor_sikildi"), tabId);
    await frame().locator(".quote").waitFor();
    gotMine = /Kahve molası/.test(await frame().locator(".quote").innerText());
  }
  assert(gotMine, "kendi kartı havuzdan seçilmedi");
  await page.waitForTimeout(700);
  await shot(page, "kart-benim.png");
  step("kendi kartın gösterildi");

  /* 11) Tanıtım sayfası: aynı karar fonksiyonu ziyaretçinin davranışıyla çalışır */
  const site = await ctx.newPage();
  await site.goto("http://localhost:8765/index.html");
  await site.locator(".row.s").first().waitFor();
  assert.strictEqual(await site.locator(".row.s").count(), 5);
  await site.evaluate(() => scrollTo(0, document.querySelector("#nasil").offsetTop - 40));
  step("tanıtım sayfası: ~50 sn hareketsiz bekleniyor…");
  await site.waitForSelector("#rdCard:not([hidden])", { timeout: 80000 });
  assert.match(await site.locator("#verdict").innerText(), /Sıkıldı/);
  await site.waitForTimeout(700);
  await shot(site, "site-canli.png");
  step("tanıtım sayfası: canlı karar fişi + kart çalışıyor");

  if (process.env.RECORD) fs.writeFileSync(path.join(ROOT, "docs", "raw", "marks.json"), JSON.stringify(marks, null, 1));
  await ctx.close();
  server.close();
  console.log("E2E: tüm senaryolar geçti ✓");
})().catch((e) => { console.error("E2E HATA:", e.message); process.exit(1); });
