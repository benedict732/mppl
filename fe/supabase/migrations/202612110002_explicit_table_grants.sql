-- Berikan hak akses tabel (GRANT) secara eksplisit pada role Supabase
-- tanpa melonggarkan kebijakan Row Level Security (RLS) yang sudah berlaku.

grant usage on schema public to anon, authenticated;

-- Tabel pengaturan aplikasi: publik/anon hanya boleh membaca (dibatasi RLS ke key = 'registration'),
-- sedangkan authenticated tunduk pada kebijakan tulis Super Admin.
grant select on public.app_settings to anon, authenticated;
grant insert, update, delete on public.app_settings to authenticated;

-- Tabel periode akademik: hanya authenticated yang boleh membaca/menulis sesuai RLS.
grant select, insert, update, delete on public.academic_periods to authenticated;

-- Tabel dokumen dan agenda kegiatan: hanya authenticated yang dapat mengakses sesuai RLS role.
grant select, insert, update on public.activity_documents to authenticated;
grant select, insert on public.document_versions to authenticated;
grant select, insert on public.document_reviews to authenticated;
grant select, update on public.activity_agendas to authenticated;

-- Tabel profil pengguna, keanggotaan, dan struktur organisasi/biro.
grant select, update on public.profiles to authenticated;
grant insert on public.ormawa_profiles to authenticated;
grant select, insert, update, delete on public.ormawa_members to authenticated;
grant select on public.organization_structures to anon, authenticated;
grant insert, update, delete on public.organization_structures to authenticated;
grant select, insert, update, delete on public.bureau_structures to authenticated;
