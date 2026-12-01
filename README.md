# RefleksDost – Okuma Sıkılma Algılayıcı (Chrome eklentisi)

Uzun ya da ağır bir metin okurken **sıkıldığını, takıldığını veya odağını kaybettiğini** algılar ve ekranın sağ alt köşesine, **seçtiğin tarzda** (mim, alıntı, mini mola, GIPHY, kendi paketin) **hazır bir havuzdan tek bir içerik** çıkarır. İçerik üretmez, seçer: Jev / System One yaklaşımı.

> 🎬 **Demo (38 sn):** [docs/demo.mp4](docs/demo.mp4) · 📦 **Kurulum paketi:** [Releases](../../releases) → `refleksdost.zip`

| Mini mola kartı | Mim videosu | Popup: tarz + canlı karar skorları |
|---|---|---|
| ![](docs/1-mola-karti.png) | ![](docs/2-mim-video.png) | ![](docs/5-popup.png) |

## Kurulum (1 dakika)

1. [Releases](../../releases) sayfasından `refleksdost.zip` dosyasını indirip klasöre çıkar (ya da repoyu klonla).
2. Chrome'da `chrome://extensions` adresini aç, sağ üstten **Geliştirici modu**nu aç.
3. **Paketlenmemiş öğe yükle** → `extension/` klasörünü seç.
4. 🧩 menüsünden RefleksDost'u araç çubuğuna sabitle.

Sunucu, hesap ya da API anahtarı gerekmez. Havuz eklentinin içinde.

## Test senaryosu

`demo.html` dosyasını tarayıcıda aç (uzun bir rapor metni) ya da herhangi bir Wikipedia makalesine git. Eklenti yalnızca **3000 karakterden uzun** sayfalarda kendiliğinden devreye girer.

| Ne yaparsın | Algılanan durum | Ne çıkar |
|---|---|---|
| Aynı yerde 30 sn kal + fareyle daire çiz **veya** iki kez yukarı dönüp tekrar oku | 🤯 Anlamadı | "Beyin yandı" mimi / Atatürk alıntısı / "takıldığın kelimeyi bul" |
| Fareye ve klavyeye ~50 sn dokunma | 😴 Sıkıldı | "Alooo!" mimi / 20-20-20 göz molası |
| 10 sn'de 4+ sekme değiştir **veya** çok hızlı kaydır | 😵‍💫 Odak kaybı | "Sakin ol şampiyon" / 4-4-4 nefes |
| Metnin sonuna kadar oku (90+ sn odakla) | 🎉 Bitirdi | Tebrik / "Uzun Metin Fatihi" |

Sunumda beklemek istemezsen popup'taki **Elle tetikle** düğmelerini kullan. Popup ayrıca 4 etiketin anlık skorunu canlı gösterir; karar katmanını sınıfta göstermek için birebir.

### Otomatik testler
- Karar katmanı: `node test/decide.test.js`
- Uçtan uca (gerçek Chromium'a eklentiyi yükler; elle tetikleme, Esc, video, 👎, hızlı kaydırma → odak kaybı, 50 sn hareketsizlik → sıkıldı, 🔕, paket yükleme senaryolarını dener, ekran görüntüsü ve video kaydeder):
  ```bash
  npm i playwright-core && npx playwright install chromium
  CHROME="<chromium chrome.exe yolu>" node test/e2e.js
  ```

## Mim paketleri

- **Dahili havuz** (`extension/pool.json`): 27 içerik = 4 durum × 3 tarz (mim, alıntı, mini mola). Hepsi özgün metin ya da kamuya mal olmuş söz.
- **GIPHY** (isteğe bağlı): popup → *Mim paketleri* → ücretsiz API anahtarını yapıştır, anahtar kelimeye `recep ivedik`, `cem yilmaz`, `behzat` vb. yaz. Sorgu durumla birleşir (`recep ivedik confused`). Gelen 25 sonuç günlük önbelleğe alınır ve aday havuzu olur. Telifli klipleri repoya koymadan gerçek mimleri yasal yoldan kullanmanın yolu bu.
- **Kendi paketin**: `packs/ornek-paket.json` biçiminde bir JSON yükle. Her içerik için `durum` (4 etiketten biri), `tip` (`metin` / `video` / `gif`) ve `metin` ya da `https://` ile başlayan `src` gerekir.

---

## Deneyime katkısı ne?

### 1. Sürtünme ve problem
Uzun ve ciddi bir metinde (rapor, makale, ders notu) kullanıcı **aynı paragrafı tekrar tekrar okumaya başladığı**, **ekrana boş baktığı** ya da **sekmeler arasında kaçmaya başladığı** anda bağlamı kaybeder. Bu anı kendisi fark etmez: ya sekmeyi kapatır ya da anlamadan "okumuş" sayar. Tarayıcı bu anı hiç görmez.

### 2. Aday havuzu ve refleks
- **Karar havuzu (sabit, 5 seçenek):** `anlamadı`, `sıkıldı`, `odak kaybı`, `bitirdi`, `sus`. Her etikete 0–1 arası deterministik bir skor verilir. En yüksek skor %70 eşiğini geçmezse karar **sus** olur, yani yanlış alarm vermemek varsayılandır.
- **İçerik havuzu (sabit):** seçilen etiket + kullanıcının tarzına uyan hazır içerikler. 👍 ağırlığı ×3 yapar, 👎 ×0.1 yapar, son gösterilen tekrar edilmez.
- **Sinyaller:** hareketsizlik süresi, aynı noktada kalma süresi, fareyle daire çizme, yukarı dönüp tekrar okuma, hızlı kaydırma, 10 sn'deki sekme değişimi, okuma ilerlemesi ve odak süresi. Ayrıca sayfada video oynuyorsa "sıkıldı" skoru sıfırlanır, kullanıcı bir alana yazı yazıyorsa hiç tetiklenmez.
- Model serbest metin üretmez, LLM çağrısı yoktur. Karar < 1 ms sürer ve aynı girdi her zaman aynı kararı verir (`test/decide.test.js`).

### 3. Deneyime katkı (V1 → V2)
| | V1 (eklentisiz) | V2 (RefleksDost) |
|---|---|---|
| Kopma anı | Fark edilmez, sekme kapanır | 3 sn içinde algılanır, hafif bir müdahale gelir |
| Müdahale | Yok | Duruma özel: anlamadıysa yöntem önerisi, sıkıldıysa mola, panikse nefes |
| Kontrol | — | Tarz, sıklık (3 dk / 1 dk / 20 sn), ses, 👍/👎, "bu sitede sustur" 🔕, Esc ile kapanır |
| Bitiş | Sessiz | Metin bitince tebrik (**Peak-End etkisi**: deneyimin sonu olumlu hatırlanır) |

UX kararları: içerik köşede ve küçük açılır, sayfayı kapatmaz. Fare kartın üstündeyken süre durur. Metin kartları 7 sn sonra ilerleme çubuğuyla kendiliğinden kapanır. `prefers-reduced-motion` desteklenir. Sesli otomatik oynatma engellenirse video sessiz oynar ve "Sesi aç" düğmesi çıkar. Kısa sayfalarda, video izlerken ya da form doldururken eklenti asla araya girmez.

### 4. Yapay zekâ ve kaynak beyanı
- **Claude Code (Anthropic):** v1'deki sunucu bağımlılığının kaldırılması, skor tabanlı karar fonksiyonu, popup/oynatıcı arayüzü, test dosyası ve bu README'nin taslağı.
- **Kendi mühendislik yargım:** eşik değerleri (%70, 30 sn, 50 sn) demo üzerinde deneyerek ayarlandı. Telif riski yüzünden Recep İvedik / Cem Yılmaz kliplerini repoya koymak yerine GIPHY API ve kullanıcı paketi yolunu seçtim. "Yazı yazarken asla tetikleme" ve "bu sitede sustur" kurallarını rahatsız edicilik riskine karşı ekledim.
- **Kaynaklar:** GIPHY Search API (Powered by GIPHY), Chrome Extensions Manifest V3 dokümantasyonu.
