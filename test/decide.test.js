// node test/decide.test.js — çekirdek (core.js) birim testleri, bağımlılık yok
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const RD = require("../extension/core.js");
const { decide, choose, sanitizePack, emojiKod, GIF_SAGLAYICI, DURUMLAR, VARSAYILAN_TARZLAR } = RD;
const EXT = path.join(__dirname, "..", "extension");

let n = 0;
const t = (ad, fn) => { fn(); n++; };

/* --- decide: sabit 5 etiket + sus, deterministik --- */
const base = { idle_seconds: 0, same_spot_seconds: 0, mouse_circles_30s: 0, back_scrolls_30s: 0, selections_30s: 0,
  fast_scroll: false, media_playing: false, read_progress: 0.3, focus_seconds: 30, tab_switches_10s: 0, half_shown: false, end_shown: false };
const k = (o, esik) => decide({ ...base, ...o }, esik).etiket;

t("normal okuma -> sus", () => assert.strictEqual(k({}), null));
t("uzun hareketsizlik -> sıkıldı", () => assert.strictEqual(k({ idle_seconds: 60 }), "uyukluyor_sikildi"));
t("video izliyorsa sıkılmamıştır", () => assert.strictEqual(k({ idle_seconds: 60, media_playing: true }), null));
t("sekme kaçışı -> odak kaybı", () => assert.strictEqual(k({ tab_switches_10s: 4 }), "panik_odak_kaybi"));
t("hızlı kaydırma -> odak kaybı", () => assert.strictEqual(k({ fast_scroll: true }), "panik_odak_kaybi"));
t("takılma + daire -> anlamadı", () => assert.strictEqual(k({ same_spot_seconds: 30, mouse_circles_30s: 1 }), "beyin_yandi_anlamadi"));
t("takılma + geri dönme -> anlamadı", () => assert.strictEqual(k({ same_spot_seconds: 30, back_scrolls_30s: 2 }), "beyin_yandi_anlamadi"));
t("takılma + 2 seçim -> anlamadı", () => assert.strictEqual(k({ same_spot_seconds: 30, selections_30s: 2 }), "beyin_yandi_anlamadi"));
t("tek jest yetmez", () => assert.strictEqual(k({ same_spot_seconds: 5, mouse_circles_30s: 1 }), null));
t("yarı yol (Zeigarnik)", () => assert.strictEqual(k({ read_progress: 0.5, focus_seconds: 70 }), "yari_yol"));
t("yarı yol bir kez", () => assert.strictEqual(k({ read_progress: 0.5, focus_seconds: 70, half_shown: true }), null));
t("sona hızlı atlamak yarı yol sayılmaz", () => assert.strictEqual(k({ read_progress: 0.5, focus_seconds: 10 }), null));
t("bitirdi (Peak-End)", () => assert.strictEqual(k({ read_progress: 0.97, focus_seconds: 120 }), "harika_gidiyor_tebrik"));
t("bitirdi bir kez", () => assert.strictEqual(k({ read_progress: 0.97, focus_seconds: 120, end_shown: true }), null));
t("hızlıca sona atlamak tebrik değil", () => assert.strictEqual(k({ read_progress: 0.97, focus_seconds: 10 }), null));
t("hassasiyet eşiği", () => {
  const s = { idle_seconds: 46 }; // skor 0.65
  assert.strictEqual(k(s, 0.7), null);
  assert.strictEqual(k(s, 0.55), "uyukluyor_sikildi");
});
t("deterministik", () => assert.deepStrictEqual(decide({ ...base, idle_seconds: 50 }), decide({ ...base, idle_seconds: 50 })));

/* --- choose: tarz filtresi, tekrar yok, 👎 ağırlığı --- */
const items = [
  { id: "a", durum: "yari_yol", tarz: "meme" },
  { id: "b", durum: "yari_yol", tarz: "meme" },
  { id: "c", durum: "yari_yol", tarz: "hoca" },
  { id: "g", durum: "yari_yol", tarz: "gif" }
];
t("tarz filtresi", () => assert.strictEqual(choose(items, { durum: "yari_yol", tarzlar: ["hoca"] }).id, "c"));
t("son gösterilen tekrar edilmez", () => {
  for (let i = 0; i < 50; i++) assert.notStrictEqual(choose(items, { durum: "yari_yol", tarzlar: ["meme"], lastId: "a" }).id, "a");
});
t("tarz boş kalırsa GIF olmayan içeriğe düşer", () => {
  const r = choose(items, { durum: "yari_yol", tarzlar: ["benim"] });
  assert(r && r.tarz !== "gif");
});
t("👎 ağırlığı ~%9'a düşer", () => {
  let a = 0;
  // rastgelelik yerine eşit aralıklı rnd: sonuç kesin ağırlık oranıdır (0.1 / 1.1 ≈ %9)
  const N = 1000;
  for (let i = 0; i < N; i++) if (choose(items, { durum: "yari_yol", tarzlar: ["meme"], ratings: { a: -1 }, rnd: () => (i + 0.5) / N }).id === "a") a++;
  assert(a >= 80 && a <= 100, "👎 ağırlığı beklenmedik: " + a);
});
t("durum yoksa null", () => assert.strictEqual(choose(items, { durum: "panik_odak_kaybi", tarzlar: ["meme"] }), null));

/* --- GIF ayrıştırıcıları --- */
t("GIPHY yanıtı", () => {
  const r = GIF_SAGLAYICI.giphy.parse({ data: [{ id: "x", title: "ok", images: { fixed_height: { mp4: "https://m/x.mp4" } } }, { id: "y", images: {} }] }, "yari_yol");
  assert.deepStrictEqual(r.map((i) => [i.id, i.tip, i.src, i.tarz]), [["giphy_x", "video", "https://m/x.mp4", "gif"]]);
});
t("KLIPY (Tenor v2) yanıtı", () => {
  const r = GIF_SAGLAYICI.klipy.parse({ results: [
    { id: 1, content_description: "a", media_formats: { mp4: { url: "https://k/1.mp4" } } },
    { id: 2, media_formats: { tinygif: { url: "https://k/2.gif" } } },
    { id: 3, media_formats: {} }
  ] }, "panik_odak_kaybi");
  assert.deepStrictEqual(r.map((i) => [i.id, i.tip, i.src]), [["klipy_1", "video", "https://k/1.mp4"], ["klipy_2", "gif", "https://k/2.gif"]]);
});
t("API anahtarı URL'de kodlanır", () => assert(GIF_SAGLAYICI.klipy.url("a&b", "x y").includes("key=a%26b&q=x%20y")));

/* --- sanitizePack: güvenilmeyen girdi --- */
t("paket doğrulama", () => {
  const r = sanitizePack({ items: [
    { durum: "yari_yol", metin: "iyi" },
    { durum: "yok", metin: "x" },
    { durum: "yari_yol", src: "javascript:alert(1)" },
    { durum: "yari_yol", src: "http://insecure/x.gif" },
    { durum: "yari_yol", src: "https://ok/x.mp4" },
    { durum: "yari_yol", metin: "a".repeat(1000), extra: "<script>" }
  ] });
  assert.strictEqual(r.length, 3);
  assert.strictEqual(r[1].tip, "video");
  assert.strictEqual(r[2].metin.length, 280);
  assert(!("extra" in r[2]));
  assert(r.every((i) => i.tarz === "benim" && i.id.startsWith("benim_")));
});

/* --- emoji kodu --- */
t("emoji kodu", () => {
  assert.strictEqual(emojiKod("😵‍💫"), "1f635_200d_1f4ab");
  assert.strictEqual(emojiKod("☕️"), "2615");
});

/* --- algılayıcılar: daire --- */
const { createCircleTracker, createScrollTracker } = RD;
// Elips/daire yolu üret: derece cinsinden yay, adım başına ms
function yol({ deg = 360, r = 60, ry = r, step = 12, ms = 16, cx = 400, cy = 300, ters = false }) {
  const pts = [];
  for (let a = 0, t = 0; a <= deg; a += step, t += ms) {
    const rad = ((ters ? -a : a) * Math.PI) / 180;
    pts.push([cx + r * Math.cos(rad), cy + ry * Math.sin(rad), t]);
  }
  return pts;
}
const daireSay = (pts) => { const f = createCircleTracker(); return pts.filter(([x, y, t]) => f(x, y, t)).length; };
t("daire: tam tur algılanır", () => assert.strictEqual(daireSay(yol({})), 1));
t("daire: ters yön de algılanır", () => assert.strictEqual(daireSay(yol({ ters: true })), 1));
t("daire: hızlı çizilen küçük daire", () => assert.strictEqual(daireSay(yol({ r: 25, step: 30, ms: 8 })), 1));
t("daire: yavaş çizilen büyük elips", () => assert.strictEqual(daireSay(yol({ r: 160, ry: 70, step: 4, ms: 30 })), 1));
t("daire: kapanmayan %90'lık tur yeter", () => assert.strictEqual(daireSay(yol({ deg: 330 })), 1));
t("daire: iki tur = iki daire", () => assert.strictEqual(daireSay(yol({ deg: 720 })), 2));
t("daire: uzaktan gelip (keskin girişle) çizilen 2 tur = 2 daire", () => {
  // gerçek tarayıcıdaki gibi: tam sayı koordinatlar, ara noktalar, ekranın öbür ucundan giriş
  for (const [sx, sy] of [[1100, 600], [600, 400], [100, 100], [570, 380]]) {
    let px = sx, py = sy; const pts = [];
    for (let tur = 0; tur < 2; tur++) for (let a = 0; a <= 360; a += 15) {
      const x = 500 + 70 * Math.cos((a * Math.PI) / 180), y = 380 + 70 * Math.sin((a * Math.PI) / 180);
      for (let s = 1; s <= 2; s++) pts.push([Math.round(px + ((x - px) * s) / 2), Math.round(py + ((y - py) * s) / 2), pts.length * 8]);
      px = x; py = y;
    }
    assert.strictEqual(daireSay(pts), 2, `başlangıç ${sx},${sy}`);
  }
});
t("daire: yarım tur yetmez", () => assert.strictEqual(daireSay(yol({ deg: 180 })), 0));
t("daire: düz çizgi ve zikzak daire değil", () => {
  const duz = Array.from({ length: 60 }, (_, i) => [100 + i * 10, 200, i * 16]);
  const zik = Array.from({ length: 80 }, (_, i) => [100 + i * 8, 200 + (i % 2 ? 30 : -30), i * 16]);
  const salla = Array.from({ length: 80 }, (_, i) => [300 + (i % 2 ? 40 : -40), 200, i * 16]);
  assert.strictEqual(daireSay(duz) + daireSay(zik) + daireSay(salla), 0);
});
t("daire: ortada 1 sn duraklama jesti böler", () => {
  const p = yol({ deg: 200 }), q = yol({ deg: 200, cx: 400 }).map(([x, y, tt]) => [x, y, tt + 2000]);
  assert.strictEqual(daireSay(p.concat(q)), 0);
});

/* --- algılayıcılar: hızlı kaydırma --- */
const kaydir = (seq) => { const f = createScrollTracker(); return seq.filter(([y, tt]) => f(y, tt)).length; };
t("kaydırma: 1 sn'de hızla aşağı -> hızlı", () => assert(kaydir(Array.from({ length: 20 }, (_, i) => [i * 80, i * 40])) >= 1));
t("kaydırma: aşağı-yukarı savurma (net ~0) -> hızlı", () => {
  const seq = []; let y = 0, tt = 0;
  for (let k = 0; k < 6; k++) for (let i = 0; i < 4; i++) { y += k % 2 ? -100 : 100; tt += 40; seq.push([y, tt]); }
  assert(kaydir(seq) >= 1);
});
t("kaydırma: kullanıcı başlatmadıysa (sayfanın kendi kaydırması) sayılmaz", () => {
  const f = createScrollTracker();
  const hizli = Array.from({ length: 20 }, (_, i) => [i * 80, i * 40]);
  assert.strictEqual(hizli.filter(([y, tt]) => f(y, tt, false)).length, 0);
  // sonra kullanıcı kaydırınca, önceki atlamalar yola eklenmez: yalnız gerçek hareket sayılır
  assert.strictEqual(f(1600, 900, true), false);
});
t("kaydırma: normal okuma hızlı sayılmaz", () => assert.strictEqual(kaydir(Array.from({ length: 30 }, (_, i) => [i * 120, i * 1500])), 0));
t("kaydırma: sürekli ama sakin (300 px/sn) hızlı sayılmaz", () => assert.strictEqual(kaydir(Array.from({ length: 100 }, (_, i) => [i * 15, i * 50])), 0));
t("karar: arka arkaya 2 daire tek başına 'anlamadım'", () => assert.strictEqual(k({ mouse_circles_30s: 2 }), "beyin_yandi_anlamadi"));
t("karar: 20 sn takılma + 1 daire 'anlamadım'", () => assert.strictEqual(k({ same_spot_seconds: 20, mouse_circles_30s: 1 }), "beyin_yandi_anlamadi"));

/* --- havuz bütünlüğü --- */
t("havuz: her durum × tarz en az 3 içerik, emoji dosyası var, id'ler eşsiz", () => {
  const pool = JSON.parse(fs.readFileSync(path.join(EXT, "pool.json"), "utf8"));
  assert.strictEqual(new Set(pool.map((i) => i.id)).size, pool.length);
  for (const d of Object.keys(DURUMLAR)) for (const tz of VARSAYILAN_TARZLAR)
    assert(pool.filter((i) => i.durum === d && i.tarz === tz).length >= 3, `${d}/${tz} < 3`);
  for (const i of pool) assert(fs.existsSync(path.join(EXT, "anim", emojiKod(i.emoji) + ".webp")), "emoji yok: " + i.emoji);
  for (const d of Object.values(DURUMLAR)) assert(fs.existsSync(path.join(EXT, "anim", emojiKod(d.emoji) + ".webp")));
});

console.log(`core: ${n} test geçti ✓`);
