# JeyMart Backend (PHP 8.2 + PDO SQLite)

Backend REST API berbasis PHP native (`PDO` SQLite) untuk aplikasi mobile/web JeyMart.

## Menjalankan Server PHP

```bash
cd backend-php
php -S localhost:8000 index.php
```

Database SQLite akan otomatis dibuat dan di-seed di `backend-php/data/ecommerce.sqlite` saat request pertama masuk.

## Konfigurasi server

| Variabel | Kegunaan |
| --- | --- |
| `APP_ENV=production` | Menonaktifkan akun demo, termasuk sesi dari database lama. |
| `ALLOWED_ORIGIN` | Daftar origin frontend web yang diizinkan, dipisahkan dengan koma. |
| `JEYMART_DB_PATH` | Lokasi file SQLite. Untuk deployment, gunakan direktori persisten di luar document root. |

Sajikan API produksi melalui HTTPS. Cadangkan SQLite sebelum melakukan upgrade. Migrasi skema berjalan saat API menerima permintaan pertama.

## Akun demo lokal

- **Email**: `jey@demo`
- **Password**: `demo123`
- **Jawaban Keamanan**: `kucing`

## Tes

```bash
php test_api.php
```

Skrip menjalankan server PHP dan database SQLite sementara, lalu membersihkannya saat selesai. Jalankan dari folder ini.
