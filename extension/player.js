(function () {
  const { DURUMLAR, TARZLAR, emojiKod } = self.RD;
  const { etiket, item, ses, host, preview } = JSON.parse(new URLSearchParams(location.search).get("d") || "{}");
  const $ = (id) => document.getElementById(id);
  const card = $("card"), content = $("content"), progress = $("progress");
  const durum = DURUMLAR[etiket] || DURUMLAR.beyin_yandi_anlamadi;
  const METIN_MS = 6000 + Math.min(6000, ((item && item.metin) || "").length * 35); // okunacak kadar süre
  const MAX_MS = 20000;

  card.style.setProperty("--c", durum.renk);
  $("baslik").textContent = durum.baslik;

  // Kart içeriğe göre boy alır: yüksekliği sayfaya bildir
  // offsetHeight: giriş animasyonundaki scale() ölçümü bozmasın
  const boyBildir = () => parent.postMessage({ type: "boy", h: card.offsetHeight + 2 }, "*");
  new ResizeObserver(boyBildir).observe(card);

  let done = false;
  function close() {
    if (done) return;
    done = true;
    card.classList.add("out");
    setTimeout(() => parent.postMessage("bitti", "*"), 180);
  }

  // Zamanlayıcı: fare kartın üstündeyken durur
  let remaining = MAX_MS, total = MAX_MS, startedAt = 0, timer = null;
  function run() {
    clearTimeout(timer);
    const first = !timer;
    startedAt = Date.now();
    timer = setTimeout(close, remaining);
    if (first) tick();
  }
  function pause() { if (!timer) return; clearTimeout(timer); timer = null; remaining -= Date.now() - startedAt; }
  function tick() {
    if (!timer) return;
    progress.style.transform = `scaleX(${Math.max(0, (remaining - (Date.now() - startedAt)) / total)})`;
    requestAnimationFrame(tick);
  }
  // Stüdyo önizlemesinde kart kendiliğinden kapanmaz
  const setDuration = (ms) => { if (preview) return; remaining = total = ms; run(); };
  if (preview) progress.hidden = true;
  card.addEventListener("mouseenter", pause);
  card.addEventListener("mouseleave", () => { if (!done && !preview) run(); });

  // Küçük bildirim sesi: dosya yok, WebAudio ile duruma özel 2-3 nota
  function chime() {
    try {
      const ac = new AudioContext();
      durum.nota.forEach((f, k) => {
        const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + k * 0.11;
        o.type = "sine"; o.frequency.value = f;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.12, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
        o.connect(g).connect(ac.destination);
        o.start(t); o.stop(t + 0.4);
      });
    } catch (_) {}
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  function renderText(emoji, metin, kaynak) {
    content.textContent = "";
    const body = el("div", "body");
    const em = el("div", "emoji");
    const img = new Image();
    img.alt = "";
    img.src = `anim/${emojiKod(emoji)}.webp`;
    img.onerror = () => { em.textContent = emoji || "💬"; };
    em.appendChild(img);
    body.append(em, el("div", "quote", metin || ""));
    if (kaynak) body.appendChild(el("div", "src", "— " + kaynak));
    content.appendChild(body);
    setDuration(METIN_MS);
  }

  if (!item) return close();
  const tarz = TARZLAR[item.tarz];
  $("credit").textContent = item.kaynak === "GIPHY" ? "Powered by GIPHY"
    : item.kaynak === "KLIPY" ? "Powered by KLIPY"
    : tarz ? `${tarz.emoji} ${tarz.ad}` : "";

  if ((item.tip === "video" || item.tip === "gif") && item.src) {
    const wrap = el("div", "media");
    const m = document.createElement(item.tip === "video" ? "video" : "img");
    m.src = item.src;
    m.alt = item.metin || "";
    m.onerror = () => renderText(durum.emoji, item.metin || "İçerik yüklenemedi.", item.kaynak);
    wrap.appendChild(m);
    content.appendChild(wrap);
    if (item.metin) content.appendChild(el("div", "cap", item.metin));
    if (item.tip === "video") {
      m.playsInline = true;
      m.loop = true;
      m.muted = !ses;
      m.onloadedmetadata = () => setDuration(Math.min(MAX_MS, Math.max(6000, m.duration * 2000)));
      m.play().catch(() => {
        m.muted = true;
        $("unmute").hidden = !ses;
        m.play().catch(() => {});
      });
      $("unmute").onclick = () => { m.muted = false; m.currentTime = 0; m.play(); $("unmute").hidden = true; };
    }
    setDuration(item.tip === "video" ? MAX_MS : 8000);
  } else {
    renderText(item.emoji || durum.emoji, item.metin, item.kaynak);
    if (ses) chime();
  }

  const rate = (deger, btn) => {
    chrome.runtime.sendMessage({ type: "rate", id: item.id, deger });
    btn.classList.add("on");
    if (deger < 0) close();
  };
  $("up").onclick = (e) => rate(1, e.currentTarget);
  $("down").onclick = (e) => rate(-1, e.currentTarget);
  $("mute").onclick = () => { chrome.runtime.sendMessage({ type: "mute_site", host }); close(); };
  $("close").onclick = close;
  addEventListener("keydown", (e) => e.key === "Escape" && close());
})();
