const ADLAR = {
  beyin_yandi_anlamadi: ["🤯", "Anlamadı"],
  uyukluyor_sikildi: ["😴", "Sıkıldı"],
  panik_odak_kaybi: ["😵‍💫", "Odak kaybı"],
  harika_gidiyor_tebrik: ["🎉", "Bitirdi"]
};
const DURUMLAR = Object.keys(ADLAR);
const TIPLER = ["video", "gif", "metin"];
const $ = (id) => document.getElementById(id);
const say = (t) => ($("feedback").textContent = t);

chrome.storage.local.get(["enabled", "tarz", "siklik", "ses", "giphyKey", "giphyKelime", "userPack"], (st) => {
  $("enabled").checked = st.enabled !== false;
  $("ses").checked = st.ses !== false;
  document.querySelector(`[name=tarz][value=${st.tarz || "karisik"}]`).checked = true;
  document.querySelector(`[name=siklik][value=${st.siklik || "normal"}]`).checked = true;
  $("giphyKey").value = st.giphyKey || "";
  $("giphyKelime").value = st.giphyKelime || "";
  if (st.userPack) $("packInfo").textContent = `Yüklü paket: ${st.userPack.length} içerik`;
});

$("enabled").onchange = (e) => chrome.storage.local.set({ enabled: e.target.checked });
$("ses").onchange = (e) => chrome.storage.local.set({ ses: e.target.checked });
$("giphyKey").onchange = (e) => chrome.storage.local.set({ giphyKey: e.target.value.trim() });
$("giphyKelime").onchange = (e) => chrome.storage.local.set({ giphyKelime: e.target.value.trim() });
document.querySelectorAll("[name=tarz]").forEach((r) => (r.onchange = () => {
  chrome.storage.local.set({ tarz: r.value });
  if (r.value === "giphy" && !$("giphyKey").value) { $("giphyKey").closest("details").open = true; say("GIPHY için aşağıya anahtar ekle."); }
}));
document.querySelectorAll("[name=siklik]").forEach((r) => (r.onchange = () => chrome.storage.local.set({ siklik: r.value })));
$("unmuteSites").onclick = () => { chrome.storage.local.set({ mutedSites: [] }); say("Tüm siteler yeniden açık."); };

// Paket içe aktarma: güvenilmeyen girdi -> sadece bilinen alanları al
$("pack").onchange = async (e) => {
  try {
    const raw = JSON.parse(await e.target.files[0].text());
    const list = (Array.isArray(raw) ? raw : raw.items || [])
      .filter((i) => DURUMLAR.includes(i.durum) && TIPLER.includes(i.tip))
      .filter((i) => i.tip === "metin" ? typeof i.metin === "string" : /^https:\/\//.test(i.src || ""))
      .slice(0, 500)
      .map((i, k) => ({
        id: "pack_" + (i.id || k), durum: i.durum, tarz: "paketim", tip: i.tip,
        src: i.src, metin: String(i.metin || "").slice(0, 200), emoji: String(i.emoji || "").slice(0, 8),
        kaynak: String(i.kaynak || "").slice(0, 80)
      }));
    if (!list.length) throw new Error("geçerli içerik yok");
    await chrome.storage.local.set({ userPack: list, tarz: "paketim" });
    document.querySelector("[name=tarz][value=paketim]").checked = true;
    $("packInfo").textContent = `Yüklü paket: ${list.length} içerik`;
    say(`${list.length} içerik yüklendi, tarz: Paketim`);
  } catch (err) {
    say("Paket okunamadı: " + err.message);
  }
};

function render(st) {
  if (!st || !st.skor) return;
  const best = st.karar;
  $("skorlar").innerHTML = "";
  for (const k of DURUMLAR) {
    const p = Math.round((st.skor[k] || 0) * 100);
    const row = document.createElement("div");
    row.className = "row" + (k === best ? " win" : "");
    row.title = ADLAR[k][1];
    row.innerHTML = `<span>${ADLAR[k][0]}</span><div class="meter"><i style="width:${p}%"></i></div><span class="pct">${p}%</span>`;
    $("skorlar").appendChild(row);
  }
  $("verdict").textContent = best
    ? `Karar: ${ADLAR[best][1]} → içerik patlatılıyor`
    : "Karar: sus (hiçbir skor %70 eşiğini geçmedi)";
}
const refresh = () => chrome.runtime.sendMessage({ type: "get_status" }, (st) => { void chrome.runtime.lastError; render(st); });
refresh();
setInterval(refresh, 1000);

document.querySelectorAll("[data-etiket]").forEach((btn) => (btn.onclick = async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  say("Gönderiliyor…");
  chrome.runtime.sendMessage({ type: "manual_trigger", etiket: btn.dataset.etiket, tabId: tab && tab.id }, (r) => {
    void chrome.runtime.lastError;
    say(r && r.ok ? "Gösterildi ✓" : "Bu sekmede çalışmaz (chrome:// veya mağaza sayfası). Normal bir site aç.");
  });
}));
