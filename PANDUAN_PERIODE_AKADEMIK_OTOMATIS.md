> **Status proyek saat ini (12 Desember 2026):** migrasi awal periode otomatis sudah dijalankan dan tiga pemeriksaan database telah dinyatakan sesuai. Jangan jalankan ulang file SQL lama yang disebut pada panduan historis ini. Lanjutkan dengan `PANDUAN_LANJUTAN_INTEGRASI_PERIODE.md` dan migrasi tambahan `fe/supabase/migrations/202612120001_period_id_all_modules.sql`.

# Panduan Penerapan Periode Akademik Otomatis SI-BEO

## Keputusan yang diterapkan

- Tahun akademik berjalan dari **1 Agustus sampai 31 Juli**.
- Zona waktu penentu tanggal adalah **Asia/Makassar (WITA)**.
- Sistem membuat periode akademik secara otomatis berdasarkan tanggal saat ini.
- Tidak ada lagi pengubahan periode aktif secara manual melalui aplikasi.
- Proposal menjadi sumber periode untuk agenda kegiatan dan laporan.
- Periode dokumen lama dipertahankan ketika periode aktif berganti.

## Perubahan pada proyek

### Backend dan database

1. `be/src/services/periodService.ts`
   - Endpoint daftar periode memastikan periode berdasarkan tanggal kampus sebelum mengembalikan daftar.
2. `be/src/controllers/periodController.ts` dan `be/src/routes/periodRoutes.ts`
   - API hanya menyediakan pembacaan daftar periode.
   - Endpoint tambah periode dan aktivasi manual dihapus.
3. `fe/supabase/migrations/202612110003_automatic_academic_periods.sql`
   - Menambahkan fungsi kalkulasi dan pembuatan periode otomatis.
   - Menambahkan `period_id` pada `activity_documents` dan `activity_agendas`.
   - Mengisi `period_id` untuk data proposal, laporan, dan agenda yang sudah ada berdasarkan `tahun_akademik`.
   - Proposal baru mendapatkan periode berdasarkan tanggal pengajuan dalam zona waktu WITA.
   - Agenda mewarisi periode proposal.
   - Laporan mewarisi periode agenda/proposal, tanpa mengikuti tanggal unggah.
   - Menonaktifkan jalur pengubahan periode aktif secara manual.
4. `be/src/services/documentService.ts` tidak perlu mengirim `period_id` dari browser. Database menetapkan relasi periode sebagai sumber kebenaran.

### Frontend

- `fe/src/utils/periodeStorage.ts` menjadi pembaca/sinkronisasi daftar periode, bukan penyimpan atau pengaktif periode manual.
- `fe/src/hooks/useAcademicPeriods.ts` menyediakan opsi periode yang sama untuk seluruh halaman dan memperbarui daftar saat backend mengirim pembaruan.
- Filter periode pada dashboard, rekapitulasi, proposal/laporan, agenda, pengumpulan, pengumuman, struktur organisasi, data anggota, serta data beasiswa diarahkan ke daftar periode bersama.
- Nilai awal periode tidak lagi dikunci ke `2026/2027`.

## Langkah yang harus dilakukan

### 1. Cadangkan database Supabase

Sebelum menjalankan migrasi, buat backup database atau pastikan tersedia titik pemulihan.

### 2. Jalankan migrasi SQL

1. Buka **Supabase Dashboard** proyek SI-BEO.
2. Masuk ke **SQL Editor**.
3. Buat query baru.
4. Salin seluruh isi file `fe/supabase/migrations/202612110003_automatic_academic_periods.sql`.
5. Jalankan query dan pastikan tidak ada error.

Migrasi ini aman untuk data periode yang sudah ada: periode historis diambil dari nilai `tahun_akademik` yang tersimpan. Jangan menghapus tabel `academic_periods`, `activity_documents`, atau `activity_agendas`.

### 3. Deploy backend

Deploy ulang backend dari folder `be` agar API `/periods` menggunakan mekanisme otomatis dan tidak lagi menyediakan endpoint aktivasi manual.

### 4. Deploy frontend

Build dan deploy frontend dari folder `fe`. Jika sebelumnya aplikasi sudah terbuka di browser, lakukan hard refresh atau logout-login agar daftar periode tersinkron ulang.

## Skenario pengujian

Gunakan tanggal uji yang mewakili batas tahun akademik. Tanggal dapat diuji pada fungsi database dengan parameter eksplisit:

| Tanggal uji (WITA) | Hasil yang diharapkan |
|---|---|
| 31 Juli 2026 | 2025/2026 |
| 1 Agustus 2026 | 2026/2027 |
| 31 Juli 2027 | 2026/2027 |
| 1 Agustus 2027 | 2027/2028 |

Alur proposal-laporan:

1. Buat proposal pada Juli 2026. Pastikan `tahun_akademik = 2025/2026` dan `period_id` mengarah ke periode 2025/2026.
2. Setujui proposal sampai agenda kegiatan terbentuk. Pastikan agenda memiliki `period_id` dan `tahun_akademik` yang sama dengan proposal.
3. Tandai kegiatan selesai.
4. Ubah tanggal pengujian ke Agustus 2026 atau tunggu tanggal tersebut, lalu kirim laporan.
5. Pastikan laporan tetap memiliki periode 2025/2026, sama dengan proposal dan agenda, walaupun tanggal unggahnya sudah Agustus 2026.
6. Pastikan filter di halaman Biro, MPM, Ormawa, Agenda, dan Rekapitulasi menampilkan dokumen tersebut di periode 2025/2026.
7. Uji revisi proposal/laporan dan pastikan `period_id` tidak berubah.

## Catatan cakupan

Beberapa halaman lama seperti Pengumpulan dan Laporan Kegiatan masih memiliki data contoh (mock) lokal, bukan seluruhnya bersumber dari tabel workflow dokumen Supabase. Opsi periode pada halaman tersebut sudah diarahkan ke daftar periode bersama, tetapi data contoh yang tertanam tidak berubah menjadi data produksi hanya dengan migrasi ini. Jika halaman tersebut akan dipakai sebagai fitur operasional, perlu tahap integrasi backend tersendiri.

## Validasi build

- Pemeriksaan TypeScript frontend: berhasil (`npx tsc -b`).
- Pemeriksaan TypeScript backend: berhasil (`npx tsc --noEmit`).
- `npm run build` frontend: pemeriksaan TypeScript berhasil, tetapi bundling Vite di lingkungan pemeriksaan ini tidak dapat dijalankan karena binary `vite` mengembalikan `Permission denied`. Jalankan `npm run build` pada komputer pengembangan Windows/Linux milik tim untuk validasi build penuh.
