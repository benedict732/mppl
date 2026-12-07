# Integrasi Modul Beasiswa ke Supabase

## Cakupan perubahan

- Halaman `DataCalonPenerima.tsx` membaca dan menulis data melalui `scholarshipService.ts`.
- Halaman `DataPenerima.tsx` membaca dan menulis data melalui `scholarshipService.ts`.
- Riwayat beasiswa dibaca dari tabel `scholarship_history`.
- Perubahan status calon menjadi `Penerima` disinkronkan ke `scholarship_recipients` oleh trigger database.
- Pendaftaran ulang dari calon maupun penerima menggunakan RPC transaksional: arsip dibuat, data lama dihapus, lalu pengajuan baru dibuat dalam satu transaksi.
- Impor Excel pada halaman Data Penerima menyimpan setiap baris ke Supabase.
- Data lama dari localStorage diimpor satu kali jika tabel Supabase terkait masih kosong. Data contoh dengan NIM dummy yang sebelumnya dikecualikan oleh antarmuka tidak ikut diimpor.

## Migrasi database wajib

Jalankan file berikut satu kali pada proyek Supabase yang sama:

`supabase/migrations/202612060006_scholarship_workflow.sql`

Cara menjalankan:

1. Buka Supabase Dashboard dan pilih proyek SI-BEO.
2. Masuk ke SQL Editor.
3. Buka file migrasi di atas dari folder proyek.
4. Salin seluruh isi file ke SQL Editor.
5. Jalankan query dan pastikan tidak ada pesan error.

Migrasi ini tidak membuat ulang tabel utama. Migrasi menambahkan dua fungsi transaksi untuk pendaftaran ulang dan memperbarui trigger sinkronisasi calon penerima ke penerima.

## Konfigurasi aplikasi

Pastikan `.env.local` pada komputer pengembang berisi:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
```

Jangan memasukkan `service_role` key ke frontend atau membagikannya dalam arsip proyek.

## Pengujian yang perlu dilakukan

1. Login sebagai Biro.
2. Buka Data Calon Penerima. Pastikan data dari Supabase tampil.
3. Tambahkan calon penerima baru, muat ulang halaman, dan pastikan data tetap ada.
4. Ubah status calon menjadi `Penerima`. Pastikan baris tidak lagi tampil pada daftar calon dan muncul pada Data Penerima.
5. Ubah status penerima menjadi `Selesai`, lalu muat ulang. Pastikan status tetap tersimpan.
6. Daftarkan ulang penerima. Pastikan data lama masuk ke Riwayat Beasiswa dan pengajuan baru muncul pada Data Calon Penerima.
7. Uji pendaftaran ulang calon berstatus `Tidak Lulus`. Pastikan status lama masuk ke riwayat dan pengajuan baru tercatat.
8. Hapus satu data uji dari masing-masing daftar dan pastikan penghapusan tercermin setelah halaman dimuat ulang.
9. Impor file Excel berisi beberapa mahasiswa. Pastikan seluruh baris valid tersimpan dan tidak membuat duplikasi untuk kombinasi NIM, program beasiswa, dan periode yang sama.
10. Login sebagai role non-Biro dan pastikan kebijakan RLS menolak akses ke tabel data beasiswa.

## Batas cakupan

Perubahan ini menghubungkan dua halaman basis data utama beasiswa. Halaman Dashboard dan Rekapitulasi yang masih menggunakan utilitas cache/localStorage akan diselaraskan pada tahap integrasi dashboard dan rekapitulasi. Desain antarmuka kedua halaman pengelolaan tidak diubah.

## Sinkronisasi Dashboard Biro

- KPI total penerima dan rincian per program pada `DashboardAdmin.tsx` kini membaca `scholarship_recipients` melalui `listScholarshipRecipients()` dari Supabase, bukan dari `localStorage`.
- KPI kegiatan, status kegiatan selesai, statistik proposal/laporan, dan daftar dokumen terbaru kini membaca `activity_agendas` serta `activity_documents` melalui `listActivityAgendas()` dan `listActivityDocuments()` dari Supabase.
- Statistik mencakup status `Penerima`, `Selesai`, dan `Diberhentikan`, sesuai keterangan pada dashboard sebelumnya.
- Dashboard memuat ulang statistik saat dibuka, saat jendela kembali aktif, dan setelah perubahan data beasiswa berhasil dilakukan.
- Jika permintaan ke Supabase gagal, dashboard menampilkan keterangan gagal memuat data dan mempertahankan statistik beasiswa terakhir yang tersedia; kegagalan koneksi tidak dianggap sebagai jumlah nol.
- Dashboard Biro sekarang menggunakan Supabase untuk ketiga kelompok data tersebut. Dashboard role Ormawa dan bagian Rekapitulasi belum termasuk dalam cakupan perubahan ini.

Migration `202612060006_scholarship_workflow.sql` juga memberikan hak akses tabel kepada role `authenticated`. Kebijakan RLS tetap membatasi akses data beasiswa untuk Biro/Superadmin.
