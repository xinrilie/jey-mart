# Checklist QA JeyMart

Gunakan database uji dan akun baru. Ulangi alur utama di web dan perangkat Android atau iOS.

## Akun dan sesi

- [ ] Daftar, login, ubah nama profil, dan pastikan nama terbaru tetap tampil setelah aplikasi dibuka kembali.
- [ ] Matikan koneksi saat membuka aplikasi dengan sesi tersimpan. Nyalakan koneksi kembali dan pastikan sesi pulih tanpa mengisi ulang kata sandi.
- [ ] Reset kata sandi dengan jawaban benar. Pastikan kata sandi lama dan sesi sebelumnya ditolak.

## Katalog dan keranjang

- [ ] Buka layar Produk, gulir sampai halaman tambahan dimuat, lalu ganti kategori sebelum respons pertama kembali. Pastikan semua hasil cocok dengan kategori baru.
- [ ] Uji pencarian dari Home, hapus kata kunci, dan ubah urutan. Pastikan jumlah hasil mengikuti filter aktif.
- [ ] Coba tap biasa serta aksi tekan-tahan dan geser pada kartu produk. Pastikan item, favorit, dan badge keranjang mengikuti tindakan yang dipilih.
- [ ] Ubah jumlah, hapus item, dan pastikan subtotal serta batas stok konsisten.

## Checkout dan pesanan

- [ ] Buat pesanan biasa. Cocokkan keranjang, alamat, metode bayar, ongkir, dan total pada detail pesanan.
- [ ] Simulasikan koneksi gagal saat mengirim checkout. Setelah koneksi pulih, gunakan **Cek Pesanan** dan pastikan riwayat hanya berisi satu pesanan untuk percobaan tersebut.
- [ ] Hapus alamat yang pernah dipakai. Pastikan detail pesanan lama masih menampilkan alamatnya dan alamat lain bisa dipilih untuk pesanan baru.
- [ ] Cek status simulasi dan tombol **Pesanan Diterima**. Pastikan pesanan yang dikonfirmasi tetap berstatus selesai setelah dibuka kembali.
