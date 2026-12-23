# Riwayat Perubahan

## 23 Desember 2026
- Menambahkan adapter feed resmi Alfagift (`blog.alfagift.id/promo/feed/`) sebagai sumber verifikasi kampanye berperan `official_campaign_reference`; feed tidak menghasilkan harga SKU dan dihentikan pada 401/403/429 atau redirect keluar host.
- Menambahkan verifikasi kampanye konservatif berbasis kecocokan merchant, periode eksplisit, dan token judul; hasil ambigu/lemah tetap `unverified`. Harga promo, harga normal, dan `verification_status` tidak diubah.
- Menambahkan kolom provenance kampanye resmi ke snapshot, audit, workbook (`Verifikasi Kampanye Resmi`), catatan, run log, dan health summary; kampanye resmi ditulis ke `runtime/promo_official_campaigns.csv`.
- `verify_outputs.py` kini juga mewajibkan dan memeriksa `runtime/promo_official_campaigns.csv`.
- Menambah 16 tes resmi; total 235 tes lulus.
- Menambahkan antrean OCR selektif `runtime/promo_ocr_queue.csv`: hanya poster dari baris review tanpa teks produk atau artikel sukses tanpa baris produk tekstual, dengan filter logo/ikon/SVG, dedupe, dan batas 5 poster per artikel.
- Menambahkan worker `src/promo_ocr_worker.py` yang dapat dijalankan lokal atau di Colab, mencatat status unduhan/OCR per gambar tanpa retry pada 401/403/429, dan menulis `runtime/promo_ocr_results.csv` sebagai bukti review tanpa mengubah harga.
- Menambahkan notebook `docs/colab/Promo_OCR_Queue_Colab.ipynb`; `verify_outputs.py` kini juga mewajibkan `runtime/promo_ocr_queue.csv`.
- Menambahkan engine `--engine rapidocr` pada worker agar OCR bisa dijalankan lokal tanpa Tesseract; engine `tesseract` tetap tersedia.
- Mempertahankan pemisah baris pada `ocr_text` worker (RapidOCR dan Tesseract) agar bukti review lebih terbaca; tidak mengubah harga.
- Menambahkan `src/promo_ocr_review.py` dan CLI `src/import_ocr_results.py`: memvalidasi hasil OCR terhadap antrean dan mengekstrak hanya nominal eksplisit berawalan `Rp` menjadi `runtime/promo_ocr_review_candidates.csv` berstatus `needs_human_review` dengan konteks bukti; katalog, harga, dan `verification_status` tidak disentuh.
- Memperbarui notebook Colab `docs/colab/Promo_OCR_Queue_Colab.ipynb` untuk alur penuh: clone repo publik, RapidOCR, upload antrean, OCR, validasi/ekstraksi kandidat, dan unduh dua CSV hasil. Total 262 tes lulus.

## 6 November 2026
- Menggabungkan 27 modul tes menjadi 13 modul tematik; seluruh 219 kasus pytest tetap dipertahankan.
- Menghapus dua fungsi `main()` ad-hoc di file tes karena seluruh eksekusi tes sudah dilakukan oleh pytest.
- Memperbarui paket lokal dengan seluruh file output terbaru dari arsip output yang diberikan; folder runtime dan state lama tetap dipertahankan.
- Paket source untuk GitHub tetap bersih dari output, runtime, state, cache, dan virtual environment.

## 6 November 2026
- Percepatan pencocokan referensi harga dengan indeks SKU yang dinormalisasi sekali per batch, bukan menormalisasi seluruh referensi untuk setiap baris katalog.
- Pencarian kandidat SKU memakai inverted token index agar hanya membandingkan referensi yang memiliki token produk yang relevan. Kandidat fuzzy tetap untuk review dan tidak pernah memasang harga otomatis.
- LIVE 3/4 kini menampilkan durasi pembaruan database, pencocokan SKU, pembandingan harga, quality gate, ekspor, dan total proses.
- Menghapus ekspor CSV aktif/review mentah yang menduplikasi snapshot utama, serta CSV confirmed/review turunan yang sudah tersedia di workbook dan audit penuh.
- Workbook tidak lagi membuat tab audit penuh yang menduplikasi CSV katalog lengkap; pemformatan sel dibuat lebih efisien dengan style yang dipakai ulang.
- Nama file tes dibuat deskriptif tanpa akhiran nomor rilis.

## Fitur yang dipertahankan
- Scraping teks/HTML dan pencatatan URL gambar tanpa OCR.
- Riwayat promo permanen, carry-forward berbatas waktu, dan pemisahan expired dari katalog aktif.
- Validasi bukti harga, merchant, periode, kategori, dan quality gate sebelum ekspor.
- Referensi harga manual, karantina referensi bermasalah, alias SKU yang disetujui, dan kandidat pencocokan fuzzy untuk review.
- Launcher Windows yang memakai Python global dan tidak membuat virtual environment atau memasang dependency otomatis.
