# Ağaç halkaları

Kelimeleri bir ağaç kesitinde gösteren, kendi başına çalışan sayfa. Kök ortada durur, her halka bir zorluk seviyesidir.

## Çalıştırmak
Dosyaları bir web sunucusuna koy ya da klasörde `python3 -m http.server` çalıştırıp `http://localhost:8000` adresini aç. Çift tıklayarak açınca veri yüklenmez.

## Başka projede kullanmak
- Görünüm: `looks.css` (renkler en üstteki `:root[data-look=halka]` satırlarında) ve `index.html` içindeki temel stiller.
- Halka çizimi: `app.js` içinde `SKINS.halka`, `ringPath` ve `wob`.
- Halka adları: `app.js` içindeki `LV` listesi (şimdi A1, A2, B1, B1+). Çizim dört halkaya göre ayarlı.
- İçerik: `data/roots.json` ortadaki kökler, `data/words.json` halkalardaki kelimeler. Bir kelimenin `r` alanı bağlı olduğu kökün `id` değeridir, `lv` alanı hangi halkada duracağını belirler, `segs` yazılışın parçalarıdır.
- Yazı tipi: Hepta Slab (Google Fonts).

## Veri kaynakları
Kelime verisini de kullanırsan kaynakları belirt: `data/meta.json` içindeki not (Wiktionary CC BY-SA, Tatoeba CC BY 2.0 FR, FrequencyWords CC BY-SA 4.0).
