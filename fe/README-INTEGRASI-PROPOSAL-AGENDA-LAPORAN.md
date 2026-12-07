# Integrasi Supabase: Proposal, Agenda, dan Laporan

## Sebelum menjalankan aplikasi

1. Buka Supabase Dashboard → SQL Editor.
2. Jalankan isi file `supabase/migrations/202612060004_activity_document_file_types.sql` satu kali.
   - Migrasi awal `001`, `002`, dan `003` tidak perlu dijalankan ulang apabila sebelumnya sudah berhasil diterapkan.
3. Salin file `.env.local` dari folder proyek lama ke folder root proyek ini. File tersebut sengaja tidak disertakan di ZIP.
4. Jalankan `npm install`, lalu `npm run dev`.
5. Jalankan `npm run build` untuk pemeriksaan TypeScript dan build frontend.

## Halaman yang sudah diarahkan ke Supabase

- Biro: `AgendaKegiatan`, `ProposalLaporan`, dan `Rekapitulasi`.
- MPM: `MPMPengumpulanLaporan`.
- BEM/BPM/MPM: `ProposalLaporanKegiatan`, `PengumpulanKegiatan`, `RevisiDokumen`, dan `AgendaKegiatanOrmawa`.

Tampilan halaman dipertahankan. Pengambilan daftar dokumen, daftar agenda, pengajuan, unggah berkas, pengiriman revisi, pemeriksaan MPM/Biro, dan perubahan status agenda menggunakan Supabase.

## Alur data

1. Proposal BEM/BPM masuk antrean MPM. Proposal MPM masuk langsung ke antrean Biro.
2. MPM meneruskan atau meminta revisi melalui RPC `review_activity_document`.
3. Biro menyetujui, meminta revisi, atau menolak proposal melalui RPC yang sama. Persetujuan proposal otomatis membuat agenda melalui trigger database.
4. Ormawa menandai agenda selesai. Laporan hanya dapat dikirim untuk agenda selesai dan pemilik yang sesuai.
5. Satu agenda hanya dapat memiliki satu laporan. Revisi laporan memperbarui dokumen yang sama dan menambah versi, bukan membuat laporan baru.
6. Persetujuan laporan mengunci laporan dan agenda.

Berkas proposal/laporan disimpan pada bucket privat `activity-documents` dan dibuka menggunakan signed URL.

## Catatan

- Data proposal/agenda/laporan baru yang dikirim dari halaman terintegrasi akan tersimpan di Supabase. Data lama yang hanya ada di `localStorage` tidak dipindahkan otomatis.
- Halaman `biro/Pengumpulan.tsx` yang sebelumnya berisi data contoh tidak diubah; antrean pemeriksaan utama tetap berada di `biro/ProposalLaporan.tsx`.
- Dashboard ringkasan dan halaman lain di luar daftar di atas belum termasuk perubahan tahap ini.
