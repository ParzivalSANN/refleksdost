// RefleksDost – System One karar katmanı (service worker).
// Serbest içerik ÜRETMEZ: 5 sabit etiketten birini (ya da "sus") seçer,
// sonra sabit havuzdan o etiket + kullanıcının tarzlarına uyan tek içeriği çeker.
importScripts("core.js");
const { DURUMLAR, VARSAYILAN_TARZLAR, HASSASIYET, SIKLIK_MS, GIF_SORGULARI, GIF_SAGLAYICI, decide, choose, sanitizePack } = self.RD;

let tabSwitches = [];
let activeTabId = null;
let latestStatus = { skor: null, karar: null, lastEtiket: null };
let poolCache = null;

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === "install") chrome.tabs.create({ url: "welcome.html" });
});

chrome.tabs.onActivated.addListener(({ tabId }) => {
  if (activeTabId !== null && activeTabId !== tabId) tabSwitches.push(Date.now());
  activeTabId = tabId;
});

function switches10s() {
  const now = Date.now();
  tabSwitches = tabSwitches.filter((t) => now - t <= 10000);
  return tabSwitches.length;
}

async function bundledPool() {
  if (!poolCache) poolCache = await (await fetch(chrome.runtime.getURL("pool.json"))).json();
  return poolCache;
}

// GIF: durum için bir sorgu seç (kullanıcının kelimesi ya da ReactionGIF kategorisi), 24 saat önbellekle.
async function gifItems(durum, st) {
  const saglayici = GIF_SAGLAYICI[st.gifSaglayici || "giphy"];
  const key = (st.gifKeys || {})[st.gifSaglayici || "giphy"];
  if (!saglayici || !key) return [];
  const ozel = ((st.gifKelime || {})[durum] || "").trim();
  const sorgular = ozel ? ozel.split(",").map((s) => s.trim()).filter(Boolean) : GIF_SORGULARI[durum];
  const q = sorgular[Math.floor(Math.random() * sorgular.length)];
  const cacheKey = `gif:${st.gifSaglayici || "giphy"}:${q}`;
  const cached = (await chrome.storage.local.get(cacheKey))[cacheKey];
  if (cached && Date.now() - cached.at < 864e5) return cached.items;
  try {
    const res = await fetch(saglayici.url(key, q));
    if (!res.ok) throw new Error("HTTP " + res.status);
    const items = saglayici.parse(await res.json(), durum);
    await chrome.storage.local.set({ [cacheKey]: { at: Date.now(), items } });
    return items;
  } catch (err) {
    console.warn("RefleksDost GIF:", err.message);
    return [];
  }
}

async function pickContent(durum) {
  const st = await chrome.storage.local.get(["tarzlar", "userCards", "userPack", "ratings", "lastId", "gifSaglayici", "gifKeys", "gifKelime"]);
  const tarzlar = st.tarzlar && st.tarzlar.length ? st.tarzlar : VARSAYILAN_TARZLAR;
  let items = (await bundledPool()).map((i) => ({ tip: "metin", ...i }));
  items = items.concat(sanitizePack(st.userCards || []), sanitizePack(st.userPack || []));
  if (tarzlar.includes("gif")) items = items.concat(await gifItems(durum, st));

  const chosen = choose(items, { durum, tarzlar, ratings: st.ratings, lastId: st.lastId });
  if (!chosen) return null;
  await chrome.storage.local.set({ lastId: chosen.id });
  const src = chosen.src && !/^https?:/.test(chosen.src) ? chrome.runtime.getURL(chosen.src) : chosen.src;
  return { ...chosen, src };
}

async function sendShow(tabId, durum, auto = false) {
  if (!tabId || !DURUMLAR[durum]) return false;
  const item = await pickContent(durum);
  if (!item) return false;
  const { ses, stats = {} } = await chrome.storage.local.get(["ses", "stats"]);
  const msg = { type: "show", etiket: durum, item, ses: ses !== false, auto };
  try {
    await chrome.tabs.sendMessage(tabId, msg);
  } catch (_) {
    try {
      // Eklenti kurulmadan önce açık olan sekmeler için
      await chrome.scripting.executeScript({ target: { tabId }, files: ["core.js", "content.js"] });
      await chrome.tabs.sendMessage(tabId, msg);
    } catch (err) {
      return false;
    }
  }
  stats[durum] = (stats[durum] || 0) + 1;
  chrome.storage.local.set({ stats });
  latestStatus.lastEtiket = durum;
  return true;
}

// Otomatik gösterim. Gösteremezse nedenini döndürür (popup kullanıcıya söyler).
async function autoTrigger(tabId, durum, host) {
  const st = await chrome.storage.local.get(["enabled", "siklik", "mutedSites", "snoozeUntil"]);
  if (st.enabled === false) return { engel: "kapali" };
  if (Date.now() < (st.snoozeUntil || 0)) return { engel: "ara" };
  if ((st.mutedSites || []).includes(host)) return { engel: "susturuldu", host };
  const { lastTriggerAt = 0 } = await chrome.storage.session.get("lastTriggerAt");
  // İlerleme kutlamaları (yarıladın / bitirdin) bekleme süresine takılmaz: kaçarsa an geçer.
  const kutlama = durum === "yari_yol" || durum === "harika_gidiyor_tebrik";
  const kalan = SIKLIK_MS[st.siklik || "normal"] - (Date.now() - lastTriggerAt);
  if (!kutlama && kalan > 0) return { engel: "bekleme", sn: Math.ceil(kalan / 1000) };
  await chrome.storage.session.set({ lastTriggerAt: Date.now() });
  await sendShow(tabId, durum, true);
  return { engel: null };
}

let esik = HASSASIYET.orta;
chrome.storage.local.get("hassasiyet").then(({ hassasiyet }) => (esik = HASSASIYET[hassasiyet] || HASSASIYET.orta));
chrome.storage.onChanged.addListener((c) => {
  if (c.hassasiyet) esik = HASSASIYET[c.hassasiyet.newValue] || HASSASIYET.orta;
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "behavior_summary" && sender.tab) {
    const s = { ...msg.summary, tab_switches_10s: switches10s() };
    const { etiket, skor } = decide(s, esik);
    latestStatus.skor = skor;
    latestStatus.karar = etiket;
    latestStatus.esik = esik;
    const sm = msg.summary;
    if (!etiket) latestStatus.engel = null;
    else if (sm.card_open) latestStatus.engel = { engel: "kart_acik" };
    else if (!sm.reading_page) latestStatus.engel = { engel: "kisa_sayfa" };
    else if (sm.typing) latestStatus.engel = { engel: "yaziyor" };
    else autoTrigger(sender.tab.id, etiket, new URL(sender.url).hostname).then((r) => (latestStatus.engel = r.engel ? r : null));
    return false;
  }
  if (msg.type === "get_status") {
    sendResponse(latestStatus);
    return false;
  }
  if (msg.type === "manual_trigger") {
    sendShow(msg.tabId, msg.etiket).then((ok) => sendResponse({ ok }));
    return true;
  }
  if (msg.type === "rate") {
    chrome.storage.local.get("ratings").then(({ ratings = {} }) => {
      ratings[msg.id] = msg.deger;
      chrome.storage.local.set({ ratings });
    });
    return false;
  }
  if (msg.type === "mute_site" && msg.host) {
    chrome.storage.local.get("mutedSites").then(({ mutedSites = [] }) => {
      if (!mutedSites.includes(msg.host)) mutedSites.push(msg.host);
      chrome.storage.local.set({ mutedSites });
    });
    return false;
  }
  return false;
});

// Klavye kısayolu: o an en yüksek skorlu durumu (yoksa "anlamadım") anında göster
chrome.commands.onCommand.addListener(async (cmd, tab) => {
  if (cmd !== "mim-at" || !tab) return;
  const sk = latestStatus.skor || {};
  const top = Object.keys(sk).sort((a, b) => sk[b] - sk[a])[0];
  sendShow(tab.id, sk[top] > 0.3 ? top : "beyin_yandi_anlamadi");
});
