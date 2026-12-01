(function () {
  const { item, ses, host } = JSON.parse(new URLSearchParams(location.search).get("d") || "{}");
  const $ = (id) => document.getElementById(id);
  const card = $("card"), media = $("media"), progress = $("progress");
  const METIN_MS = 7000, MAX_MS = 20000;

  let done = false;
  function close() {
    if (done) return;
    done = true;
    card.classList.add("out");
    setTimeout(() => parent.postMessage("bitti", "*"), 180);
  }

  // Zamanlayıcı: fare üstündeyken durur (okumaya zaman tanır)
  let remaining = MAX_MS, total = MAX_MS, startedAt = Date.now(), timer = null;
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
    const left = remaining - (Date.now() - startedAt);
    progress.style.transform = `scaleX(${Math.max(0, left / total)})`;
    requestAnimationFrame(tick);
  }
  function setDuration(ms) { remaining = total = ms; run(); }
  card.addEventListener("mouseenter", pause);
  card.addEventListener("mouseleave", () => { if (!done) run(); });

  function renderText(emoji, metin, kaynak) {
    media.innerHTML = "";
    const box = document.createElement("div");
    box.className = "text";
    box.innerHTML = '<div class="emoji"></div><div class="quote"></div><div class="src"></div>';
    box.children[0].textContent = emoji || "💬";
    box.children[1].textContent = metin || "";
    box.children[2].textContent = kaynak ? "— " + kaynak : "";
    media.appendChild(box);
    $("cap").textContent = "RefleksDost";
    setDuration(METIN_MS);
  }

  if (!item) return close();

  if (item.tip === "video" || item.tip === "gif") {
    $("cap").textContent = item.metin + (item.kaynak ? ` · ${item.kaynak}` : "");
    const el = document.createElement(item.tip === "video" ? "video" : "img");
    el.src = item.src;
    el.alt = item.metin || "";
    el.onerror = () => renderText("🙈", item.metin || "İçerik yüklenemedi.", item.kaynak);
    media.appendChild(el);
    if (item.tip === "video") {
      el.playsInline = true;
      el.muted = !ses;
      el.onended = close;
      el.onloadedmetadata = () => setDuration(Math.min(MAX_MS, el.duration * 1000 * (el.loop ? 2 : 1) + 500));
      el.play().catch(() => {
        // Tarayıcı sesli otomatik oynatmayı engelledi: sessiz oynat, sesi açma butonu göster
        el.muted = true;
        $("unmute").hidden = !ses;
        el.play().catch(() => {});
      });
      $("unmute").onclick = () => { el.muted = false; el.currentTime = 0; el.play(); $("unmute").hidden = true; };
      setDuration(MAX_MS);
    } else {
      setDuration(6000);
    }
  } else {
    renderText(item.emoji, item.metin, item.kaynak);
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
