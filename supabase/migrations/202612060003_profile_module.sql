-- Seed permanent scholarship and Ormawa profiles. Safe to execute more than once.
insert into public.scholarship_profiles
  (legacy_id, nama, penyelenggara, tentang, persyaratan, benefit, tautan_resmi, status_pendaftaran)
values
  ('beasiswa-kip-kuliah', 'KIP Kuliah', 'Kemendikbudristek', 'Program bantuan biaya pendidikan dan biaya hidup bagi mahasiswa yang memenuhi ketentuan program.', '[]'::jsonb, 'Bantuan biaya pendidikan dan biaya hidup sesuai ketentuan program.', 'https://kip-kuliah.kemdikbud.go.id/', 'Dibuka'),
  ('beasiswa-vdmi', 'Van Deventer-Maas Indonesia (VDMI)', 'Yayasan Van Deventer-Maas Indonesia', 'Program dukungan pendidikan bagi mahasiswa yang memenuhi persyaratan penyelenggara.', '[]'::jsonb, 'Dukungan dana pendidikan dan pengembangan kapasitas sesuai ketentuan program.', 'https://www.vandeventermaas.or.id/', 'Ditutup'),
  ('beasiswa-kebanksentralan', 'Beasiswa Kebanksentralan', 'Bank Indonesia', 'Program beasiswa Bank Indonesia untuk mahasiswa perguruan tinggi mitra.', '[]'::jsonb, 'Bantuan beasiswa dan program pengembangan komunitas sesuai ketentuan Bank Indonesia.', 'https://www.bi.go.id/', 'Dibuka')
on conflict (legacy_id) do nothing;

insert into public.ormawa_profiles (role, nama, deskripsi, visi, misi, struktur, email, nomor_kontak, media_sosial)
values
  ('bem', 'Badan Eksekutif Mahasiswa (BEM)', 'Lembaga eksekutif mahasiswa yang menjalankan program dan kegiatan kemahasiswaan.', 'Mewujudkan organisasi mahasiswa yang adaptif, transparan, dan berdampak nyata.', '[]'::jsonb, '{"ketua":"","wakilKetua":"","sekretaris":"","bendahara":"","koordinator":[]}'::jsonb, '', '', '[]'::jsonb),
  ('bpm', 'Badan Perwakilan Mahasiswa (BPM)', 'Lembaga perwakilan mahasiswa yang menampung aspirasi dan menjalankan fungsi pengawasan.', 'Menjadi perwakilan mahasiswa yang responsif dan solutif.', '[]'::jsonb, '{"ketua":"","wakilKetua":"","sekretaris":"","bendahara":"","koordinator":[]}'::jsonb, '', '', '[]'::jsonb),
  ('mpm', 'Majelis Permusyawaratan Mahasiswa (MPM)', 'Lembaga permusyawaratan mahasiswa yang menjalankan fungsi legislasi dan pengawasan organisasi.', 'Menjadi lembaga legislatif mahasiswa yang independen dan berintegritas.', '[]'::jsonb, '{"ketua":"","wakilKetua":"","sekretaris":"","bendahara":"","koordinator":[]}'::jsonb, '', '', '[]'::jsonb)
on conflict (role) do nothing;

-- RLS policies remain the authority for row-level access.
grant usage on schema public to anon, authenticated;
grant select on public.scholarship_profiles, public.ormawa_profiles to anon, authenticated;
grant update on public.scholarship_profiles, public.ormawa_profiles to authenticated;
