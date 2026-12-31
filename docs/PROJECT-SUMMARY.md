# JeyMart — Ringkasan Proyek & Handoff

Dokumen ini merangkum arsitektur, fitur, perbaikan, dan status terkini proyek e-commerce **JeyMart** (`D:\Project\JeyMart`) untuk kebutuhan laporan **EAS Aplikasi Mobile** maupun kelanjutan pengembangan.

---

## 1. Tech Stack & Struktur Direktori

- **Frontend Mobile/Web**: Expo SDK 58 (`expo-router`, React Native 0.88.2, React 19.3, TypeScript, `react-native-gesture-handler`, `react-native-reanimated`).
- **Backend REST API**: PHP 8.2 native (`PDO` SQLite, CORS headers, Bearer token auth).
- **Database**: SQLite (`backend-php/data/ecommerce.sqlite`) dengan `PRAGMA foreign_keys = ON`.

```text
JeyMart/
├── backend-php/
│   ├── config/database.php     # Koneksi PDO SQLite, migrasi & seed
│   ├── data/.htaccess          # Proteksi folder database dari akses HTTP langsung
│   ├── lib/auth.php            # Token 64-hex, expiry 7 hari, revokasi, rate limit
│   ├── lib/response.php        # CORS, JSON response, security headers
│   ├── index.php               # Router REST API lengkap
│   ├── test_api.php            # Uji end-to-end API PHP
│   └── README.md
└── ecommerce/
    ├── app/
    │   ├── _layout.tsx         # Root Stack + AuthProvider + QuickMenuProvider
    │   ├── (tabs)/             # home.tsx, products.tsx, promo.tsx, cart.tsx, profile.tsx
    │   ├── product/[id].tsx    # Detail produk + favorit + share + chat + beli
    │   ├── checkout.tsx        # Pilih alamat, metode bayar, ringkasan, buat pesanan
    │   ├── order-success.tsx   # Konfirmasi order berhasil
    │   ├── orders.tsx          # Riwayat pesanan
    │   ├── order/[id].tsx      # Detail/lacak pesanan + address_snapshot + Pesanan Diterima
    │   ├── addresses.tsx       # CRUD alamat + set default
    │   ├── favorites.tsx       # Daftar favorit
    │   ├── chat/[productId].tsx
    │   ├── login.tsx / register.tsx / forgot-password.tsx
    ├── components/
    │   └── ProductCard.tsx     # Kartu produk + gesture hold-and-drag QuickMenu
    ├── providers/
    │   ├── AuthProvider.tsx    # State sesi user + login/logout/refresh
    │   └── QuickMenuProvider.tsx # Overlay global & tombol radial QuickMenu
    ├── services/
    │   ├── api.ts              # Client HTTP fetch ke PHP REST API
    │   └── types.ts            # Definisi tipe TypeScript (User, Order, AddressSnapshot, dll.)
    └── lib/
        ├── session.ts          # Penyimpanan token & userId di AsyncStorage
        ├── format.ts           # Format Rupiah & tanggal
        └── productImages.ts    # Aset gambar produk lokal (p01–p16)
```

---

## 2. Backend PHP REST API (`backend-php/`)

### Endpoint Utama
- **Auth**:
  - `POST /api/auth/register` — validasi password >= 6 karakter, pertanyaan & jawaban keamanan (`password_hash`), mengembalikan `{ user, token }`.
  - `POST /api/auth/login` — verifikasi `password_verify`, rate-limit 10x/5 menit (`429`), mengembalikan `{ user, token }`.
  - `POST /api/auth/logout` — hapus token aktif.
  - `GET /api/auth/me` & `PATCH /api/auth/profile` — butuh Bearer token.
  - `GET /api/auth/security-question?email=...` & `POST /api/auth/reset-password` — verifikasi jawaban keamanan + revokasi seluruh token lama user (`revokeUserTokens`).
- **Katalog & Favorit**: `GET /api/categories`, `GET /api/products`, `GET /api/products/featured`, `GET /api/products/{id}`, `GET /api/favorites`, `POST /api/favorites/toggle`.
- **Keranjang**: `GET /api/cart`, `POST /api/cart/items`, `PATCH /api/cart/items/{productId}`, `DELETE /api/cart/items/{productId}`, `DELETE /api/cart`.
- **Alamat**: `GET /api/addresses`, `POST /api/addresses`, `PATCH /api/addresses/{id}` (allowlist kolom + menjaga minimal 1 alamat default), `DELETE /api/addresses/{id}` (otomatis mempromosikan alamat lain jika default dihapus), `POST /api/addresses/{id}/default`.
- **Pesanan**:
  - `GET /api/orders`, `GET /api/orders/{id}`, `GET /api/orders/{id}/items` (cek kepemilikan order).
  - `POST /api/orders` memvalidasi alamat dan stok lalu membuat pesanan, menyimpan snapshot alamat, mengurangi stok, dan mengosongkan keranjang dalam satu transaksi. Permintaan ulang dengan kunci yang sama dan pilihan yang sama mengembalikan pesanan yang sudah ada. Perubahan alamat atau metode pembayaran untuk kunci tersebut mendapat HTTP 409.
  - `POST /api/orders/{id}/complete` — ubah `status = 'selesai'` di database saat user menekan **"Pesanan Diterima"**.

### Pengaturan deployment

- API memakai parameter PDO, `password_hash`, sesi Bearer dengan masa berlaku tujuh hari, pemeriksaan kepemilikan data, dan pembatasan percobaan login dan reset kata sandi.
- Gunakan `APP_ENV=production`, `ALLOWED_ORIGIN` yang sesuai, HTTPS, dan direktori SQLite di luar document root. Lihat [konfigurasi backend](../backend-php/README.md).
- Pembayaran dan pelacakan pengiriman masih berupa simulasi demo.

---

## 3. Fitur Radial QuickMenu (Long-Press & Drag pada `ProductCard`)

- **File terkait**: `ecommerce/components/ProductCard.tsx`, `ecommerce/providers/QuickMenuProvider.tsx`, `ecommerce/app/(tabs)/home.tsx`, `ecommerce/app/(tabs)/products.tsx`.
- **Cara kerja**:
  1. `Gesture.Exclusive(pan, tap)` di `ProductCard.tsx` memisahkan tap biasa (ke halaman detail) dengan `Gesture.Pan().activateAfterLongPress(210)` (membuka QuickMenu).
  2. Saat aktif, `QuickMenuProvider` menampilkan overlay gelap bersih (`rgba(0,0,0,0.88)`), kartu produk yang terangkat (`scale: 1.03`), 4 tombol radial (**Keranjang, Favorit, Bagikan, Detail**) dengan sudut 6 zona (`getFanAnglesWorklet`) agar tidak terjepit di tepi atas/bawah/kiri/kanan, serta `HoverLabel` di bagian bawah.
  3. Tracking jari menggunakan delta `event.translationX - startTx` dan `event.translationY - startTy` di worklet Reanimated (`activeIndexSV` & `buttonProgress`) dengan `dead zone` `26px`, jarak terdekat `PROXIMITY_RADIUS = 92`, hysteresis `6px`, dan umpan balik getaran haptic (`expo-haptics`).
  4. `FlatList` di `home.tsx` dan `products.tsx` memakai `FlatList` dari `react-native-gesture-handler` dengan `scrollEnabled={!isQuickMenuOpen}`, serta `collapsable={false}` pada `cardNode` dan `overlayRef`.
- **Status UI Akhir**:
  - Mapping koordinat dan pemilihan tombol radial sudah berjalan akurat; indikator debug (`fingerCursor` dan tanda titik awal `originDot`) telah dihapus sehingga tampilan akhir bersih hanya menampilkan kartu terangkat, 4 tombol aksi radial, dan label aksinya.

---

## 4. Cara Menjalankan & Verifikasi

Lihat [setup dan verifikasi](../README.md#getting-started) serta [checklist QA](../ecommerce/tests/qa-manual.md).
