const { DURUMLAR, TARZLAR, VARSAYILAN_TARZLAR, choose, emojiKod } = self.RD;
const $ = (id) => document.getElementById(id);
const store = chrome.storage.local;
const ACIKLAMA = {
  beyin_yandi_anlamadi: "Aynı yerde takılıp tekrar okuyorsun",
  uyukluyor_sikildi: "Ekrana boş bakıyorsun",
  panik_odak_kaybi: "Sekmeden sekmeye kaçıyorsun",
  yari_yol: "Metnin yarısına geldin",
  harika_gidiyor_tebrik: "Sonuna kadar okudun"
};
const ORNEK = {
  meme: "Paragraf: 4 satır. Sen: 4. kez okuyorsun.",
  hoca: "\"Ya tutarsa!\" diyerek göle maya çalan Hoca'dan dersler.",
  atasozu: "İki karpuz bir koltuğa sığmaz.",
  alinti: "Her yerde olan, hiçbir yerde değildir. — Seneca",
  mola: "4 sn nefes al, 4 tut, 4 ver.",
  gif: "GIPHY/KLIPY'den gerçek mimler (Stüdyo'dan anahtar ekle)",
  benim: "Kendi yazdığın kartlar ve arkadaşının paketi"
};

for (const [k, d] of Object.entries(DURUMLAR)) {
  $("states").insertAdjacentHTML("beforeend",
    `<div class="st" style="--c:${d.renk}"><img src="anim/${emojiKod(d.emoji)}.webp" alt="" /><b>${d.ad}</b>${ACIKLAMA[k]}</div>`);
  $("tbtns").insertAdjacentHTML("beforeend",
    `<button class="tb" data-d="${k}" style="--c:${d.renk}"><img src="anim/${emojiKod(d.emoji)}.webp" alt="" /><span><b>${d.baslik}</b><small>${ACIKLAMA[k]}</small></span></button>`);
}
for (const [k, t] of Object.entries(TARZLAR)) {
  $("styles").insertAdjacentHTML("beforeend",
    `<label class="style"><input type="checkbox" value="${k}" /><div class="in"><div class="t">${t.emoji} ${t.ad}<i>✓</i></div><div class="s">${ORNEK[k]}</div></div></label>`);
}

let pool = [];
fetch("pool.json").then((r) => r.json()).then((p) => (pool = p.map((i) => ({ tip: "metin", ...i }))));

function show(durum, tarzlar) {
  const item = choose(pool, { durum, tarzlar });
  if (!item) return;
  const f = document.createElement("iframe");
  f.title = "Örnek kart";
  f.src = "player.html?d=" + encodeURIComponent(JSON.stringify({ etiket: durum, item, ses: true, host: "", preview: true }));
  $("stage").replaceChildren(f);
}
addEventListener("message", (e) => {
  const f = $("stage").querySelector("iframe");
  if (f && e.source === f.contentWindow && e.data && e.data.type === "boy") f.style.height = e.data.h + "px";
});

const secili = async () => {
  const { tarzlar } = await store.get("tarzlar");
  return tarzlar && tarzlar.length ? tarzlar : VARSAYILAN_TARZLAR;
};
secili().then((t) => document.querySelectorAll("#styles input").forEach((i) => (i.checked = t.includes(i.value))));

$("styles").onchange = async (e) => {
  const tarzlar = [...document.querySelectorAll("#styles input:checked")].map((i) => i.value);
  if (!tarzlar.length) { e.target.checked = true; return; }
  await store.set({ tarzlar });
  if (e.target.checked && !["gif", "benim"].includes(e.target.value)) {
    const durumlar = Object.keys(DURUMLAR);
    show(durumlar[Math.floor(Math.random() * durumlar.length)], [e.target.value]);
    $("stage").scrollIntoView({ behavior: "smooth", block: "center" });
  }
};
$("tbtns").onclick = async (e) => {
  const b = e.target.closest("[data-d]");
  if (b) show(b.dataset.d, await secili());
};
$("studio").onclick = () => chrome.runtime.openOptionsPage();
