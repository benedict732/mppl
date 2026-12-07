-- Optional initial records. Run after the migration.
-- Profiles are created from Supabase Auth users by the auth trigger.
-- Create the Super Admin account in Supabase Authentication first, then promote
-- its profile using the SQL shown in README_BACKEND.md.

insert into public.academic_periods(tahun, aktif) values
 ('2026/2027', true), ('2025/2026', false), ('2024/2025', false)
on conflict (tahun) do nothing;

insert into public.ormawa_profiles(role, nama) values
 ('bem','Badan Eksekutif Mahasiswa'),
 ('bpm','Badan Perwakilan Mahasiswa'),
 ('mpm','Majelis Permusyawaratan Mahasiswa')
on conflict (role) do nothing;

insert into public.scholarship_profiles
  (legacy_id, nama, penyelenggara, tentang, persyaratan, benefit, tautan_resmi, status_pendaftaran)
values
  ('beasiswa-kip-kuliah', 'KIP Kuliah', 'Kemendikbudristek',
   'Program bantuan biaya pendidikan dan biaya hidup bagi mahasiswa yang memenuhi ketentuan program.',
   '[]'::jsonb,
   'Bantuan biaya pendidikan dan biaya hidup sesuai ketentuan program.',
   'https://kip-kuliah.kemdikbud.go.id/', 'Dibuka'),
  ('beasiswa-vdmi', 'Van Deventer-Maas Indonesia (VDMI)', 'Yayasan Van Deventer-Maas Indonesia',
   'Program dukungan pendidikan bagi mahasiswa yang memenuhi persyaratan penyelenggara.',
   '[]'::jsonb,
   'Dukungan dana pendidikan dan pengembangan kapasitas sesuai ketentuan program.',
   'https://www.vandeventermaas.or.id/', 'Ditutup'),
  ('beasiswa-kebanksentralan', 'Beasiswa Kebanksentralan', 'Bank Indonesia',
   'Program beasiswa Bank Indonesia untuk mahasiswa perguruan tinggi mitra.',
   '[]'::jsonb,
   'Bantuan beasiswa dan program pengembangan komunitas sesuai ketentuan Bank Indonesia.',
   'https://www.bi.go.id/', 'Dibuka')
on conflict (legacy_id) do nothing;

insert into public.ormawa_profiles(role, nama, deskripsi, visi)
values
 ('bem', 'Badan Eksekutif Mahasiswa (BEM)',
  'Lembaga eksekutif mahasiswa yang menjalankan program dan kegiatan kemahasiswaan.',
  'Mewujudkan organisasi mahasiswa yang adaptif, transparan, dan berdampak nyata.'),
 ('bpm', 'Badan Perwakilan Mahasiswa (BPM)',
  'Lembaga perwakilan mahasiswa yang menampung aspirasi dan menjalankan fungsi pengawasan.',
  'Menjadi perwakilan mahasiswa yang responsif dan solutif.'),
 ('mpm', 'Majelis Permusyawaratan Mahasiswa (MPM)',
  'Lembaga permusyawaratan mahasiswa yang menjalankan fungsi legislasi dan pengawasan organisasi.',
  'Menjadi lembaga legislatif mahasiswa yang independen dan berintegritas.')
on conflict (role) do nothing;
