# SI-BEO — Lanjutan Integrasi Periode Akademik

Dokumen ini melengkapi migrasi otomatis periode akademik yang sebelumnya sudah dijalankan di Supabase.

## Ringkasan perubahan source code

1. Periode pada Proposal dan Agenda dibaca sebagai `periodId` dari database, sedangkan `tahunAkademik` tetap dipertahankan sebagai label tampilan agar kompatibel dengan UI yang ada.
2. Dashboard Biro dan Ormawa memfilter dokumen/agenda berdasarkan UUID periode. Data anggota dan beasiswa juga membawa relasi periode dari database.
3. Filter Proposal, Agenda, Rekapitulasi, Beasiswa, Pengumuman, dan Anggota menggunakan `period_id` jika tersedia; label tahun tetap menjadi fallback kompatibilitas.
4. Struktur Biro dan Struktur Ormawa mencari data berdasarkan `period_id`, bukan hanya teks periode.
5. `GET /periods` tidak lagi mengirim `p_date: null` ke RPC. Backend memanggil fungsi tanpa argumen sehingga default tanggal WITA database digunakan.
6. Fungsi `ensure_academic_period` membatasi pemanggil authenticated agar tidak dapat memaksa periode aktif ke tanggal lain melalui argumen RPC.
7. Kontrak RPC pengiriman laporan dipulihkan ke signature tujuh argumen yang digunakan backend, termasuk `p_legacy_id`.
8. Desain UI tidak diubah.

## SQL lanjutan yang harus dijalankan

Karena migrasi awal periode sudah berhasil dijalankan, jalankan file berikut sebagai migrasi tambahan:

`fe/supabase/migrations/202612120001_period_id_all_modules.sql`

Migrasi tambahan ini:

- Menambahkan `period_id` pada pengumuman, anggota Ormawa, struktur organisasi, struktur Biro, calon penerima beasiswa, penerima beasiswa, dan riwayat beasiswa.
- Mengisi relasi berdasarkan label periode yang telah tersimpan.
- Menghentikan transaksi jika menemukan label periode yang tidak valid atau data yang tidak dapat dipetakan.
- Menambahkan foreign key, indeks, dan trigger sinkronisasi untuk data baru/perubahan periode.
- Memperbaiki hak eksekusi fungsi periode otomatis untuk pengguna authenticated.
- Menghapus overload enam argumen `submit_activity_report` yang tidak digunakan dan mengembalikan fungsi tujuh argumen sesuai kontrak backend.

Jalankan seluruh file sekaligus di Supabase SQL Editor. Jangan menjalankan ulang migrasi periode pertama.

## Setelah SQL berhasil

1. Deploy ulang backend dari folder `be`.
2. Build dan deploy frontend dari folder `fe`.
3. Logout lalu login kembali pada aplikasi, atau lakukan hard refresh.
4. Uji pemuatan daftar periode di halaman yang memakai filter periode.
5. Uji filter periode lama pada Dashboard Biro dan Dashboard Ormawa.
6. Uji simpan dan baca Struktur Biro/Ormawa pada dua periode berbeda.
7. Uji tambah dan ubah anggota, calon penerima/penerima beasiswa, serta pengumuman. Pastikan `period_id` terisi sesuai label periode yang dipilih.
8. Uji alur laporan: pilih Agenda yang selesai, kirim laporan, lalu pastikan laporan memiliki `period_id` yang sama dengan Proposal dan Agenda serta `legacy_id` tersimpan.

## Pemeriksaan SQL setelah migrasi

```sql
SELECT 'announcements' AS tabel, COUNT(*) FILTER (WHERE period_id IS NULL) AS tanpa_periode FROM public.announcements
UNION ALL SELECT 'ormawa_members', COUNT(*) FILTER (WHERE period_id IS NULL) FROM public.ormawa_members
UNION ALL SELECT 'organization_structures', COUNT(*) FILTER (WHERE period_id IS NULL) FROM public.organization_structures
UNION ALL SELECT 'bureau_structures', COUNT(*) FILTER (WHERE period_id IS NULL) FROM public.bureau_structures
UNION ALL SELECT 'scholarship_applicants', COUNT(*) FILTER (WHERE period_id IS NULL) FROM public.scholarship_applicants
UNION ALL SELECT 'scholarship_recipients', COUNT(*) FILTER (WHERE period_id IS NULL) FROM public.scholarship_recipients
UNION ALL SELECT 'scholarship_history', COUNT(*) FILTER (WHERE period_id IS NULL) FROM public.scholarship_history;
```

Semua nilai `tanpa_periode` harus `0`.

Periksa konsistensi relasi Proposal–Agenda–Laporan:

```sql
SELECT COUNT(*) AS relasi_tidak_konsisten
FROM public.activity_agendas a
JOIN public.activity_documents p ON p.id = a.proposal_document_id
LEFT JOIN public.activity_documents r ON r.id = a.report_document_id
WHERE a.period_id IS DISTINCT FROM p.period_id
   OR (r.id IS NOT NULL AND r.period_id IS DISTINCT FROM p.period_id);
```

Hasil harus `0`.

## Cakupan yang masih berupa data contoh

Halaman `Pengumpulan.tsx` dan `LaporanKegiatan.tsx` pada sisi Ormawa masih menggunakan data contoh lokal sesuai catatan audit pada panduan sebelumnya. Filter periodenya sudah menggunakan daftar periode bersama, tetapi isi data contoh tersebut belum menjadi data operasional Supabase. Migrasi periode tidak mengubah status tersebut.

## Hasil pemeriksaan source

- Backend TypeScript: lulus dengan TypeScript global 5.8.3.
- Frontend TypeScript: lulus dengan TypeScript global 5.8.3.
- Build Vite penuh belum dapat diverifikasi pada lingkungan ini karena arsip membawa dependensi Rolldown yang tidak memiliki native binding Linux. Jalankan `npm run build` di komputer pengembangan tim setelah dependensi dipasang sesuai lockfile.
- SQL lanjutan belum dijalankan terhadap database Supabase; jalankan setelah backup tetap tersedia dan verifikasi hasilnya menggunakan query di atas.
