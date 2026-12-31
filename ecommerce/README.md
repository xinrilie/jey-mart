# JeyMart Frontend

Aplikasi Expo dan React Native untuk katalog, keranjang, checkout, dan riwayat pesanan. Data katalog, akun, dan pesanan berasal dari [API PHP](../backend-php/README.md).

## Menjalankan

Ikuti [panduan setup repo](../README.md#getting-started) untuk menyalakan API. Dari folder `ecommerce`, jalankan perintah berikut.

```bash
npm ci
npm run web
```

Untuk perangkat fisik, isi `EXPO_PUBLIC_API_URL` dengan URL API yang dapat dijangkau perangkat. Contoh PowerShell untuk backend lokal melalui Wi-Fi:

```powershell
$env:EXPO_PUBLIC_API_URL = "http://192.168.1.15:8000"
npm start
```

## Verifikasi

```bash
npm run lint
npm run typecheck
npm test
npx expo export --platform web
```

Tes Node memverifikasi klien HTTP tanpa server. Alur API lengkap diuji melalui `php ../backend-php/test_api.php`. Gunakan [checklist QA manual](tests/qa-manual.md) untuk pengujian di browser dan perangkat.

Hasil ekspor web berada di `dist/`. Sajikan folder tersebut dengan fallback ke `index.html` untuk URL seperti `/products` dan `/orders`. Isi `EXPO_PUBLIC_API_URL` sebelum ekspor jika API berada di host berbeda.

Pembayaran, chat penjual, dan pelacakan pengiriman memakai simulasi demo.
