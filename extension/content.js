// RefleksDost sinyal toplayıcı: sayfada ne olduğunu ölçer, karar vermez.
// Her 3 sn'de bir özet gönderir; kararı background.js verir.
if (!window.__refleksDostLoaded) {
  window.__refleksDostLoaded = true;

  const EXT_ORIGIN = new URL(chrome.runtime.getURL("")).origin;
  const IFRAME_ID = "refleksdost-player";

  let lastActivityAt = Date.now();
  let anchorY = scrollY;
  let sameSpotSince = Date.now();
  let lastY = scrollY;
  let fastScroll = false;
  let flingUntil = 0;
  let backScrolls = [];
  let selections = [];
  let circles = [];
  let focusMs = 0;
  let halfShown = false;
  let endShown = false;
  let readingPage = false;

  const mark = () => (lastActivityAt = Date.now());
  ["keydown", "mousedown", "touchstart", "wheel"].forEach((e) => addEventListener(e, mark, { passive: true }));
  // Kaydırmayı kullanıcı mı başlattı? (tekerlek, dokunma, tuş, kaydırma çubuğu sürükleme)
  let userScrollAt = 0;
  const userScroll = () => (userScrollAt = Date.now());
  ["wheel", "touchmove", "keydown", "mousedown"].forEach((e) => addEventListener(e, userScroll, { passive: true, capture: true }));

  const scrollTr = self.RD.createScrollTracker();
  const circleTr = self.RD.createCircleTracker();

  addEventListener("scroll", () => {
    const now = Date.now();
    const y = scrollY;
    mark();
    if (Math.abs(y - anchorY) > 300) { anchorY = y; sameSpotSince = now; }
    if (lastY - y > 200 && now > flingUntil) backScrolls.push(now); // yukarı dönüp tekrar okuma
    if (Math.abs(y - lastY) > 200) lastY = y;
    if (scrollTr(y, now, now - userScrollAt < 1200)) {
      fastScroll = true;
      backScrolls = []; flingUntil = now + 2000; // savrulma tekrar okuma değildir
    }
  }, { passive: true });

  // Bir kelime/cümle seçip bırakmak: genelde "bu ne demek?" anı
  addEventListener("mouseup", () => {
    const t = String(getSelection() || "").trim();
    if (t.length >= 3 && t.length <= 200) selections.push(Date.now());
  }, { passive: true });

  // Fareyle daire çizmek: "anlamadım" jesti
  addEventListener("mousemove", (e) => {
    mark();
    if (circleTr(e.clientX, e.clientY, Date.now())) circles.push(Date.now());
  }, { passive: true });

  const mediaPlaying = () => [...document.querySelectorAll("video, audio")].some((m) => !m.paused && !m.ended && m.readyState > 2);
  const typing = () => { const el = document.activeElement; return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)); };
  // ponytail: metin uzunluğu sezgiseli; makale tespiti (Readability) gerekirse buraya
  const checkReading = () => { readingPage = (document.body?.innerText || "").length > 3000; };
  checkReading();
  setInterval(checkReading, 30000);

  function close() {
    const f = document.getElementById(IFRAME_ID);
    if (f) f.remove();
    removeEventListener("keydown", onEsc, true);
  }
  function onEsc(e) { if (e.key === "Escape") close(); }

  function show(etiket, item, ses, auto) {
    close();
    // Kutlama bayrakları yalnızca otomatik tetiklemede: elle denemek gerçek kutlamayı yemesin
    // Kartı doğuran jest harcanır: aynı daireler/geri dönüşler ikinci bir kart üretmesin
    if (etiket === "beyin_yandi_anlamadi") { circles = []; backScrolls = []; selections = []; sameSpotSince = Date.now(); }
    if (auto && etiket === "yari_yol") halfShown = true;
    if (auto && etiket === "harika_gidiyor_tebrik") endShown = halfShown = true;
    const url = new URL(chrome.runtime.getURL("player.html"));
    url.searchParams.set("d", JSON.stringify({ etiket, item, ses, host: location.hostname }));
    const f = document.createElement("iframe");
    f.id = IFRAME_ID;
    f.src = url.toString();
    f.allow = "autoplay";
    f.title = "RefleksDost";
    Object.assign(f.style, {
      position: "fixed", right: "20px", bottom: "20px", width: "340px", height: "300px",
      border: "none", borderRadius: "20px", boxShadow: "0 24px 48px -12px rgba(0,0,0,.45)",
      zIndex: "2147483647", background: "transparent", colorScheme: "normal",
      transition: "height 160ms ease"
    });
    (document.body || document.documentElement).appendChild(f);
    addEventListener("keydown", onEsc, true);
  }

  addEventListener("message", (e) => {
    if (e.origin !== EXT_ORIGIN) return;
    if (e.data === "bitti") close();
    if (e.data && e.data.type === "boy") {
      const f = document.getElementById(IFRAME_ID);
      if (f) f.style.height = Math.min(480, Math.max(120, e.data.h)) + "px";
    }
  });

  chrome.runtime.onMessage.addListener((msg, _s, reply) => {
    if (msg.type === "show") { show(msg.etiket, msg.item, msg.ses, msg.auto); reply({ ok: true }); }
    return false;
  });

  setInterval(() => {
    if (document.visibilityState !== "visible") return;
    focusMs += 3000;
    const now = Date.now();
    circles = circles.filter((t) => now - t <= 30000);
    backScrolls = backScrolls.filter((t) => now - t <= 30000);
    selections = selections.filter((t) => now - t <= 30000);
    const max = document.documentElement.scrollHeight - innerHeight;
    const summary = {
      idle_seconds: Math.floor((now - lastActivityAt) / 1000),
      same_spot_seconds: Math.floor((now - sameSpotSince) / 1000),
      mouse_circles_30s: circles.length,
      back_scrolls_30s: backScrolls.length,
      selections_30s: selections.length,
      fast_scroll: fastScroll,
      media_playing: mediaPlaying(),
      read_progress: max <= 0 ? 0 : scrollY / max,
      half_shown: halfShown,
      end_shown: endShown,
      focus_seconds: Math.floor(focusMs / 1000),
      reading_page: readingPage,
      card_open: !!document.getElementById(IFRAME_ID),
      typing: typing()
    };
    fastScroll = false;
    try { chrome.runtime.sendMessage({ type: "behavior_summary", summary }); } catch (_) {}
  }, 3000);
}
