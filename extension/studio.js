const { DURUMLAR, TARZLAR, VARSAYILAN_TARZLAR, GIF_SORGULARI, GIF_SAGLAYICI, sanitizePack, emojiKod } = self.RD;
const $ = (id) => document.getElementById(id);
const store = chrome.storage.local;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

let toastT;
function toast(t) {
  $("toast").textContent = t;
  $("toast").hidden = false;
  clearTimeout(toastT);
  toastT = setTimeout(() => ($("toast").hidden = true), 2600);
}

/* ---------- Tarz & davranış ---------- */
for (const [k, t] of Object.entries(TARZLAR)) {
  $("tarzlar").insertAdjacentHTML("beforeend", `<label class="chip"><input type="checkbox" value="${k}" /><span>${t.emoji} ${t.ad}</span></label>`);
}
$("tarzlar").onchange = (e) => {
  const tarzlar = [...document.querySelectorAll("#tarzlar input:checked")].map((i) => i.value);
  if (!tarzlar.length) { e.target.checked = true; return toast("En az bir tarz seçili kalmalı."); }
  store.set({ tarzlar });
  toast("Tarz kaydedildi");
};
document.querySelectorAll("[name=hassasiyet],[name=siklik]").forEach((r) => (r.onchange = () => { store.set({ [r.name]: r.value }); toast("Kaydedildi"); }));
$("ses").onchange = (e) => store.set({ ses: e.target.checked });

/* ---------- Kart editörü + canlı önizleme ---------- */
for (const [k, d] of Object.entries(DURUMLAR)) $("fDurum").insertAdjacentHTML("beforeend", `<option value="${k}">${d.emoji} ${d.ad} → "${d.baslik}"</option>`);
let secEmoji = "✨";
fetch("anim/list.json").then((r) => r.json()).then((list) => {
  for (const e of list) $("fEmojis").insertAdjacentHTML("beforeend", `<button type="button" aria-pressed="${e === secEmoji}" title="${e}">${e}</button>`);
});
$("fEmojis").onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  secEmoji = b.title;
  $("fEmojis").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b));
  preview();
};

function formItem() {
  const src = $("fSrc").value.trim();
  return {
    id: "benim_" + Date.now().toString(36), durum: $("fDurum").value, tarz: "benim", emoji: secEmoji,
    metin: $("fMetin").value.trim() || "Buraya yazdığın metin kartta böyle görünür.", kaynak: $("fKaynak").value.trim(),
    ...(src ? { src, tip: /\.(mp4|webm)(\?|$)/i.test(src) ? "video" : "gif" } : { tip: "metin" })
  };
}
function preview(item = formItem()) {
  const d = { etiket: item.durum, item, ses: false, host: "", preview: true };
  $("preview").src = "player.html?d=" + encodeURIComponent(JSON.stringify(d));
}
let pt;
["fDurum", "fMetin", "fKaynak", "fSrc"].forEach((id) => $(id).addEventListener("input", () => { clearTimeout(pt); pt = setTimeout(preview, 250); }));
addEventListener("message", (e) => {
  if (e.source === $("preview").contentWindow && e.data && e.data.type === "boy") $("preview").style.height = e.data.h + "px";
});
$("fRandom").onclick = async () => {
  const pool = await (await fetch("pool.json")).json();
  const it = pool[Math.floor(Math.random() * pool.length)];
  preview({ tip: "metin", ...it });
};

$("cardForm").onsubmit = async (e) => {
  e.preventDefault();
  if (!$("fMetin").value.trim() && !$("fSrc").value.trim()) return toast("Bir metin ya da bağlantı yaz.");
  const item = formItem();
  if (item.src && !/^https:\/\//.test(item.src)) return toast("Bağlantı https:// ile başlamalı.");
  const { userCards = [], tarzlar } = await store.get(["userCards", "tarzlar"]);
  userCards.unshift(item);
  const t = tarzlar && tarzlar.length ? tarzlar : VARSAYILAN_TARZLAR;
  await store.set({ userCards, tarzlar: t.includes("benim") ? t : [...t, "benim"] });
  $("fMetin").value = ""; $("fSrc").value = "";
  toast("Kart eklendi, \"Kendi tarzım\" açıldı");
  renderCards(); loadSettings();
};

async function renderCards() {
  const { userCards = [] } = await store.get("userCards");
  const box = $("cards");
  if (!userCards.length) { box.innerHTML = `<div class="empty">Henüz kartın yok. Yukarıdan ilk kartını yaz ✍️</div>`; return; }
  box.innerHTML = userCards.map((c, i) => {
    const d = DURUMLAR[c.durum] || DURUMLAR.beyin_yandi_anlamadi;
    return `<div class="ucard" style="--c:${d.renk}">
      <img src="anim/${emojiKod(c.emoji)}.webp" alt="${esc(c.emoji || "💬")}" />
      <div><div class="t">${esc(c.metin)}</div><div class="m">${d.emoji} ${d.ad}${c.kaynak ? " · " + esc(c.kaynak) : ""}${c.src ? " · 🎬 medya" : ""}</div></div>
      <div style="display:flex;gap:2px"><button class="icon" data-prev="${i}" title="Önizle">👁</button><button class="icon" data-del="${i}" title="Sil">🗑</button></div>
    </div>`;
  }).join("");
  box.querySelectorAll("img").forEach((img) => (img.onerror = () => img.replaceWith(img.alt)));
}
$("cards").onclick = async (e) => {
  const { userCards = [] } = await store.get("userCards");
  const del = e.target.closest("[data-del]"), prev = e.target.closest("[data-prev]");
  if (prev) preview(userCards[+prev.dataset.prev]);
  if (del) { userCards.splice(+del.dataset.del, 1); await store.set({ userCards }); renderCards(); toast("Kart silindi"); }
};

/* ---------- GIF ---------- */
const KEY_YARDIM = {
  giphy: `Anahtar: <a href="https://developers.giphy.com/dashboard/" target="_blank" rel="noopener">developers.giphy.com</a> → Create an App → API. Ücretsiz (beta) anahtar saatte sınırlı istek verir; RefleksDost sonuçları 24 saat önbelleğe aldığı için yeterli.`,
  klipy: `Anahtar: <a href="https://partner.klipy.com/api-keys" target="_blank" rel="noopener">partner.klipy.com</a> → API Keys → Add Platform. Test anahtarı saatte 100 istek verir. (Tenor API 2026'da kapandı; KLIPY onun uyumlu devamı.)`
};
for (const [k, d] of Object.entries(DURUMLAR)) {
  $("kws").insertAdjacentHTML("beforeend", `<label class="kw"><span>${d.emoji} ${d.ad}</span><input type="text" data-kw="${k}" placeholder="${GIF_SORGULARI[k].join(", ")}" /></label>`);
}
async function gifUi() {
  const { gifSaglayici = "giphy", gifKeys = {}, gifKelime = {} } = await store.get(["gifSaglayici", "gifKeys", "gifKelime"]);
  document.querySelector(`[name=saglayici][value=${gifSaglayici}]`).checked = true;
  $("gifKey").value = gifKeys[gifSaglayici] || "";
  $("keyLabel").textContent = `${GIF_SAGLAYICI[gifSaglayici].ad} API anahtarı`;
  $("keyHelp").innerHTML = KEY_YARDIM[gifSaglayici];
  document.querySelectorAll("[data-kw]").forEach((i) => (i.value = gifKelime[i.dataset.kw] || ""));
}
document.querySelectorAll("[name=saglayici]").forEach((r) => (r.onchange = async () => { await store.set({ gifSaglayici: r.value }); gifUi(); }));
$("gifKey").onchange = async () => {
  const { gifSaglayici = "giphy", gifKeys = {} } = await store.get(["gifSaglayici", "gifKeys"]);
  gifKeys[gifSaglayici] = $("gifKey").value.trim();
  await store.set({ gifKeys });
  toast("Anahtar kaydedildi");
};
$("kws").onchange = async (e) => {
  const { gifKelime = {} } = await store.get("gifKelime");
  gifKelime[e.target.dataset.kw] = e.target.value.trim();
  await store.set({ gifKelime });
  toast("Kelimeler kaydedildi");
};
$("gifTest").onclick = async () => {
  const { gifSaglayici = "giphy", gifKeys = {}, gifKelime = {} } = await store.get(["gifSaglayici", "gifKeys", "gifKelime"]);
  const s = GIF_SAGLAYICI[gifSaglayici], key = gifKeys[gifSaglayici];
  if (!key) return toast("Önce API anahtarını yapıştır.");
  const q = (gifKelime.beyin_yandi_anlamadi || GIF_SORGULARI.beyin_yandi_anlamadi[0]).split(",")[0].trim();
  $("gifTestOut").textContent = `"${q}" aranıyor…`;
  $("thumbs").textContent = "";
  try {
    const res = await fetch(s.url(key, q));
    if (!res.ok) throw new Error(res.status === 401 || res.status === 403 ? "anahtar geçersiz" : "HTTP " + res.status);
    const items = s.parse(await res.json(), "beyin_yandi_anlamadi");
    $("gifTestOut").textContent = `✓ ${items.length} sonuç geldi. Çalışıyor!`;
    for (const it of items.slice(0, 6)) {
      const m = document.createElement(it.tip === "video" ? "video" : "img");
      m.src = it.src; if (it.tip === "video") { m.muted = m.loop = m.autoplay = true; m.playsInline = true; }
      $("thumbs").appendChild(m);
    }
  } catch (err) {
    $("gifTestOut").textContent = "✗ Olmadı: " + err.message;
  }
};

/* ---------- Paketler ---------- */
$("export").onclick = async () => {
  const { userCards = [] } = await store.get("userCards");
  if (!userCards.length) return toast("Dışa aktarılacak kartın yok.");
  const blob = new Blob([JSON.stringify({ ad: "RefleksDost paketim", items: userCards }, null, 2)], { type: "application/json" });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "refleksdost-paketim.json" });
  a.click();
  URL.revokeObjectURL(a.href);
};
$("import").onchange = async (e) => {
  try {
    const list = sanitizePack(JSON.parse(await e.target.files[0].text()));
    if (!list.length) throw new Error("geçerli içerik yok");
    const { tarzlar } = await store.get("tarzlar");
    const t = tarzlar && tarzlar.length ? tarzlar : VARSAYILAN_TARZLAR;
    await store.set({ userPack: list, tarzlar: t.includes("benim") ? t : [...t, "benim"] });
    toast(`${list.length} içerik yüklendi`);
    packInfo(); loadSettings();
  } catch (err) {
    toast("Paket okunamadı: " + err.message);
  }
  e.target.value = "";
};
$("clearPack").onclick = async () => { await store.remove("userPack"); packInfo(); toast("Paket kaldırıldı"); };
async function packInfo() {
  const { userPack } = await store.get("userPack");
  $("packInfo").textContent = userPack && userPack.length ? `Yüklü paket: ${userPack.length} içerik` : "Yüklü paket yok";
}

/* ---------- İstatistik ---------- */
async function stats() {
  const { stats = {}, mutedSites = [], ratings = {} } = await store.get(["stats", "mutedSites", "ratings"]);
  $("stats").innerHTML = Object.entries(DURUMLAR).map(([k, d]) =>
    `<div class="stat" style="--c:${d.renk}"><span>${d.emoji} ${d.ad}</span><b>${stats[k] || 0}</b><span>kez</span></div>`).join("");
  const v = Object.values(ratings);
  $("resetRatings").textContent = `👍 ${v.filter((x) => x > 0).length} / 👎 ${v.filter((x) => x < 0).length} tercihi sıfırla`;
  $("muted").innerHTML = mutedSites.length
    ? mutedSites.map((h) => `<span class="pill">${esc(h)}<button class="icon" data-host="${esc(h)}" title="Susturmayı kaldır" style="width:24px;height:24px">✕</button></span>`).join("")
    : `<span class="muted">Yok. Kartta 🔕'ye basınca o site buraya eklenir.</span>`;
}
$("muted").onclick = async (e) => {
  const b = e.target.closest("[data-host]");
  if (!b) return;
  const { mutedSites = [] } = await store.get("mutedSites");
  await store.set({ mutedSites: mutedSites.filter((h) => h !== b.dataset.host) });
  stats();
};
$("resetRatings").onclick = async () => { await store.remove("ratings"); stats(); toast("Tercihler sıfırlandı"); };
$("resetStats").onclick = async () => { await store.remove("stats"); stats(); toast("İstatistik sıfırlandı"); };

async function loadSettings() {
  const st = await store.get(["tarzlar", "hassasiyet", "siklik", "ses"]);
  const secili = st.tarzlar && st.tarzlar.length ? st.tarzlar : VARSAYILAN_TARZLAR;
  document.querySelectorAll("#tarzlar input").forEach((i) => (i.checked = secili.includes(i.value)));
  document.querySelector(`[name=hassasiyet][value=${st.hassasiyet || "orta"}]`).checked = true;
  document.querySelector(`[name=siklik][value=${st.siklik || "normal"}]`).checked = true;
  $("ses").checked = st.ses !== false;
}

loadSettings(); renderCards(); gifUi(); packInfo(); stats(); preview();
chrome.storage.onChanged.addListener((c) => { if (c.stats || c.mutedSites || c.ratings) stats(); });
