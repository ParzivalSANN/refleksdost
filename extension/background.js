// RefleksDost – System One karar katmanı.
// Serbest içerik ÜRETMEZ: 4 sabit etiketten birini (veya "sus") seçer,
// sonra sabit havuzdan o etiket + tarza uyan tek içeriği çeker.

const ETIKETLER = ["beyin_yandi_anlamadi", "uyukluyor_sikildi", "panik_odak_kaybi", "harika_gidiyor_tebrik"];
const ESIK = 0.7; // en yüksek skor bunun altındaysa karar = sus
const SIKLIK_MS = { az: 180000, normal: 60000, sik: 20000 };
const GIPHY_SORGU = {
  beyin_yandi_anlamadi: "confused",
  uyukluyor_sikildi: "bored",
  panik_odak_kaybi: "panic",
  harika_gidiyor_tebrik: "celebrate"
};

const clamp = (x) => Math.max(0, Math.min(1, x));

// Deterministik skorlayıcı: aynı sinyal -> aynı karar.
function decide(s) {
  const skor = {
    harika_gidiyor_tebrik: s.read_progress >= 0.95 && s.focus_seconds >= 90 ? 1 : 0,
    panik_odak_kaybi: clamp(s.tab_switches_10s / 5 + (s.fast_scroll ? 0.8 : 0)),
    beyin_yandi_anlamadi: clamp(s.same_spot_seconds / 30) * clamp((s.mouse_circles_30s + s.back_scrolls_30s) / 1.4),
    uyukluyor_sikildi: s.media_playing ? 0 : clamp((s.idle_seconds - 20) / 40)
  };
  const [etiket, p] = Object.entries(skor).sort((a, b) => b[1] - a[1])[0];
  return { etiket: p >= ESIK ? etiket : null, skor };
}

let tabSwitches = [];
let activeTabId = null;
let latestStatus = { skor: null, karar: null, lastEtiket: null };
let poolCache = null;

chrome.tabs.onActivated.addListener(({ tabId }) => {
  const now = Date.now();
  if (activeTabId !== null && activeTabId !== tabId) tabSwitches.push(now);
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

async function giphyItems(etiket, key, kelime) {
  const q = [kelime, GIPHY_SORGU[etiket]].filter(Boolean).join(" ");
  const cacheKey = "giphy:" + q;
  const cached = (await chrome.storage.local.get(cacheKey))[cacheKey];
  if (cached && Date.now() - cached.at < 864e5) return cached.items;
  try {
    const url = `https://api.giphy.com/v1/gifs/search?api_key=${encodeURIComponent(key)}&q=${encodeURIComponent(q)}&limit=25&rating=pg&lang=tr`;
    const { data } = await (await fetch(url)).json();
    const items = (data || [])
      .filter((g) => g.images && g.images.fixed_height && g.images.fixed_height.mp4)
      .map((g) => ({
        id: "giphy_" + g.id, durum: etiket, tarz: "giphy", tip: "video",
        src: g.images.fixed_height.mp4, metin: g.title || "", kaynak: "GIPHY"
      }));
    await chrome.storage.local.set({ [cacheKey]: { at: Date.now(), items } });
    return items;
  } catch (_) {
    return [];
  }
}

// Havuzdan seçim: tarz filtresi + 👍/👎 ağırlığı + son gösterileni tekrar etme.
async function pickContent(etiket) {
  const st = await chrome.storage.local.get(["tarz", "userPack", "ratings", "giphyKey", "giphyKelime", "lastId"]);
  const tarz = st.tarz || "karisik";
  let items = (await bundledPool()).concat(st.userPack || []);
  if (tarz === "giphy" && st.giphyKey) items = items.concat(await giphyItems(etiket, st.giphyKey, st.giphyKelime));

  const ayni = items.filter((i) => i.durum === etiket);
  let aday = ayni.filter((i) => tarz === "karisik" || i.tarz === tarz);
  if (!aday.length) aday = ayni;
  if (aday.length > 1) aday = aday.filter((i) => i.id !== st.lastId);
  if (!aday.length) return null;

  const ratings = st.ratings || {};
  const w = aday.map((i) => (ratings[i.id] < 0 ? 0.1 : ratings[i.id] > 0 ? 3 : 1));
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  const chosen = aday.find((_, k) => (r -= w[k]) < 0) || aday[0];

  await chrome.storage.local.set({ lastId: chosen.id });
  const src = chosen.src && !/^https?:/.test(chosen.src) ? chrome.runtime.getURL(chosen.src) : chosen.src;
  return { ...chosen, src };
}

async function sendShow(tabId, etiket) {
  const item = await pickContent(etiket);
  if (!item) return false;
  const { ses } = await chrome.storage.local.get("ses");
  const msg = { type: "show", etiket, item, ses: ses !== false };
  try {
    await chrome.tabs.sendMessage(tabId, msg);
  } catch (_) {
    try {
      // Eklenti kurulmadan önce açık olan sekmeler için
      await chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] });
      await chrome.tabs.sendMessage(tabId, msg);
    } catch (err) {
      return false;
    }
  }
  latestStatus.lastEtiket = etiket;
  return true;
}

async function autoTrigger(tabId, etiket, host) {
  const st = await chrome.storage.local.get(["enabled", "siklik", "mutedSites"]);
  if (st.enabled === false) return;
  if ((st.mutedSites || []).includes(host)) return;
  const { lastTriggerAt = 0 } = await chrome.storage.session.get("lastTriggerAt");
  if (Date.now() - lastTriggerAt < SIKLIK_MS[st.siklik || "normal"]) return;
  await chrome.storage.session.set({ lastTriggerAt: Date.now() });
  await sendShow(tabId, etiket);
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "behavior_summary" && sender.tab) {
    const s = { ...msg.summary, tab_switches_10s: switches10s() };
    const { etiket, skor } = decide(s);
    latestStatus.skor = skor;
    latestStatus.karar = etiket;
    if (etiket && msg.summary.reading_page && !msg.summary.typing) {
      autoTrigger(sender.tab.id, etiket, new URL(sender.url).hostname);
    }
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

self.decide = decide; // test için
