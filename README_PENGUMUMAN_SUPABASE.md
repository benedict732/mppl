# Integrasi Modul Pengumuman ke Supabase

## Perubahan
- Pengelolaan pengumuman Biro dan BEM/BPM/MPM menggunakan tabel `public.announcements`.
- Foto pengumuman diunggah ke bucket `announcement-media`; database hanya menyimpan storage path.
- Halaman Visitor (Beranda, daftar pengumuman, dan detail) membaca data yang dipublikasikan dari Supabase.
- BEM/BPM/MPM hanya melihat dan mengelola pengumuman milik organisasinya pada halaman pengelola. Biro dapat mengelola seluruh pengumuman.
- Hak akses baris tetap dikendalikan oleh RLS; migrasi tambahan memberikan hak akses tabel yang diperlukan.
- Desain antarmuka dan alur formulir yang sudah ada dipertahankan.

## Langkah penerapan Supabase
1. Buka Supabase Dashboard → SQL Editor.
2. Buka file `supabase/migrations/202612060002_announcement_permissions.sql`.
3. Salin seluruh isi file dan jalankan **satu kali** di SQL Editor.
4. Pastikan bucket `announcement-media` sudah tersedia. Bucket ini dibuat oleh migrasi awal `202612060001_initial_schema.sql`.

Jangan menjalankan ulang migrasi awal jika sudah pernah diterapkan. Migrasi tambahan ini hanya untuk privilege tabel dan kebijakan penghapusan file gambar.

## Langkah penerapan lokal
1. Pertahankan file `.env.local` milik proyekmu (file tersebut tidak disertakan dalam ZIP pembaruan).
2. Ekstrak ZIP pembaruan ke folder proyek, timpa file sumber yang lama, tetapi jangan menghapus `.env.local`.
3. Jalankan `npm install` jika diperlukan.
4. Jalankan `npm run build`.
5. Jalankan `npm run dev` untuk pengujian.

## Skenario uji
1. Login sebagai Biro, buat pengumuman Beasiswa dengan foto.
2. Pastikan data muncul di daftar pengelola dan halaman Visitor.
3. Edit pengumuman, termasuk mengganti foto; pastikan perubahan tampil di Visitor.
4. Hapus pengumuman dan pastikan tidak lagi tampil di Visitor.
5. Login sebagai BEM, buat pengumuman Kegiatan Ormawa.
6. Pastikan BEM hanya melihat pengumuman milik BEM di halaman pengelola.
7. Login sebagai BPM/MPM dan pastikan masing-masing hanya melihat pengumuman organisasinya.
8. Pastikan pengumuman BEM/BPM/MPM tampil di halaman Visitor setelah dipublikasikan.

## Catatan
- Data lama yang hanya tersimpan di `localStorage` tidak otomatis dipindahkan ke Supabase. Jika ada data pengumuman lama yang masih diperlukan, data tersebut perlu dimigrasikan secara terpisah.
- Build TypeScript (`tsc -b`) berhasil pada pemeriksaan pembaruan ini. Bundling Vite belum dapat diverifikasi di lingkungan pemeriksaan karena ZIP sumber menyertakan dependensi native Windows, sedangkan lingkungan pemeriksaan Linux tidak memiliki binding native yang sesuai. Jalankan `npm install` dan `npm run build` pada lingkungan Windows proyekmu.
