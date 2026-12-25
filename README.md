<img src="img/logo.png" width="128" alt="">

# TestCrafter

PDF'lerden soru kırpma ve test oluşturma aracı. Koyu temalı bir çalışma alanında soruları kırpar, sıralar, cevaplarını işaretler ve tek tıkla düzenli bir A4 test PDF'i oluşturursunuz.

**Canlı sürüm:** https://matfkc.github.io/testcrafter/

Her şey tarayıcınızda çalışır; PDF'leriniz hiçbir sunucuya yüklenmez. Kitaplıklar ve yazı tipleri de depodadır; uygulama dış adreslere bağlanmaz.

## Özellikler

- **Soru Kırp (M):** Soruyu çerçeveleyin; boş kenarlar otomatik kırpılır, orijinal soru numarası gizlenir.
- **Sihirli Seçim (W):** Soruya tıklayın, içerik bloğu otomatik seçilir.
- **Otomatik algılama (Ctrl+D / Ctrl+Shift+D):** Sayfadaki ya da tüm PDF'teki soruları bulur.
- **Silgi (E):** Filigran, logo gibi istenmeyen alanları beyazla kapatır.
- **Cevap anahtarı:** PDF'teki "CEVAP ANAHTARI" bölümünü okuyup cevapları otomatik işaretler (Ctrl+K) ya da 1–5 tuşlarıyla elle işaretlersiniz.
- **Düzen:** 1 ya da 2 sütun, sütun başına soru sayısı, başlık, alt başlık, vurgu rengi, soru başına ölçek ve "yeni sütun/sayfada başlat".
- **Çıktı:** 150 / 200 / 300 dpi A4 PDF, yazdırma, proje dosyası (`.tcraft.json`) kaydetme ve açma.
- **Dil:** Türkçe ve İngilizce; sağ üstteki listeden ya da Görünüm menüsünden değişir ve hatırlanır.
- **Otomatik kayıt:** Çalışmanız bu tarayıcıda saklanır, açılışta kaldığınız yerden devam edersiniz. Ortak bilgisayarda **Dosya › Yeni Proje** kaydı siler.
- Parola korumalı PDF desteği, sağ tık menüsü, sayfa gezinme.
- Geri al / yinele, sürükle-bırak sıralama, karıştırma, birden çok PDF'ten soru toplama.

## Kullanım

1. **PDF Aç** ya da PDF'i pencereye sürükleyin.
2. Soruları kırpın veya **Soru › Soruları Algıla** ile otomatik bulun.
3. **Düzen** çalışma alanına geçin (F2), ayarları yapın ve **Dışa Aktar**.

## Klavye kısayolları

| Kısayol | İşlev |
| --- | --- |
| V / M / W / E | Seçim · Soru Kırp · Sihirli Seçim · Silgi |
| H / Z, Boşluk | El · Yakınlaştır, geçici El |
| 1–5 / 0 | Cevabı A–E yap / temizle |
| ↑ ↓, Alt+↑ ↓ | Soru seç, soruyu taşı |
| PgUp / PgDn | Önceki / sonraki sayfa |
| Ctrl+Z / Ctrl+Shift+Z | Geri al / yinele |
| Ctrl+D, Ctrl+K | Soruları algıla, cevap anahtarını oku |
| Ctrl+O / S / E / P | Aç · Kaydet · Dışa aktar · Yazdır |
| F1 / F2, F4 | Kırp / Düzen, panelleri gizle |
| Alt+W | Etkin belgeyi kapat |

## Yerel çalıştırma

Derleme adımı yoktur; düz HTML, CSS ve JavaScript'tir.

```bash
python3 -m http.server 8000
```

Ardından `http://localhost:8000` adresini açın.

## Teknik notlar

- PDF görüntüleme: [PDF.js](https://mozilla.github.io/pdf.js/) 3.11.174, PDF oluşturma: [jsPDF](https://github.com/parallax/jsPDF) 2.5.1 (`vendor/` altında).
- Simgeler: [Lucide](https://lucide.dev) (ISC), SVG olarak kodun içinde.
- Test sayfaları tuvale çizilip PDF'e görüntü olarak eklenir; böylece Türkçe karakterler her yazı tipinde doğru çıkar.
- Otomatik algılama, PDF'in metin katmanındaki "1." gibi soru numaralarından yararlanır. Taranmış (görüntü) PDF'lerde içerik bloklarını aday olarak sunar.

## Yeni dil ekleme

`js/i18n.js` içinde `LANGS`'a dilin adını, `DICT`'e sözlüğünü ekleyin. Anahtarlar Türkçe metnin kendisidir; çevrilmeyen metin Türkçe görünür.

## Dosya yapısı

```
index.html      Arayüz iskeleti
css/app.css     Tema ve yerleşim
js/i18n.js      Dil sözlüğü ve çeviri
js/autosave.js  Tarayıcıda otomatik kayıt (IndexedDB)
js/core.js      Durum, PDF yükleme, kırpma, sayfa analizi, geçmiş
js/layout.js    A4 test düzeni, çizim ve dışa aktarma
js/ui.js        Menüler, araçlar, paneller, etkileşim
img/            Logo (tools/logo.py ile üretilir)
vendor/         PDF.js, jsPDF, Source Sans 3 ve lisansları; Lucide lisansı
```
