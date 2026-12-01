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
  let winStartAt = Date.now();
  let winStartY = scrollY;
  let fastScroll = false;
  let flingUntil = 0;
  let backScrolls = [];
  let selections = [];
  let circles = [];
  let lastMouse = null;
  let prevAngle = null;
  let accAngle = 0;
  let focusMs = 0;
  let halfShown = false;
  let endShown = false;
  let readingPage = false;

  const mark = () => (lastActivityAt = Date.now());
  ["keydown", "mousedown", "touchstart", "wheel"].forEach((e) => addEventListener(e, mark, { passive: true }));

  addEventListener("scroll", () => {
    const now = Date.now();
    const y = scrollY;
    mark();
    if (Math.abs(y - anchorY) > 300) { anchorY = y; sameSpotSince = now; }
    if (lastY - y > 200 && now > flingUntil) backScrolls.push(now); // yukarı dönüp tekrar okuma
    if (Math.abs(y - lastY) > 200) lastY = y;
    if (now - winStartAt > 600) { winStartAt = now; winStartY = y; }
    else if (Math.abs(y - winStartY) >= 1600) {
      fastScroll = true; winStartAt = now; winStartY = y;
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
    const now = Date.now();
    mark();
    if (!lastMouse || now - lastMouse.t > 800) {
      lastMouse = { x: e.clientX, y: e.clientY, t: now }; prevAngle = null; accAngle = 0; return;
    }
    const dx = e.clientX - lastMouse.x, dy = e.clientY - lastMouse.y;
    if (Math.hypot(dx, dy) < 6) return;
    const a = Math.atan2(dy, dx);
    if (prevAngle !== null) {
      let d = a - prevAngle;
      if (d > Math.PI) d -= 2 * Math.PI;
      if (d < -Math.PI) d += 2 * Math.PI;
      accAngle += d;
      if (Math.abs(accAngle) >= 2 * Math.PI) { circles.push(now); accAngle = 0; }
    }
    prevAngle = a;
    lastMouse = { x: e.clientX, y: e.clientY, t: now };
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
      reading_page: readingPage && !document.getElementById(IFRAME_ID),
      typing: typing()
    };
    fastScroll = false;
    try { chrome.runtime.sendMessage({ type: "behavior_summary", summary }); } catch (_) {}
  }, 3000);
}
