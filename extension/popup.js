const { DURUMLAR, TARZLAR, VARSAYILAN_TARZLAR, emojiKod } = self.RD;
const $ = (id) => document.getElementById(id);
const say = (t) => ($("feedback").textContent = t);
const set = (o) => chrome.storage.local.set(o);

// Tarz çipleri (çoklu seçim)
for (const [k, t] of Object.entries(TARZLAR)) {
  $("tarzlar").insertAdjacentHTML("beforeend",
    `<label class="chip"><input type="checkbox" value="${k}" /><span>${t.emoji} ${t.ad}</span></label>`);
}
// Elle tetikleme düğmeleri
for (const [k, d] of Object.entries(DURUMLAR)) {
  $("triggers").insertAdjacentHTML("beforeend",
    `<button class="trig" data-etiket="${k}" style="--c:${d.renk}" title="${d.baslik}"><img src="anim/${emojiKod(d.emoji)}.webp" alt="" />${d.ad}</button>`);
}

chrome.storage.local.get(["enabled", "tarzlar", "siklik", "ses", "snoozeUntil", "gifKeys", "gifSaglayici"], (st) => {
  $("enabled").checked = st.enabled !== false;
  $("ses").checked = st.ses !== false;
  const secili = st.tarzlar && st.tarzlar.length ? st.tarzlar : VARSAYILAN_TARZLAR;
  document.querySelectorAll("#tarzlar input").forEach((i) => (i.checked = secili.includes(i.value)));
  document.querySelector(`[name=siklik][value=${st.siklik || "normal"}]`).checked = true;
  renderSnooze(st.snoozeUntil || 0);
});

$("enabled").onchange = (e) => set({ enabled: e.target.checked });
$("ses").onchange = (e) => set({ ses: e.target.checked });
document.querySelectorAll("[name=siklik]").forEach((r) => (r.onchange = () => set({ siklik: r.value })));
$("tarzlar").onchange = async (e) => {
  const tarzlar = [...document.querySelectorAll("#tarzlar input:checked")].map((i) => i.value);
  if (!tarzlar.length) { e.target.checked = true; say("En az bir tarz seçili kalmalı."); return; }
  set({ tarzlar });
  if (e.target.value === "gif" && e.target.checked) {
    const { gifKeys = {}, gifSaglayici = "giphy" } = await chrome.storage.local.get(["gifKeys", "gifSaglayici"]);
    if (!gifKeys[gifSaglayici]) say("GIF için Stüdyo'dan ücretsiz API anahtarı ekle →");
  }
  if (e.target.value === "benim" && e.target.checked) {
    const { userCards = [], userPack = [] } = await chrome.storage.local.get(["userCards", "userPack"]);
    if (!userCards.length && !userPack.length) say("Stüdyo'da kendi kartlarını yaz →");
  }
};

function renderSnooze(until) {
  const on = until > Date.now();
  $("snoozeText").textContent = on
    ? `Ara verildi, ${new Date(until).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}'e kadar sessiz.`
    : "Toplantıdasın ya da ders anlatıyorsun?";
  $("snooze").textContent = on ? "▶ Devam et" : "⏸ 1 saat ara";
  $("snooze").onclick = () => {
    const v = on ? 0 : Date.now() + 3600000;
    set({ snoozeUntil: v });
    renderSnooze(v);
  };
}

$("studio").onclick = () => chrome.runtime.openOptionsPage();

function render(st) {
  if (!st || !st.skor) return;
  const esik = st.esik || 0.7;
  $("skorlar").textContent = "";
  for (const [k, d] of Object.entries(DURUMLAR)) {
    const p = Math.round((st.skor[k] || 0) * 100);
    $("skorlar").insertAdjacentHTML("beforeend",
      `<div class="row${k === st.karar ? " win" : ""}" style="--c:${d.renk}">
        <span>${d.emoji}</span><span>${d.ad}</span>
        <div class="track"><b style="width:${p}%"></b><span class="esik" style="left:${esik * 100}%"></span></div>
        <span class="pct">${p}%</span></div>`);
  }
  // Karar verildi ama kart çıkmadıysa nedenini ve çözümünü söyle
  const ENGEL = {
    bekleme: (e) => `ama sıklık beklemesi var: <b>${e.sn} sn</b> (Sık'a alarak kısalt)`,
    kart_acik: () => "kart zaten açık",
    kisa_sayfa: () => "ama bu sayfa kısa (3000 karakterden az metin)",
    yaziyor: () => "ama bir kutuya yazı yazıyorsun",
    susturuldu: (e) => `ama <b>${e.host}</b> susturulmuş (Stüdyo → İstatistik'ten aç)`,
    ara: () => "ama ara verildi (yukarıdan devam et)",
    kapali: () => "ama otomatik algılama kapalı (sağ üstteki anahtar)"
  };
  const e = st.engel;
  $("verdict").innerHTML = st.karar
    ? `Karar: <b>${DURUMLAR[st.karar].ad}</b> → ${e && ENGEL[e.engel] ? ENGEL[e.engel](e) : "kart gösterildi"}`
    : `Karar: <b>sus</b> · hiçbir skor %${Math.round(esik * 100)} eşiğini geçmedi`;
}
const refresh = () => chrome.runtime.sendMessage({ type: "get_status" }, (st) => { void chrome.runtime.lastError; render(st); });
refresh();
setInterval(refresh, 1000);

$("triggers").onclick = async (e) => {
  const btn = e.target.closest("[data-etiket]");
  if (!btn) return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  say("Gönderiliyor…");
  chrome.runtime.sendMessage({ type: "manual_trigger", etiket: btn.dataset.etiket, tabId: tab && tab.id }, (r) => {
    void chrome.runtime.lastError;
    say(r && r.ok ? "Gösterildi ✓" : "Bu sekmede çalışmaz. Normal bir web sitesi aç.");
  });
};
