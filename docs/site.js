// Tanıtım sayfası: eklentinin gerçek karar fonksiyonu (assets/core.js) bu sayfada, ziyaretçinin davranışıyla çalışır.
(function () {
  document.documentElement.classList.add("js");
  const { DURUMLAR, VARSAYILAN_TARZLAR, decide, choose, emojiKod } = window.RD;
  const $ = (id) => document.getElementById(id);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Hero: gerçek ekranlar arasında yavaş geçiş ---------- */
  const shots = [...document.querySelectorAll(".room img")];
  const caps = ["Raporun yarısında: “Yarıladın!”", "Takılınca: Nasreddin Hoca", "Hızlı kaydırınca: nefes molası", "Sonuna gelince: tebrik"];
  let si = 0;
  if (!reduce) setInterval(() => {
    if (document.hidden) return;
    shots[si].classList.remove("on");
    si = (si + 1) % shots.length;
    shots[si].classList.add("on");
    $("roomCap").textContent = caps[si];
  }, 5600);

  /* ---------- Durum sekmeleri ---------- */
  const PLATES = [
    ["img/kart-hoca.png", "Aynı paragrafta takıldın", "Otuz saniyedir aynı yerdesin, yukarı dönüp tekrar okuyorsun, fareyle daire çiziyorsun ya da bir kelimeyi seçip bırakıyorsun. RefleksDost bunu “anlamadım” diye okur ve düğümü çözmek için bir öneri, bir fıkra ya da bir mim çıkarır."],
    ["img/oto-sikildi.png", "Ekrana boş bakıyorsun", "Yarım dakikadan uzun süredir ne fare kıpırdıyor ne sayfa. Sayfada video oynuyorsa sayılmaz. Uyandırma servisi devreye girer: bir göz molası, bir atasözü ya da “Alooo!” diyen bir mim."],
    ["img/oto-panik.png", "Sekmeden sekmeye kaçıyorsun", "On saniyede dört sekme değiştirdin ya da metni savurarak kaydırıyorsun. Kart sakinleştirir: dört saniyelik nefes, “İki karpuz bir koltuğa sığmaz” ya da “Yorgan gitti, kavga bitti.”"],
    ["img/oto-yari.png", "Metnin yarısına geldin", "Bir dakikadan uzun süredir odaklısın ve kaydırma çubuğu ortada. Yarım kalan iş zihinde asılı kalır; küçük bir “yarıladın” hatırlatması ikinci yarıyı başlatır. Sayfa başına yalnızca bir kez."],
    ["img/oto-bitirdi.png", "Sonuna kadar okudun", "En az bir buçuk dakika odaklanıp metnin sonuna geldin. Deneyimi en çok sonundan hatırlarız; bu yüzden okumanın son anı küçük bir kutlama olur. Hızlıca sona atlayana tebrik yok."]
  ];
  const tabs = [...document.querySelectorAll(".tabs button")];
  tabs.forEach((t) => t.addEventListener("click", () => {
    const [src, title, text] = PLATES[+t.dataset.i];
    tabs.forEach((x) => x.setAttribute("aria-selected", x === t));
    const img = $("plateImg");
    img.classList.add("swap");
    setTimeout(() => { img.src = src; img.onload = () => img.classList.remove("swap"); }, reduce ? 0 : 200);
    $("plateTitle").textContent = title;
    $("plateText").textContent = text;
  }));

  /* ---------- Bölümlerin parçaları sırayla girer ---------- */
  const parts = document.querySelectorAll(".how-text > *, .slip, .plate-img, .plate-side > *, .menu, .menu-fig, .giant, details, .install-fig, .faq h2, .faq-text p, .cta-copy, .dialog");
  parts.forEach((el) => {
    el.classList.add("reveal");
    const sibs = [...el.parentElement.children].filter((c) => c.classList.contains("reveal"));
    el.style.setProperty("--d", Math.min(sibs.indexOf(el), 6) * 75 + "ms");
  });
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12 });
  parts.forEach((el) => io.observe(el));

  /* ---------- Havuz + CTA tarz seçimi ---------- */
  let pool = [];
  let tarzlar = ["meme", "hoca"];
  fetch("assets/pool.json").then((r) => r.json()).then((p) => { pool = p.map((i) => ({ tip: "metin", ...i })); sample(); });

  function sample() {
    const ds = Object.keys(DURUMLAR);
    const it = choose(pool, { durum: ds[Math.floor(Math.random() * ds.length)], tarzlar });
    if (!it) return;
    const box = $("ctaSample");
    box.querySelector("img").src = `assets/anim/${emojiKod(it.emoji)}.webp`;
    box.querySelector("p").textContent = it.metin + (it.kaynak ? `\n— ${it.kaynak}` : "");
  }
  $("ctaChips").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const on = b.getAttribute("aria-pressed") !== "true";
    const next = on ? [...tarzlar, b.dataset.t] : tarzlar.filter((t) => t !== b.dataset.t);
    if (!next.length) return;
    tarzlar = next;
    b.setAttribute("aria-pressed", on);
    sample();
  });

  /* ---------- Canlı karar motoru: eklentideki content.js'nin sadeleştirilmiş eşi ---------- */
  let lastAct = Date.now(), anchorY = scrollY, spotSince = Date.now(), lastY = scrollY;
  let winAt = Date.now(), winY = scrollY, fast = false, flingUntil = 0;
  let backs = [], circles = [], sels = [], switches = [];
  let mouse = null, prevA = null, acc = 0, focusMs = 0, halfShown = false, endShown = false, lastShow = 0;
  const loadedAt = Date.now();
  const mark = () => (lastAct = Date.now());
  ["keydown", "mousedown", "touchstart", "wheel"].forEach((e) => addEventListener(e, mark, { passive: true }));
  addEventListener("scroll", () => {
    const now = Date.now(), y = scrollY;
    mark();
    if (Math.abs(y - anchorY) > 300) { anchorY = y; spotSince = now; }
    if (lastY - y > 200 && now > flingUntil) backs.push(now);
    if (Math.abs(y - lastY) > 200) lastY = y;
    if (now - winAt > 600) { winAt = now; winY = y; }
    else if (Math.abs(y - winY) >= 1600) { fast = true; winAt = now; winY = y; backs = []; flingUntil = now + 2000; }
  }, { passive: true });
  addEventListener("mouseup", () => { const t = String(getSelection() || "").trim(); if (t.length >= 3 && t.length <= 200) sels.push(Date.now()); }, { passive: true });
  addEventListener("mousemove", (e) => {
    const now = Date.now();
    mark();
    if (!mouse || now - mouse.t > 800) { mouse = { x: e.clientX, y: e.clientY, t: now }; prevA = null; acc = 0; return; }
    const dx = e.clientX - mouse.x, dy = e.clientY - mouse.y;
    if (Math.hypot(dx, dy) < 6) return;
    const a = Math.atan2(dy, dx);
    if (prevA !== null) { let d = a - prevA; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; acc += d; if (Math.abs(acc) >= 2 * Math.PI) { circles.push(now); acc = 0; } }
    prevA = a;
    mouse = { x: e.clientX, y: e.clientY, t: now };
  }, { passive: true });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) switches.push(Date.now()); });

  const rows = [...document.querySelectorAll(".row.s")];
  // Durum renklerinin kâğıt üstünde 4.5:1 kontrast veren koyu tonları
  const KAGIT_RENK = { beyin_yandi_anlamadi: "#8a5200", uyukluyor_sikildi: "#1f5fb8", panik_odak_kaybi: "#b3261e", yari_yol: "#5a33c9", harika_gidiyor_tebrik: "#127a4c" };
  function tick() {
    if (document.hidden) return;
    focusMs += 3000;
    const now = Date.now(), win = (arr, ms) => arr.filter((t) => now - t <= ms);
    backs = win(backs, 30000); circles = win(circles, 30000); sels = win(sels, 30000); switches = win(switches, 10000);
    const max = document.documentElement.scrollHeight - innerHeight;
    const s = {
      idle_seconds: Math.floor((now - lastAct) / 1000), same_spot_seconds: Math.floor((now - spotSince) / 1000),
      mouse_circles_30s: circles.length, back_scrolls_30s: backs.length, selections_30s: sels.length,
      fast_scroll: fast, media_playing: false, read_progress: max > 0 ? scrollY / max : 0,
      half_shown: halfShown, end_shown: endShown, focus_seconds: Math.floor(focusMs / 1000), tab_switches_10s: switches.length
    };
    fast = false;
    const { etiket, skor } = decide(s, 0.7);

    $("v-idle").textContent = s.idle_seconds + " sn";
    $("v-spot").textContent = s.same_spot_seconds + " sn";
    $("v-jest").textContent = `${s.back_scrolls_30s} · ${s.mouse_circles_30s} · ${s.selections_30s}`;
    $("v-prog").textContent = "%" + Math.round(s.read_progress * 100);
    rows.forEach((r) => {
      const k = r.dataset.k, p = Math.round((skor[k] || 0) * 100);
      r.style.setProperty("--c", KAGIT_RENK[k]);
      r.querySelector("b").textContent = "%" + p;
      r.classList.toggle("hot", p > 0);
      r.classList.toggle("win", k === etiket);
    });
    $("verdict").textContent = etiket ? `Karar: ${DURUMLAR[etiket].ad} → köşeye bak` : "Karar: sus · henüz eşiği geçen yok";
    $("verdict").classList.toggle("fire", !!etiket);

    const kutlama = etiket === "yari_yol" || etiket === "harika_gidiyor_tebrik";
    const card = $("rdCard");
    if (etiket && card.hidden && now - loadedAt > 8000 && (kutlama || now - lastShow > 40000)) {
      if (etiket === "yari_yol") halfShown = true;
      if (etiket === "harika_gidiyor_tebrik") endShown = halfShown = true;
      show(etiket);
    }
  }
  setInterval(tick, 3000);

  let closeT;
  function show(durum) {
    const it = choose(pool, { durum, tarzlar: tarzlar.length ? tarzlar : VARSAYILAN_TARZLAR });
    if (!it) return;
    lastShow = Date.now();
    const d = DURUMLAR[durum], card = $("rdCard");
    card.style.setProperty("--c", d.renk);
    $("rdTitle").textContent = d.baslik;
    $("rdEmoji").src = `assets/anim/${emojiKod(it.emoji)}.webp`;
    $("rdText").textContent = it.metin;
    $("rdSrc").textContent = it.kaynak ? "— " + it.kaynak : "";
    card.classList.remove("out");
    card.hidden = false;
    const ms = 6000 + Math.min(6000, it.metin.length * 35);
    const bar = $("rdBar");
    bar.style.transition = "none"; bar.style.transform = "scaleX(1)";
    requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.transition = `transform ${ms}ms linear`; bar.style.transform = "scaleX(0)"; }));
    clearTimeout(closeT);
    closeT = setTimeout(hide, ms);
  }
  function hide() {
    const card = $("rdCard");
    if (card.hidden) return;
    card.classList.add("out");
    setTimeout(() => (card.hidden = true), 180);
  }
  $("rdClose").addEventListener("click", hide);
  addEventListener("keydown", (e) => { if (e.key === "Escape") hide(); });
  window.__rdShow = show; // inceleme/test için
})();
