# Fince kelime aileleri

Türkçe konuşanlar için Fince kelime ailesi sözlüğü ve alıştırma sitesi. Kelimeler köklerine göre gruplanır: jää (buz), jääkaappi (buzdolabı), jäätelö (dondurma). A1'den B1'in sonuna kadar 727 kök ve yaklaşık 4.900 kelime var; B1 ve B1+ kelimeler etiketlidir.

## Klasörler

| Klasör | İçinde ne var |
| --- | --- |
| `site/` | Sitenin kendisi: buzdolabı kapısı görünümü, 7 renk, alıştırma |
| `kutuphane/` | Kelime tablosu (`roots.csv`, `words.csv`, xlsx) ve üretildiği kaynak metinler (`kaynak/`) |
| `rehber/` | Türetme ekleri tablosu ve öğrenme yöntemleri notları |
| `agac-halkalari/` | Ağaç halkaları görünümü, başka projede kullanılabilecek ayrı kopya (kendi açıklaması içinde) |
| `arsiv/` | İlk mavi görünüm, renk ve stil denemeleri (yalnızca görünüm dosyaları, veri `site/data/` içinde) |

## Siteyi bilgisayarda açmak

```
cd site
python3 -m http.server
```

Sonra tarayıcıda `http://localhost:8000` adresini aç. Dosyaya çift tıklamak yetmez, kelimeler yüklenmez.

İlerleme bu şekilde yalnızca o tarayıcıda saklanır. Hesaba kaydetme, sitenin Claude'daki sürümünde çalışır.

## Kelimeleri güncellemek

`kutuphane/` içindeki CSV dosyaları değişince site verisini yeniden üret:

```
cd site
python3 build.py ../kutuphane/ data
python3 ekler.py ../rehber/ekler.csv data/suffixes.json
```

`kutuphane/kaynak/` içindeki betikler ilk hazırlandıkları ortamın klasör yollarını kullanır, başka yerde çalıştırmadan önce yolların değiştirilmesi gerekir.

## Kaynaklar ve lisanslar

- Kelime yapıları: Wiktionary, kaikki.org üzerinden (CC BY-SA)
- Örnek cümleler: Tatoeba (CC BY 2.0 FR)
- Kullanım sıklığı: FrequencyWords (CC BY-SA 4.0)
- Kapı renkleri: Sanzo Wada'nın renk birleşimlerinden uyarlandı

Türkçe anlamlar Claude'un çevirisidir, bir insan tarafından denetlenmedi. Seviyeler kullanım sıklığına göre tahmindir.
