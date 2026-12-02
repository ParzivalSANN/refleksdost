# RefleksDost: Okuma Sıkılma Algılayıcı

Uzun ya da ağır bir metin okurken **takıldığını, sıkıldığını, sekmeler arasında kaybolduğunu, yarıya geldiğini ya da bitirdiğini** davranışından anlayan bir Chrome eklentisi. Ekranın köşesine **seçtiğin tarzda, hazır bir havuzdan tek bir kart** çıkarır: bir mim, bir Nasreddin Hoca fıkrası, bir atasözü, bir alıntı, 20 saniyelik bir mola ya da gerçek bir GIF.

İçerik üretmez, seçer. Jev / System One yaklaşımıyla çalışır: sabit adaylar, deterministik karar, milisaniyeler.

| | |
|---|---|
| 🌐 **Canlı tanıtım sayfası** | https://parzivalsann.github.io/refleksdost/ (sayfanın kendisi de karar motorunu canlı çalıştırır) |
| 📄 **Demo makale** | https://parzivalsann.github.io/refleksdost/demo.html |
| 📦 **Kurulum paketi** | [Releases → refleksdost.zip](https://github.com/ParzivalSANN/refleksdost/releases/latest) |
| 🎬 **Demo videosu (50 sn)** | [docs/demo.mp4](docs/demo.mp4) |

| Otomatik "Yarıladın!" | Takılınca Nasreddin Hoca | Menü: tarz + canlı skorlar | Tarz Stüdyosu |
|---|---|---|---|
| ![](docs/img/oto-yari.png) | ![](docs/img/kart-hoca.png) | ![](docs/img/popup.png) | ![](docs/img/studio.png) |

## Kurulum (1 dakika)

1. [Releases](https://github.com/ParzivalSANN/refleksdost/releases/latest) sayfasından `refleksdost.zip` dosyasını indirip bir klasöre çıkar.
2. Chrome'da `chrome://extensions` adresini aç ve sağ üstten **Geliştirici modu**nu aç.
3. **Paketlenmemiş öğe yükle** düğmesine bas ve çıkardığın klasörü seç.
4. Karşılama sayfası kendiliğinden açılır. Orada tarzını seç ve her durumu elle dene.
5. 🧩 menüsünden RefleksDost'u araç çubuğuna sabitle.

Sunucu, hesap ya da API anahtarı gerekmez. Havuz eklentinin içinde.

## Test senaryosu

[Demo makaleyi](https://parzivalsann.github.io/refleksdost/demo.html) ya da herhangi bir Vikipedi maddesini aç. Eklenti yalnızca **3000 karakterden uzun** sayfalarda kendiliğinden devreye girer.

| Ne yaparsın | Durum | Örnek kart |
|---|---|---|
| Aynı yerde 30 sn kal; fareyle daire çiz, iki kez yukarı dönüp tekrar oku ya da bir kelime seç | 🤯 Takıldın | "Bilmediğin tek kelimeyi bul ve onu arat." / Hoca: "İnanmazsan ölç!" |
| Fareye ve klavyeye ~50 sn dokunma | 😴 Sıkıldın | "20-20-20 kuralı" / "Damlaya damlaya göl olur." |
| 10 sn'de 4+ sekme değiştir ya da metni savurarak kaydır | 😵‍💫 Dağıldın | "4 sn nefes al, 4 tut, 4 ver" / "İki karpuz bir koltuğa sığmaz." |
| 1 dk+ odaklanıp metnin yarısına gel | 🚩 Yarıladın | Hoca: "Ya tutarsa!" (sayfa başına bir kez) |
| 90 sn+ odaklanıp sonuna kadar oku | 🎉 Bitirdin | "Başarı açıldı: Uzun Metin Fatihi" |

Beklemek istemezsen popup'taki **Elle tetikle** düğmelerini ya da **Alt + Shift + M** kısayolunu kullan. Popup, 5 durumun anlık skorunu ve %70 eşiğini canlı gösterir.

## Kendi tarzını seç

- **Çoklu tarz:** Mim · Nasreddin Hoca · Atasözü · Alıntı · Mini mola · GIF · Kendi tarzım. Birden çok tarz seçilirse havuz karışık gelir.
- **Tarz Stüdyosu** (eklenti seçenekleri) şunları sunar:
  - Canlı önizlemeli kart editörü ve 52 animasyonlu emoji
  - Her durum için GIF anahtar kelimeleri (ör. `recep ivedik ne diyon`)
  - Paketini dışa/içe aktarma ve paylaşma
  - Hassasiyet (3 kademe) ve sıklık (20 sn – 3 dk)
  - Susturulan siteler ve istatistikler
- **Kişiselleştirme:** 👍 verilen kart 3 kat sık, 👎 verilen kart neredeyse hiç gelmez. 🔕 ile o site susturulur, popup'tan 1 saat ara verilebilir, kart Esc ile kapanır.

## Veri setleri ve kaynaklar

| Kaynak | Ne için | Lisans / durum |
|---|---|---|
| **Dahili havuz** ([extension/pool.json](extension/pool.json)) | 83 içerik = 5 durum × 5 tarz, her hücrede en az 3 | Özgün metinler. Atasözleri ve Nasreddin Hoca fıkraları halk kültürü, anlatımlar özgün. Alıntılar yalnızca kaynağı bilinen sözlerden. |
| **[Google Noto Animated Emoji](https://googlefonts.github.io/noto-emoji-animation/)** | Kartlardaki 52 animasyonlu emoji (112 px WebP'ye küçültüldü) | CC BY 4.0 |
| **[ReactionGIF](https://github.com/bshmueli/ReactionGIF)** (Shmueli vd., ACL 2021) | Varsayılan GIF sorguları, bu veri setinin tepki kategorilerinden türetildi (confused, facepalm, yawn, applause…) | Yalnızca kategori adları kullanıldı |
| **GIPHY API** / **KLIPY API** | İsteğe bağlı gerçek mim GIF'leri (Recep İvedik, Cem Yılmaz…). Telifli klipler repoya konmadı. | Kullanıcının kendi ücretsiz anahtarı. Atıf kartta gösterilir. Tenor API 2026'da kapandı; KLIPY onun uyumlu devamı. |
| **Kendi paketin** ([packs/ornek-paket.json](packs/ornek-paket.json)) | Arkadaşınla paylaşılabilir JSON | Doğrulanır: yalnızca bilinen alanlar ve `https` medya |

Araştırıp kullanmadıklarım: TGIF (GIF dosyaları değil Tumblr linkleri, yalnızca araştırma amaçlı), Turkish Irony Dataset ve SarcasTürk (mim değil, metin).

## Mimari

```
content.js   davranış sinyallerini ölçer (karar vermez), her 3 sn bir özet gönderir
core.js      saf fonksiyonlar: decide() · choose() · GIF ayrıştırıcıları · sanitizePack()
background   decide() → 5 etiketten biri ya da "sus" → choose() ile havuzdan tek içerik
player       köşedeki kart: animasyonlu emoji, duruma özel renk ve WebAudio sesi, 👍👎🔕
popup        tarz, sıklık, ses, 1 saat ara, canlı skorlar, elle tetikleme
studio       Tarz Stüdyosu (ayarlar sayfası) · welcome: kurulum sonrası karşılama
docs/        GitHub Pages tanıtım sayfası + demo makale (core.js'nin kopyasıyla canlı çalışır)
```

## Testler

```bash
npm test          # 45 birim testi (karar, seçim, daire/kaydırma algılayıcıları, GIF ayrıştırıcıları, paket güvenliği, havuz bütünlüğü)
npm i && npx playwright install chromium
npm run e2e       # gerçek Chromium'da uçtan uca, görünmez modda (pencereyi görmek için SHOW=1)
```

Uçtan uca test eklentiyi gerçek Chromium'a yükler ve şunları dener:
- Kurulumda karşılama sayfasının açılması ve tarz seçimi
- Animasyonlu kart, Esc ile kapatma, 👎
- GIF yolu (ağsız, önbellekle)
- Otomatik tetiklemeler: hızlı kaydırma → dağıldın, gerçek fareyle 2 daire → takıldın, 50 sn hareketsizlik → sıkıldın, yarıladın → bitirdin
- 🔕 ile site susturma, popup skorları
- Stüdyoda kart ekleme ve paket içe aktarma
- Tanıtım sayfasındaki canlı karar fişi

`RECORD=1` ile çalıştırınca video kaydı da alır.

---

## Deneyime katkısı ne?

### 1. Sürtünme ve problem
Uzun ve ciddi bir metinde (rapor, makale, ders notu) kullanıcı şu anlarda bağlamı kaybeder:
- Aynı paragrafı tekrar tekrar okumaya başladığında
- Ekrana boş baktığında
- Sekmeler arasında kaçmaya başladığında

Bu anı kendisi fark etmez: ya sekmeyi kapatır ya da anlamadan "okumuş" sayar. Metnin ortasında motivasyon da düşer; yarım kalan iş ya bırakılır ya da bitse bile kimse fark etmez. Tarayıcı bu anların hiçbirini görmez.

### 2. Aday havuzu ve refleks
- **Karar havuzu (sabit, 6 seçenek):** `takıldı`, `sıkıldı`, `odak kaybı`, `yarıladı`, `bitirdi`, `sus`. Her etikete 0–1 arası deterministik bir skor verilir. En yüksek skor eşiği geçmezse karar **sus** olur; yanlış alarm vermemek varsayılandır. Eşik %70'tir ve kullanıcı 3 kademeyle değiştirebilir.
- **İçerik havuzu (sabit):** Etiket + kullanıcının tarzlarına uyan 83 hazır içerik, isteğe bağlı GIF ve kullanıcı kartları. 👍 ağırlığı ×3, 👎 ağırlığı ×0.1; son gösterilen içerik tekrar edilmez.
- **Sinyaller:**
  - Hareketsizlik süresi ve aynı noktada kalma süresi
  - Fareyle daire çizme
  - Yukarı dönüp tekrar okuma (hızlı kaydırmadan ayrılarak)
  - Bir kelime seçip bırakma
  - Hızlı kaydırma ve 10 sn'deki sekme değişimi
  - Okuma ilerlemesi ve odak süresi
- **Bastırma kuralları:** Sayfada video oynarken "sıkıldı" skoru sıfırlanır. Bir alana yazı yazılırken ya da kısa sayfalarda hiç tetiklenmez.
- **Hız ve tutarlılık:** Model serbest metin üretmez, LLM çağrısı yoktur. Karar 1 ms'nin altında verilir ve aynı girdi her zaman aynı kararı verir (`test/decide.test.js`).

### 3. Deneyime katkı (V1 → V2+)
| | V1 (eklentisiz) | RefleksDost |
|---|---|---|
| Kopma anı | Fark edilmez, sekme kapanır | En geç 3 sn içinde algılanır; hafif, duruma özel bir müdahale gelir |
| Müdahale | Yok | Takıldıysa yöntem, sıkıldıysa mola, dağıldıysa nefes |
| Orta nokta | Sessiz | "Yarıladın!" (**Zeigarnik etkisi**: yarım kalan iş akılda kalır, devam ettirir) |
| Bitiş | Sessiz | Tebrik (**Peak-End kuralı**: deneyimin sonu olumlu hatırlanır) |
| Kontrol | — | Tarz (çoklu), kendi kartların, sıklık, hassasiyet, ses, 👍/👎, 🔕 site susturma, 1 saat ara, Esc |

UX kararları:
- **Yerleşim:** Kart köşede ve küçük açılır, sayfayı örtmez; boyu içeriğe göre ayarlanır.
- **Süre:** Metin uzunluğuna göre okunacak kadar ekranda kalır. Fare üstündeyken süre durur.
- **Erişilebilirlik:** `prefers-reduced-motion` desteklenir. Sesli otomatik oynatma engellenirse video sessiz oynar ve "Sesi aç" düğmesi çıkar.
- **Kutlamalar:** Bekleme süresine takılmaz ama sayfa başına bir kez çıkar. Elle denemek gerçek kutlamayı engellemez.
- **İlk dakika:** Karşılama sayfası tarz seçtirir ve her durumu güvenle denettirir.

### 4. Yapay zekâ ve kaynak beyanı
Proje fikri hocamızla beraber çıkan bir fikir olarak çıktı , yapay zeka sadece projeyi geliştirirken kodlamada ve uzantı geliştirilmesinde kullanıldı.

- **Claude Code (Anthropic):** Şunlarda kullanıldı:
  - v1'deki sunucu bağımlılığının kaldırılması
  - Skor tabanlı karar fonksiyonu ve 5. durum (yarıladı)
  - Popup, oynatıcı, Tarz Stüdyosu ve karşılama arayüzleri
  - İçerik havuzunun taslağı
  - Birim ve uçtan uca testler, tanıtım sayfası ve bu README'nin taslağı
  - Veri seti araştırması
- **Kendi mühendislik yargım:**
  - Eşik değerleri (%70, 30 sn, 50 sn, 90 sn) demo üzerinde ayarlandı.
  - Telif riski yüzünden Recep İvedik / Cem Yılmaz klipleri repoya konmadı; GIPHY/KLIPY API ve kullanıcı paketi yolu seçildi.
  - "Yazı yazarken asla tetikleme", "bu sitede sustur" ve "1 saat ara" kuralları rahatsız edicilik riskine karşı eklendi.
- **Testlerde bulunan ve düzeltilen hatalar:**
  - Hızlı kaydırma "tekrar okuma" sayılıyordu.
  - Elle tetiklenen tebrik, gerçek kutlamayı engelliyordu.
  - Kart boyu giriş animasyonu sırasında yanlış ölçülüyordu.
- **Kaynaklar:** Google Noto Animated Emoji (CC BY 4.0), ReactionGIF (ACL 2021), GIPHY ve KLIPY API, Chrome Extensions Manifest V3 dokümantasyonu, Erode yazı tipi (Fontshare).
