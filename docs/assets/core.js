// RefleksDost çekirdek: saf fonksiyonlar (chrome API'si yok).
// Service worker (importScripts), popup/stüdyo (<script>) ve Node testleri aynı dosyayı kullanır.
(function (root) {
  const DURUMLAR = {
    beyin_yandi_anlamadi: { emoji: "🤯", ad: "Anlamadı", baslik: "Takıldın gibi", renk: "#f5a524", nota: [523, 392] },
    uyukluyor_sikildi: { emoji: "😴", ad: "Sıkıldı", baslik: "Uyandırma servisi", renk: "#5ea8ff", nota: [392, 587] },
    panik_odak_kaybi: { emoji: "😵‍💫", ad: "Odak kaybı", baslik: "Bir nefes al", renk: "#ff6b6b", nota: [440, 330] },
    yari_yol: { emoji: "🚩", ad: "Yarıladı", baslik: "Yarıladın!", renk: "#b18cff", nota: [523, 659] },
    harika_gidiyor_tebrik: { emoji: "🎉", ad: "Bitirdi", baslik: "Bitirdin!", renk: "#3ddc97", nota: [523, 659, 784] }
  };

  const TARZLAR = {
    meme: { emoji: "😂", ad: "Mim" },
    hoca: { emoji: "🧔", ad: "Nasreddin Hoca" },
    atasozu: { emoji: "📜", ad: "Atasözü" },
    alinti: { emoji: "💬", ad: "Alıntı" },
    mola: { emoji: "🧘", ad: "Mini mola" },
    gif: { emoji: "🎬", ad: "GIF" },
    benim: { emoji: "✨", ad: "Kendi tarzım" }
  };
  const VARSAYILAN_TARZLAR = ["meme", "hoca", "atasozu", "alinti", "mola"];

  const HASSASIYET = { dusuk: 0.85, orta: 0.7, yuksek: 0.55 };
  const SIKLIK_MS = { az: 180000, normal: 60000, sik: 20000 };

  // ReactionGIF (Shmueli vd., ACL 2021) tepki kategorilerinden türetilmiş varsayılan GIF sorguları
  const GIF_SORGULARI = {
    beyin_yandi_anlamadi: ["confused", "facepalm", "what"],
    uyukluyor_sikildi: ["bored", "yawn", "sleepy"],
    panik_odak_kaybi: ["panic", "nervous", "calm down"],
    yari_yol: ["you got this", "keep going", "halfway"],
    harika_gidiyor_tebrik: ["applause", "celebrate", "happy dance"]
  };

  const clamp = (x) => Math.max(0, Math.min(1, x));

  // System One karar fonksiyonu: sinyal -> 5 etiketin skoru -> eşik üstündeki en yüksek ya da "sus" (null).
  function decide(s, esik = HASSASIYET.orta) {
    const skor = {
      harika_gidiyor_tebrik: !s.end_shown && s.read_progress >= 0.95 && s.focus_seconds >= 90 ? 1 : 0,
      yari_yol: !s.half_shown && s.read_progress >= 0.45 && s.read_progress <= 0.7 && s.focus_seconds >= 60 ? 0.9 : 0,
      panik_odak_kaybi: clamp(s.tab_switches_10s / 5 + (s.fast_scroll ? 0.8 : 0)),
      // Takılma: aynı yerde ~20 sn + bir jest; ya da bilinçli "anlamadım" jesti olarak arka arkaya 2 daire
      beyin_yandi_anlamadi: Math.max(
        clamp(s.same_spot_seconds / 20) *
          clamp((s.mouse_circles_30s + s.back_scrolls_30s + 0.5 * (s.selections_30s || 0)) / 1.4),
        s.mouse_circles_30s >= 2 ? 0.85 : 0
      ),
      uyukluyor_sikildi: s.media_playing ? 0 : clamp((s.idle_seconds - 20) / 40)
    };
    let etiket = null, best = 0;
    for (const k in skor) if (skor[k] > best) { best = skor[k]; etiket = k; }
    return { etiket: best >= esik ? etiket : null, skor };
  }

  // Ağırlıklı seçim: 👍 x3, 👎 x0.1, son gösterilen hariç. rnd enjekte edilebilir (test).
  function choose(items, { durum, tarzlar, ratings = {}, lastId, rnd = Math.random }) {
    const ayni = items.filter((i) => i.durum === durum);
    let aday = ayni.filter((i) => tarzlar.includes(i.tarz));
    if (!aday.length) aday = ayni.filter((i) => i.tarz !== "gif");
    if (aday.length > 1) aday = aday.filter((i) => i.id !== lastId);
    if (!aday.length) return null;
    const w = aday.map((i) => (ratings[i.id] < 0 ? 0.1 : ratings[i.id] > 0 ? 3 : 1));
    let r = rnd() * w.reduce((a, b) => a + b, 0);
    for (let k = 0; k < aday.length; k++) if ((r -= w[k]) < 0) return aday[k];
    return aday[aday.length - 1];
  }

  // GIF sağlayıcıları: arama URL'si + yanıt -> ortak içerik biçimi
  const GIF_SAGLAYICI = {
    giphy: {
      ad: "GIPHY",
      url: (key, q) =>
        `https://api.giphy.com/v1/gifs/search?api_key=${encodeURIComponent(key)}&q=${encodeURIComponent(q)}&limit=25&rating=pg&lang=tr`,
      parse: (json, durum) =>
        (json.data || [])
          .filter((g) => g.images && g.images.fixed_height && g.images.fixed_height.mp4)
          .map((g) => ({ id: "giphy_" + g.id, durum, tarz: "gif", tip: "video", src: g.images.fixed_height.mp4, metin: g.title || "", kaynak: "GIPHY" }))
    },
    klipy: {
      ad: "KLIPY",
      // Klipy, Tenor v2 ile uyumlu (api.klipy.com)
      url: (key, q) =>
        `https://api.klipy.com/v2/search?key=${encodeURIComponent(key)}&q=${encodeURIComponent(q)}&limit=25&locale=tr_TR&contentfilter=medium&media_filter=mp4,tinygif`,
      parse: (json, durum) =>
        (json.results || [])
          .map((g) => {
            const f = g.media_formats || {};
            const mp4 = f.mp4 && f.mp4.url, gif = f.tinygif && f.tinygif.url;
            return mp4 || gif
              ? { id: "klipy_" + g.id, durum, tarz: "gif", tip: mp4 ? "video" : "gif", src: mp4 || gif, metin: g.content_description || "", kaynak: "KLIPY" }
              : null;
          })
          .filter(Boolean)
    }
  };

  // Kullanıcı paketini doğrula (güvenilmeyen girdi): sadece bilinen alanlar, https medya
  function sanitizePack(raw) {
    const list = Array.isArray(raw) ? raw : (raw && raw.items) || [];
    return list
      .filter((i) => i && DURUMLAR[i.durum])
      .filter((i) => (i.src ? /^https:\/\//.test(i.src) : typeof i.metin === "string" && i.metin.trim()))
      .slice(0, 500)
      .map((i, k) => ({
        id: String(i.id || k).startsWith("benim_") ? String(i.id).slice(0, 48) : "benim_" + String(i.id || k).slice(0, 40),
        durum: i.durum,
        tarz: "benim",
        tip: i.src ? (/\.(mp4|webm)(\?|$)/i.test(i.src) ? "video" : "gif") : "metin",
        src: i.src || undefined,
        metin: String(i.metin || "").slice(0, 280),
        emoji: String(i.emoji || "").slice(0, 8),
        kaynak: String(i.kaynak || "").slice(0, 80)
      }));
  }

  // --- Sinyal algılayıcıları (content.js ve tanıtım sayfası aynı kodu kullanır) ---

  // Daire jesti: hareket yönünün toplam dönüşü ~%85 tura ulaşınca true döner (insanlar daireyi tam kapatmaz).
  // Eğri küçük adımlarla döner; tek adımda ~60°'den büyük dönüş bir köşedir (daireye giriş, zikzak, sallama):
  // birikim orada sıfırdan başlar. 800 ms duraklama jesti bitirir.
  function createCircleTracker({ minStep = 6, gapMs = 800, turn = 0.85, corner = 1.05 } = {}) {
    let last = null, prevA = null, acc = 0;
    return function feed(x, y, t) {
      if (!last || t - last.t > gapMs) { last = { x, y, t }; prevA = null; acc = 0; return false; }
      if (Math.hypot(x - last.x, y - last.y) < minStep) return false;
      const a = Math.atan2(y - last.y, x - last.x);
      let done = false;
      if (prevA !== null) {
        let d = a - prevA;
        if (d > Math.PI) d -= 2 * Math.PI;
        if (d < -Math.PI) d += 2 * Math.PI;
        acc = Math.abs(d) > corner ? 0 : acc + d;
        if (Math.abs(acc) >= 2 * Math.PI * turn) { done = true; acc = 0; }
      }
      prevA = a;
      last = { x, y, t };
      return done;
    };
  }

  // Hızlı/savrulan kaydırma: son 1 sn'de gidilen TOPLAM yol (yön fark etmez) ya da
  // kısa sürede çok sayıda aşağı-yukarı yön değişimi. Net yer değiştirmeye bakmaz.
  // kullanici=false: sayfanın kendi kaydırması (görsel yüklenince sabitleme, programatik kaydırma) sayılmaz.
  function createScrollTracker({ windowMs = 1000, fastPx = 1200, flips = 3 } = {}) {
    let ev = [], fl = [], lastY = null, lastDir = 0;
    return function feed(y, t, kullanici = true) {
      if (lastY === null || !kullanici) { lastY = y; return false; }
      const dy = y - lastY;
      lastY = y;
      if (!dy) return false;
      const dir = Math.sign(dy);
      if (lastDir && dir !== lastDir) fl.push(t);
      lastDir = dir;
      ev.push([t, Math.abs(dy)]);
      ev = ev.filter((e) => t - e[0] <= windowMs);
      fl = fl.filter((f) => t - f <= windowMs * 1.5);
      const yol = ev.reduce((s, e) => s + e[1], 0);
      if (yol >= fastPx || (fl.length >= flips && yol >= fastPx / 3)) { ev = []; fl = []; return true; }
      return false;
    };
  }

  // Emoji -> Noto animasyon dosya adı (ör. 😵‍💫 -> 1f635_200d_1f4ab)
  const emojiKod = (e) =>
    [...(e || "")].map((c) => c.codePointAt(0).toString(16)).filter((c) => c !== "fe0f").join("_");

  const api = { DURUMLAR, TARZLAR, VARSAYILAN_TARZLAR, HASSASIYET, SIKLIK_MS, GIF_SORGULARI, GIF_SAGLAYICI, decide, choose, sanitizePack, emojiKod, createCircleTracker, createScrollTracker };
  if (typeof module !== "undefined") module.exports = api;
  root.RD = api;
})(typeof self !== "undefined" ? self : globalThis);
