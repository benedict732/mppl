# Perbaikan Riwayat Versi dan Catatan Pemeriksaan

Perbaikan ini menangani penyimpanan dan penampilan riwayat versi proposal/laporan serta catatan pemeriksaan MPM dan Biro.

## Perubahan

1. Riwayat versi sekarang menggabungkan snapshot `document_versions` dengan catatan/keputusan dari `document_reviews` berdasarkan `versi_dokumen`.
2. Setiap pemeriksaan baru otomatis menyinkronkan keputusan dan catatannya ke snapshot versi yang sedang diperiksa.
3. Migrasi SQL melakukan backfill catatan pemeriksaan yang sudah ada ke snapshot versi masing-masing.
4. Saat Ormawa mengirim versi revisi baru, catatan MPM/Biro pada dokumen aktif dikosongkan. Catatan versi sebelumnya tetap tersimpan dalam riwayat pemeriksaan dan snapshot versi sebelumnya.
5. Halaman Proposal & Laporan memuat ulang data ketika jendela kembali aktif, dan memperbarui detail dokumen yang sedang dibuka.

## Migrasi wajib

Jalankan file berikut satu kali melalui Supabase Dashboard → SQL Editor:

`supabase/migrations/202612060005_document_version_review_history.sql`

Migrasi ini tidak menghapus dokumen, file Storage, riwayat pemeriksaan, atau versi. Migrasi menambahkan trigger sinkronisasi dan memperbaiki snapshot versi berdasarkan baris `document_reviews` yang sudah tersimpan.

## Setelah migrasi

1. Jalankan `npm install` jika menggunakan folder proyek baru.
2. Jalankan `npm run build`.
3. Login sebagai Ormawa dan buka Proposal & Laporan.
4. Buka dokumen yang sudah pernah diperiksa. Periksa catatan MPM/Biro pada setiap versi.
5. Uji revisi baru. Pastikan versi sebelumnya tetap menampilkan catatan lama, sedangkan versi baru memulai tanpa catatan pemeriksaan.
