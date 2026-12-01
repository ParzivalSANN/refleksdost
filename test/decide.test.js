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
t("👎 ağırlığı ~%3'e düşer", () => {
  let a = 0;
  for (let i = 0; i < 2000; i++) if (choose(items, { durum: "yari_yol", tarzlar: ["meme"], ratings: { a: -1 } }).id === "a") a++;
  assert(a < 200, "👎 içerik çok sık seçildi: " + a);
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
