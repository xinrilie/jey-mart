# PromoKita — E-Commerce (Expo + PHP API)

Aplikasi e-commerce gaya Shopee/Tokopedia untuk tugas kuliah: login, katalog produk, detail, keranjang, checkout, konfirmasi, riwayat, profil. Frontend **Expo / React Native** (Expo Router, bisa jalan di Web/Android/iOS) dan backend **PHP 8.2 REST API + PDO SQLite** (`../backend-php/`).

## Cara menjalankan

Butuh **PHP >= 8.2** (dengan `pdo_sqlite`) dan **Node.js >= 22**.

1. Jalankan backend PHP:
```bash
cd backend-php
php -S localhost:8000 index.php
```

2. Jalankan frontend Expo:
```bash
cd ecommerce
npm install
npx expo start --web
```

Lalu buka **http://localhost:8081** di browser. (Opsional: set `EXPO_PUBLIC_API_URL` jika server PHP berjalan di host/port lain.)

## Akun demo

| Email | Password |
|---|---|
| `jey@demo` | `demo123` |

Bisa juga daftar akun baru lewat layar **Daftar Akun** (nama, email, password).

## Alur demo (8 layar)

1. **Login** — email + password, tautan Lupa Password & Daftar Akun.
2. **HomePage** — search, ikon Cart/Akun, Banner Promo, grid produk (nama + harga).
3. **Daftar Produk** — search, filter kategori, urutkan (nama, harga, rating, terjual).
4. **Detail Produk** — gambar, nama, rating & terjual, ikon favorit/share/chat, stepper jumlah `[-] [1] [+]`, tombol **Cart** & **Beli Sekarang**, deskripsi.
5. **Keranjang** — ubah jumlah/hapus item, total, tombol Checkout.
6. **Konfirmasi Pesanan** — "Pesanan berhasil", Nomor Order, rincian item, total, tombol Lacak Pesanan.
7. **Riwayat** — daftar pesanan milik user yang login.
8. **Profil** — nama/email, edit data akun, alamat (CRUD, 1 default), Riwayat Pesanan, Keluar.

Di Detail Produk: ikon hati menyimpan favorit, ikon share menyalin teks produk, ikon chat membuka chat demo dengan balasan otomatis penjual.

## Yang dimock (disengaja, untuk demo)

- **Pembayaran**: COD / transfer manual — tidak ada payment gateway.
- **Chat**: balasan otomatis demo, bukan messaging nyata.
- **Lacak Pesanan**: status berbasis timer demo dari waktu order — `< 2 menit` Diproses, `2–5 menit` Dikirim, `> 5 menit` Selesai.
- **Lupa Password**: reset langsung di perangkat ini; tidak ada email yang dikirim. Hanya berhasil bila email terdaftar.
- **Auth**: lokal di SQLite dengan salted SHA-256 (demo-grade, bukan untuk production).

## Struktur folder

```
app/              layar Expo Router (tabs + stack)
components/       ProductCard, SearchBar, QtyStepper, Banner, EmptyState, AppAlert
services/         types.ts, db.ts (schema+seed), api.ts (seluruh akses data)
lib/              format.ts (Rp/tanggal), session.ts, productImages.ts
providers/        AuthProvider (sesi login)
assets/products/  gambar produk lokal (16) + banner
tests/            checklist QA manual (qa-manual.md)
```

Semua gambar produk adalah file lokal — tidak ada URL gambar remote saat runtime, jadi demo tetap jalan tanpa internet setelah install.

## Build / export web

```bash
npx expo export --platform web
```

Hasil export di `dist/` perlu disajikan server statis yang mengirim header COOP/COEP untuk SQLite web. Untuk demo kelas, cara utama tetap `npx expo start --web`.

## Tech stack

Expo SDK 58 · Expo Router · React Native Web · `expo-sqlite` · TypeScript
