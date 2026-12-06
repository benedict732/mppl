-- SI-BEO / MPPL initial backend schema for Supabase (PostgreSQL)
-- Apply with: supabase db push  OR paste into Supabase SQL Editor.

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- Common helpers and user profiles
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  role text not null check (role in ('superadmin','biro','bem','bpm','mpm')),
  status text not null default 'pending' check (status in ('pending','aktif','nonaktif')),
  nama_lengkap text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.current_app_role()
returns text language sql stable security definer set search_path = public
as $$ select role from public.profiles where id = auth.uid() and status = 'aktif' limit 1 $$;

create or replace function public.current_account_status()
returns text language sql stable security definer set search_path = public
as $$ select status from public.profiles where id = auth.uid() limit 1 $$;

create or replace function public.is_superadmin()
returns boolean language sql stable security definer set search_path = public
as $$ select coalesce(public.current_app_role() = 'superadmin', false) $$;

create or replace function public.is_biro_or_superadmin()
returns boolean language sql stable security definer set search_path = public
as $$ select coalesce(public.current_app_role() in ('biro','superadmin'), false) $$;

create or replace function public.can_manage_ormawa(target_role text)
returns boolean language sql stable security definer set search_path = public
as $$ select coalesce(public.current_app_role() in ('biro','superadmin') or public.current_app_role() = target_role, false) $$;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

-- New public registrations can request only operational roles. Super Admin is
-- provisioned manually by a trusted administrator and can never self-register.
create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = public
as $$
declare requested_role text;
begin
  requested_role := lower(coalesce(new.raw_user_meta_data ->> 'role', ''));
  if requested_role not in ('biro','bem','bpm','mpm') then
    requested_role := 'bem';
  end if;
  if requested_role = 'biro' and coalesce((select (value ->> 'bukaBiro')::boolean from public.app_settings where key = 'registration'), true) = false then
    raise exception 'Pendaftaran akun Biro sedang ditutup.';
  end if;
  if requested_role <> 'biro' and coalesce((select (value ->> 'bukaOrmawa')::boolean from public.app_settings where key = 'registration'), true) = false then
    raise exception 'Pendaftaran akun Ormawa sedang ditutup.';
  end if;
  insert into public.profiles (id, email, role, status, nama_lengkap)
  values (new.id, new.email, requested_role, 'pending', nullif(new.raw_user_meta_data ->> 'nama_lengkap',''))
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile after insert on auth.users
for each row execute procedure public.handle_new_auth_user();

create trigger profiles_updated_at before update on public.profiles
for each row execute procedure public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Global application settings and academic periods
-- -----------------------------------------------------------------------------
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.app_settings(key, value)
values ('registration', '{"bukaOrmawa": true, "bukaBiro": true}'::jsonb)
on conflict (key) do nothing;

create table if not exists public.academic_periods (
  id uuid primary key default gen_random_uuid(),
  tahun text not null unique,
  aktif boolean not null default false,
  created_at timestamptz not null default now(),
  check (tahun ~ '^20[0-9]{2}/20[0-9]{2}$')
);
insert into public.academic_periods(tahun, aktif) values
 ('2026/2027', true), ('2025/2026', false), ('2024/2025', false)
on conflict (tahun) do nothing;
create unique index if not exists academic_periods_one_active on public.academic_periods(aktif) where aktif = true;

-- -----------------------------------------------------------------------------
-- Permanent scholarship and organization profiles
-- -----------------------------------------------------------------------------
create table if not exists public.scholarship_profiles (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  nama text not null,
  penyelenggara text not null,
  tentang text not null default '',
  persyaratan jsonb not null default '[]'::jsonb,
  benefit text not null default '',
  tautan_resmi text not null,
  status_pendaftaran text not null default 'Belum Dibuka'
    check (status_pendaftaran in ('Belum Dibuka','Dibuka','Ditutup')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ormawa_profiles (
  id uuid primary key default gen_random_uuid(),
  role text not null unique check (role in ('bem','bpm','mpm')),
  nama text not null,
  logo_path text,
  deskripsi text not null default '',
  visi text not null default '',
  misi jsonb not null default '[]'::jsonb,
  struktur jsonb not null default '{"ketua":"","wakilKetua":"","sekretaris":"","bendahara":"","koordinator":[]}'::jsonb,
  email text not null default '',
  nomor_kontak text not null default '',
  media_sosial jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Announcements and uploaded media metadata
-- -----------------------------------------------------------------------------
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  judul text not null,
  kategori text not null check (kategori in ('Beasiswa','Kegiatan Ormawa')),
  isi text not null,
  tahun_akademik text not null,
  penerbit_role text not null check (penerbit_role in ('biro','bem','bpm','mpm')),
  penerbit_nama text not null,
  pemilik_ormawa text check (pemilik_ormawa in ('bem','bpm','mpm')),
  tanggal_publikasi timestamptz not null default now(),
  status text not null default 'DIPUBLIKASIKAN' check (status = 'DIPUBLIKASIKAN'),
  gambar_path text,
  tanggal_kegiatan date,
  waktu_mulai time,
  waktu_selesai time,
  lokasi text,
  kontak text,
  nama_beasiswa text,
  nama_ormawa text,
  tanggal_mulai_pendaftaran date,
  tanggal_selesai_pendaftaran date,
  persyaratan jsonb not null default '[]'::jsonb,
  tautan_informasi text,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((penerbit_role = 'biro' and pemilik_ormawa is null) or (penerbit_role <> 'biro' and pemilik_ormawa = penerbit_role))
);
create index if not exists announcements_public_order on public.announcements(status, tanggal_publikasi desc);
create index if not exists announcements_owner on public.announcements(pemilik_ormawa, created_at desc);

create table if not exists public.announcement_attachments (
  id uuid primary key default gen_random_uuid(),
  announcement_id uuid not null references public.announcements(id) on delete cascade,
  nama_file text not null,
  storage_path text not null,
  mime_type text,
  ukuran_byte bigint,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Ormawa membership and period-specific organizational structures
-- -----------------------------------------------------------------------------
create table if not exists public.ormawa_members (
  id uuid primary key default gen_random_uuid(),
  nim text not null,
  nama text not null,
  semester integer not null default 1 check (semester between 1 and 20),
  status text not null default 'AKTIF' check (status in ('AKTIF','TIDAK AKTIF')),
  fakultas text not null default '',
  prodi text not null default '',
  jabatan text not null default 'Anggota',
  ormawa text not null check (ormawa in ('BEM','BPM','MPM')),
  periode text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(nim, ormawa, periode)
);
create index if not exists ormawa_members_period on public.ormawa_members(ormawa, periode);

create table if not exists public.organization_structures (
  id uuid primary key default gen_random_uuid(),
  ormawa text not null check (ormawa in ('BEM','BPM','MPM')),
  periode text not null,
  items jsonb not null default '[]'::jsonb,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(ormawa, periode)
);

create table if not exists public.bureau_structures (
  id uuid primary key default gen_random_uuid(),
  periode text not null unique,
  items jsonb not null default '[]'::jsonb,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Scholarship applicants, recipients, and immutable history snapshots
-- -----------------------------------------------------------------------------
create table if not exists public.scholarship_applicants (
  id uuid primary key default gen_random_uuid(),
  nim text not null,
  nama text not null,
  semester integer not null default 1 check (semester between 1 and 20),
  fakultas text not null default '',
  prodi text not null default '',
  beasiswa text not null,
  status text not null default 'Calon Penerima'
    check (status in ('Calon Penerima','Penerima','Tidak Lulus')),
  periode text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(nim, beasiswa, periode)
);

create table if not exists public.scholarship_recipients (
  id uuid primary key default gen_random_uuid(),
  nim text not null,
  nama text not null,
  semester integer not null default 1 check (semester between 1 and 20),
  fakultas text not null default '',
  prodi text not null default '',
  beasiswa text not null,
  status text not null default 'Penerima' check (status in ('Penerima','Selesai','Diberhentikan')),
  periode text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(nim, beasiswa, periode)
);

create table if not exists public.scholarship_history (
  id uuid primary key default gen_random_uuid(),
  source_id uuid,
  nim text not null,
  nama text not null,
  semester integer,
  fakultas text,
  prodi text,
  beasiswa text not null,
  status text not null,
  periode text not null,
  sumber text not null check (sumber in ('Penerima','Calon Penerima')),
  archived_at timestamptz not null default now(),
  archived_by uuid references public.profiles(id) on delete set null
);
create index if not exists scholarship_history_nim on public.scholarship_history(nim, archived_at desc);

-- -----------------------------------------------------------------------------
-- Activity documents, versions, reviews, and agendas
-- -----------------------------------------------------------------------------
create table if not exists public.activity_documents (
  id uuid primary key default gen_random_uuid(),
  legacy_id bigint,
  pengirim text not null check (pengirim in ('BEM','BPM','MPM')),
  kegiatan text not null,
  lokasi text not null default '',
  tanggal_pelaksanaan date,
  waktu_mulai time,
  waktu_selesai time,
  jenis text not null check (jenis in ('Proposal','Laporan')),
  tahun_akademik text not null,
  tanggal_pengajuan timestamptz not null default now(),
  jalur_pengajuan text not null check (jalur_pengajuan in ('MELALUI_MPM','LANGSUNG_BIRO')),
  status_mpm text not null default 'Tidak Diperlukan'
    check (status_mpm in ('Belum Diperiksa','Menunggu','Diteruskan','Revisi','Tidak Diperlukan')),
  status_biro text not null default 'Menunggu'
    check (status_biro in ('Belum Dikirim','Menunggu','Disetujui','Revisi','Ditolak')),
  catatan_mpm text,
  catatan_biro text,
  keterangan_revisi text,
  file_path text,
  versi_aktif integer not null default 1 check (versi_aktif > 0),
  agenda_id uuid,
  terkunci boolean not null default false,
  tanggal_disetujui_biro timestamptz,
  catatan_tambahan text,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (jenis <> 'Proposal' or (tanggal_pelaksanaan is not null and waktu_mulai is not null and waktu_selesai is not null and waktu_selesai > waktu_mulai)),
  check (jenis <> 'Laporan' or status_biro <> 'Ditolak')
);
create index if not exists activity_documents_queue on public.activity_documents(status_biro, tanggal_pengajuan desc);
create index if not exists activity_documents_owner on public.activity_documents(pengirim, tahun_akademik, tanggal_pengajuan desc);

create table if not exists public.document_versions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.activity_documents(id) on delete cascade,
  versi integer not null,
  tanggal_kirim timestamptz not null default now(),
  nama_file text not null,
  file_path text,
  status_mpm text not null,
  status_biro text not null,
  catatan_mpm text,
  catatan_biro text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(document_id, versi)
);

create table if not exists public.document_reviews (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.activity_documents(id) on delete cascade,
  pemeriksa text not null check (pemeriksa in ('MPM','Biro')),
  tindakan text not null check (tindakan in ('Diteruskan','Revisi','Disetujui','Ditolak')),
  tanggal timestamptz not null default now(),
  catatan text,
  versi_dokumen integer not null,
  reviewer_id uuid not null references public.profiles(id) on delete restrict
);

create table if not exists public.activity_agendas (
  id uuid primary key default gen_random_uuid(),
  proposal_document_id uuid not null unique references public.activity_documents(id) on delete restrict,
  report_document_id uuid unique references public.activity_documents(id) on delete set null,
  pengirim text not null check (pengirim in ('BEM','BPM','MPM')),
  kegiatan text not null,
  lokasi text not null default '',
  tanggal_pelaksanaan date not null,
  waktu_mulai time,
  waktu_selesai time,
  tahun_akademik text not null,
  status_kegiatan text not null default 'Belum Selesai' check (status_kegiatan in ('Belum Selesai','Selesai')),
  terkunci boolean not null default false,
  tanggal_dibuat timestamptz not null default now(),
  tanggal_diperbarui timestamptz not null default now()
);
alter table public.activity_documents drop constraint if exists activity_documents_agenda_id_fkey;
alter table public.activity_documents add constraint activity_documents_agenda_id_fkey foreign key (agenda_id) references public.activity_agendas(id) on delete set null;

-- Approved proposals automatically produce one agenda, safely and idempotently.
create or replace function public.create_agenda_after_proposal_approval()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.jenis = 'Proposal' and new.status_biro = 'Disetujui'
     and (tg_op = 'INSERT' or old.status_biro is distinct from new.status_biro) then
    insert into public.activity_agendas (
      proposal_document_id, pengirim, kegiatan, lokasi, tanggal_pelaksanaan,
      waktu_mulai, waktu_selesai, tahun_akademik
    ) values (
      new.id, new.pengirim, new.kegiatan, new.lokasi, new.tanggal_pelaksanaan,
      new.waktu_mulai, new.waktu_selesai, new.tahun_akademik
    ) on conflict (proposal_document_id) do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists activity_document_create_agenda on public.activity_documents;
create trigger activity_document_create_agenda after insert or update of status_biro on public.activity_documents
for each row execute procedure public.create_agenda_after_proposal_approval();

-- Lock an agenda and its report once the report is approved by Biro.
create or replace function public.lock_agenda_after_report_approval()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.jenis = 'Laporan' and new.status_biro = 'Disetujui'
     and new.agenda_id is not null then
    new.terkunci := true;
    update public.activity_agendas set terkunci = true, tanggal_diperbarui = now()
      where id = new.agenda_id;
  end if;
  return new;
end;
$$;
drop trigger if exists activity_document_lock_report on public.activity_documents;
create trigger activity_document_lock_report before update of status_biro on public.activity_documents
for each row execute procedure public.lock_agenda_after_report_approval();

-- Atomic report submission: one report per completed agenda and same owning org.
create or replace function public.submit_activity_report(
  p_agenda_id uuid,
  p_kegiatan text,
  p_lokasi text,
  p_tahun_akademik text,
  p_file_path text,
  p_catatan_tambahan text default null
) returns uuid language plpgsql security definer set search_path = public
as $$
declare agenda_row public.activity_agendas; role_row text; new_document_id uuid;
begin
  role_row := upper(public.current_app_role());
  if role_row not in ('BEM','BPM','MPM') then raise exception 'Role tidak berwenang mengirim laporan.'; end if;
  select * into agenda_row from public.activity_agendas where id = p_agenda_id for update;
  if not found then raise exception 'Agenda tidak ditemukan.'; end if;
  if agenda_row.pengirim <> role_row then raise exception 'Agenda bukan milik organisasi Anda.'; end if;
  if agenda_row.status_kegiatan <> 'Selesai' then raise exception 'Laporan hanya dapat dikirim untuk kegiatan yang selesai.'; end if;
  if p_tahun_akademik is distinct from agenda_row.tahun_akademik then raise exception 'Tahun akademik laporan harus sama dengan agenda.'; end if;
  if agenda_row.terkunci or agenda_row.report_document_id is not null then raise exception 'Agenda sudah memiliki laporan atau terkunci.'; end if;
  insert into public.activity_documents (
    pengirim, kegiatan, lokasi, jenis, tahun_akademik, jalur_pengajuan,
    status_mpm, status_biro, file_path, agenda_id, catatan_tambahan, created_by
  ) values (
    role_row, agenda_row.kegiatan, agenda_row.lokasi, 'Laporan', agenda_row.tahun_akademik,
    'LANGSUNG_BIRO', 'Tidak Diperlukan', 'Menunggu', p_file_path,
    p_agenda_id, p_catatan_tambahan, auth.uid()
  ) returning id into new_document_id;
  update public.activity_agendas set report_document_id = new_document_id, tanggal_diperbarui = now()
    where id = p_agenda_id;
  return new_document_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.app_settings enable row level security;
alter table public.academic_periods enable row level security;
alter table public.scholarship_profiles enable row level security;
alter table public.ormawa_profiles enable row level security;
alter table public.announcements enable row level security;
alter table public.announcement_attachments enable row level security;
alter table public.ormawa_members enable row level security;
alter table public.organization_structures enable row level security;
alter table public.bureau_structures enable row level security;
alter table public.scholarship_applicants enable row level security;
alter table public.scholarship_recipients enable row level security;
alter table public.scholarship_history enable row level security;
alter table public.activity_documents enable row level security;
alter table public.document_versions enable row level security;
alter table public.document_reviews enable row level security;
alter table public.activity_agendas enable row level security;

-- Profiles: users can read their own record; Biro can review operational accounts;
-- Super Admin controls account status and roles.
create policy profiles_read_self_or_admin on public.profiles for select to authenticated
using (id = auth.uid() or public.is_biro_or_superadmin());
create policy profiles_update_admin on public.profiles for update to authenticated
using (public.is_superadmin()) with check (public.is_superadmin());

create policy app_settings_read_authenticated on public.app_settings for select to anon, authenticated using (key = 'registration');
create policy app_settings_superadmin_write on public.app_settings for all to authenticated
using (public.is_superadmin()) with check (public.is_superadmin());

create policy academic_periods_read_authenticated on public.academic_periods for select to authenticated using (true);
create policy academic_periods_admin_write on public.academic_periods for all to authenticated
using (public.is_biro_or_superadmin()) with check (public.is_biro_or_superadmin());

create policy scholarship_profiles_public_read on public.scholarship_profiles for select to anon, authenticated using (true);
create policy scholarship_profiles_biro_write on public.scholarship_profiles for all to authenticated
using (public.is_biro_or_superadmin()) with check (public.is_biro_or_superadmin());

create policy ormawa_profiles_public_read on public.ormawa_profiles for select to anon, authenticated using (true);
create policy ormawa_profiles_owner_write on public.ormawa_profiles for update to authenticated
using (public.can_manage_ormawa(role)) with check (public.can_manage_ormawa(role));
create policy ormawa_profiles_biro_insert on public.ormawa_profiles for insert to authenticated
with check (public.is_biro_or_superadmin());

create policy announcements_public_read on public.announcements for select to anon, authenticated
using (status = 'DIPUBLIKASIKAN');
create policy announcements_manager_read on public.announcements for select to authenticated
using (public.is_biro_or_superadmin() or pemilik_ormawa = public.current_app_role());
create policy announcements_insert_owner on public.announcements for insert to authenticated
with check (
  (public.is_biro_or_superadmin() and penerbit_role = 'biro' and pemilik_ormawa is null)
  or (penerbit_role = public.current_app_role() and pemilik_ormawa = public.current_app_role())
);
create policy announcements_update_owner on public.announcements for update to authenticated
using (public.is_biro_or_superadmin() or pemilik_ormawa = public.current_app_role())
with check (public.is_biro_or_superadmin() or pemilik_ormawa = public.current_app_role());
create policy announcements_delete_owner on public.announcements for delete to authenticated
using (public.is_biro_or_superadmin() or pemilik_ormawa = public.current_app_role());

create policy announcement_attachments_read on public.announcement_attachments for select to anon, authenticated
using (exists (select 1 from public.announcements a where a.id = announcement_id and a.status = 'DIPUBLIKASIKAN'));
create policy announcement_attachments_manager on public.announcement_attachments for all to authenticated
using (exists (select 1 from public.announcements a where a.id = announcement_id and (public.is_biro_or_superadmin() or a.pemilik_ormawa = public.current_app_role())))
with check (exists (select 1 from public.announcements a where a.id = announcement_id and (public.is_biro_or_superadmin() or a.pemilik_ormawa = public.current_app_role())));

create policy members_read_admin_or_owner on public.ormawa_members for select to authenticated
using (public.is_biro_or_superadmin() or ormawa = upper(public.current_app_role()));
create policy members_insert_owner on public.ormawa_members for insert to authenticated
with check (public.is_biro_or_superadmin() or ormawa = upper(public.current_app_role()));
create policy members_update_owner on public.ormawa_members for update to authenticated
using (public.is_biro_or_superadmin() or ormawa = upper(public.current_app_role()))
with check (public.is_biro_or_superadmin() or ormawa = upper(public.current_app_role()));
create policy members_delete_owner on public.ormawa_members for delete to authenticated
using (public.is_biro_or_superadmin() or ormawa = upper(public.current_app_role()));

create policy org_structures_public_read on public.organization_structures for select to anon, authenticated using (true);
create policy org_structures_owner_write on public.organization_structures for all to authenticated
using (public.is_biro_or_superadmin() or ormawa = upper(public.current_app_role()))
with check (public.is_biro_or_superadmin() or ormawa = upper(public.current_app_role()));
create policy bureau_structures_read on public.bureau_structures for select to authenticated using (true);
create policy bureau_structures_write on public.bureau_structures for all to authenticated
using (public.is_biro_or_superadmin()) with check (public.is_biro_or_superadmin());

create policy scholarship_applicants_biro_only on public.scholarship_applicants for all to authenticated
using (public.is_biro_or_superadmin()) with check (public.is_biro_or_superadmin());
create policy scholarship_recipients_biro_only on public.scholarship_recipients for all to authenticated
using (public.is_biro_or_superadmin()) with check (public.is_biro_or_superadmin());
create policy scholarship_history_biro_only on public.scholarship_history for all to authenticated
using (public.is_biro_or_superadmin()) with check (public.is_biro_or_superadmin());

create policy documents_read_roles on public.activity_documents for select to authenticated
using (
  public.is_biro_or_superadmin()
  or pengirim = upper(public.current_app_role())
  or (public.current_app_role() = 'mpm' and pengirim in ('BEM','BPM') and jalur_pengajuan = 'MELALUI_MPM')
);
create policy documents_insert_owner on public.activity_documents for insert to authenticated
with check (
  pengirim = upper(public.current_app_role())
  and created_by = auth.uid()
  and (jenis <> 'Laporan' or public.current_app_role() in ('bem','bpm','mpm'))
);
create policy documents_update_owner_or_reviewer on public.activity_documents for update to authenticated
using (
  public.is_biro_or_superadmin()
  or pengirim = upper(public.current_app_role())
  or (public.current_app_role() = 'mpm' and pengirim in ('BEM','BPM') and jalur_pengajuan = 'MELALUI_MPM')
)
with check (
  public.is_biro_or_superadmin()
  or pengirim = upper(public.current_app_role())
  or (public.current_app_role() = 'mpm' and pengirim in ('BEM','BPM') and jalur_pengajuan = 'MELALUI_MPM')
);
create policy document_versions_read_roles on public.document_versions for select to authenticated
using (exists (select 1 from public.activity_documents d where d.id = document_id and (
  public.is_biro_or_superadmin() or d.pengirim = upper(public.current_app_role())
  or (public.current_app_role() = 'mpm' and d.pengirim in ('BEM','BPM') and d.jalur_pengajuan = 'MELALUI_MPM')
)));
create policy document_versions_insert_owner on public.document_versions for insert to authenticated
with check (exists (select 1 from public.activity_documents d where d.id = document_id and (d.pengirim = upper(public.current_app_role()) or public.is_biro_or_superadmin())));
create policy document_reviews_read_roles on public.document_reviews for select to authenticated
using (exists (select 1 from public.activity_documents d where d.id = document_id and (
  public.is_biro_or_superadmin() or d.pengirim = upper(public.current_app_role())
  or (public.current_app_role() = 'mpm' and d.pengirim in ('BEM','BPM') and d.jalur_pengajuan = 'MELALUI_MPM')
)));
create policy document_reviews_insert_reviewer on public.document_reviews for insert to authenticated
with check ((pemeriksa = 'Biro' and public.is_biro_or_superadmin()) or (pemeriksa = 'MPM' and public.current_app_role() = 'mpm'));

create policy agendas_read_roles on public.activity_agendas for select to authenticated
using (public.is_biro_or_superadmin() or pengirim = upper(public.current_app_role()));
create policy agendas_update_owner_or_biro on public.activity_agendas for update to authenticated
using (public.is_biro_or_superadmin() or pengirim = upper(public.current_app_role()))
with check (public.is_biro_or_superadmin() or pengirim = upper(public.current_app_role()));

-- Public pages are intentionally read-only for anonymous users; private records
-- remain inaccessible unless the caller has an authenticated role.

-- -----------------------------------------------------------------------------
-- Storage buckets and policies
-- -----------------------------------------------------------------------------
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values
 ('announcement-media','announcement-media',true,10485760,array['image/jpeg','image/png','image/webp','application/pdf']),
 ('organization-media','organization-media',true,5242880,array['image/jpeg','image/png','image/webp','image/svg+xml']),
 ('activity-documents','activity-documents',false,26214400,array['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do nothing;

create policy announcement_media_public_read on storage.objects for select to anon, authenticated
using (bucket_id in ('announcement-media','organization-media'));
create policy announcement_media_authenticated_upload on storage.objects for insert to authenticated
with check (bucket_id in ('announcement-media','organization-media') and (public.is_biro_or_superadmin() or (storage.foldername(name))[1] = public.current_app_role()));
create policy announcement_media_owner_update on storage.objects for update to authenticated
using (bucket_id in ('announcement-media','organization-media') and (public.is_biro_or_superadmin() or (storage.foldername(name))[1] = public.current_app_role()))
with check (bucket_id in ('announcement-media','organization-media') and (public.is_biro_or_superadmin() or (storage.foldername(name))[1] = public.current_app_role()));
create policy announcement_media_owner_delete on storage.objects for delete to authenticated
using (bucket_id in ('announcement-media','organization-media') and (public.is_biro_or_superadmin() or (storage.foldername(name))[1] = public.current_app_role()));

create policy activity_documents_private_read on storage.objects for select to authenticated
using (bucket_id = 'activity-documents' and (
  public.is_biro_or_superadmin() or (storage.foldername(name))[1] = public.current_app_role()
  or (public.current_app_role() = 'mpm' and (storage.foldername(name))[1] in ('bem','bpm'))
));
create policy activity_documents_private_upload on storage.objects for insert to authenticated
with check (bucket_id = 'activity-documents' and (storage.foldername(name))[1] = public.current_app_role());
create policy activity_documents_private_update on storage.objects for update to authenticated
using (bucket_id = 'activity-documents' and (public.is_biro_or_superadmin() or (storage.foldername(name))[1] = public.current_app_role()))
with check (bucket_id = 'activity-documents' and (public.is_biro_or_superadmin() or (storage.foldername(name))[1] = public.current_app_role()));
create policy activity_documents_private_delete on storage.objects for delete to authenticated
using (bucket_id = 'activity-documents' and (public.is_biro_or_superadmin() or (storage.foldername(name))[1] = public.current_app_role()));

-- Updated-at triggers
create trigger scholarship_profiles_updated_at before update on public.scholarship_profiles for each row execute procedure public.set_updated_at();
create trigger ormawa_profiles_updated_at before update on public.ormawa_profiles for each row execute procedure public.set_updated_at();
create trigger announcements_updated_at before update on public.announcements for each row execute procedure public.set_updated_at();
create trigger ormawa_members_updated_at before update on public.ormawa_members for each row execute procedure public.set_updated_at();
create trigger organization_structures_updated_at before update on public.organization_structures for each row execute procedure public.set_updated_at();
create trigger bureau_structures_updated_at before update on public.bureau_structures for each row execute procedure public.set_updated_at();
create trigger scholarship_applicants_updated_at before update on public.scholarship_applicants for each row execute procedure public.set_updated_at();
create trigger scholarship_recipients_updated_at before update on public.scholarship_recipients for each row execute procedure public.set_updated_at();
create trigger activity_documents_updated_at before update on public.activity_documents for each row execute procedure public.set_updated_at();

-- Function permissions
revoke all on function public.submit_activity_report(uuid,text,text,text,text,text) from public;
grant execute on function public.submit_activity_report(uuid,text,text,text,text,text) to authenticated;

-- -----------------------------------------------------------------------------
-- Transactional workflow RPCs and guard rails
-- -----------------------------------------------------------------------------
create or replace function public.review_activity_document(
  p_document_id uuid,
  p_tindakan text,
  p_catatan text default null
) returns void language plpgsql security definer set search_path = public
as $$
declare doc public.activity_documents; actor_role text; reviewer text;
begin
  actor_role := public.current_app_role();
  select * into doc from public.activity_documents where id = p_document_id for update;
  if not found then raise exception 'Dokumen tidak ditemukan.'; end if;

  if actor_role in ('biro','superadmin') then
    reviewer := 'Biro';
    if doc.status_biro <> 'Menunggu' then raise exception 'Dokumen tidak sedang menunggu pemeriksaan Biro.'; end if;
    if doc.jenis = 'Proposal' and p_tindakan not in ('Disetujui','Revisi','Ditolak') then
      raise exception 'Keputusan proposal tidak valid.';
    end if;
    if doc.jenis = 'Laporan' and p_tindakan not in ('Disetujui','Revisi') then
      raise exception 'Laporan hanya dapat Disetujui atau diminta Revisi.';
    end if;
    update public.activity_documents set status_biro = p_tindakan,
      catatan_biro = p_catatan,
      tanggal_disetujui_biro = case when p_tindakan = 'Disetujui' then now() else tanggal_disetujui_biro end
      where id = p_document_id;
  elsif actor_role = 'mpm' then
    reviewer := 'MPM';
    if doc.jenis <> 'Proposal' or doc.pengirim not in ('BEM','BPM') or doc.jalur_pengajuan <> 'MELALUI_MPM' then
      raise exception 'MPM hanya memeriksa proposal BEM/BPM yang melalui MPM.';
    end if;
    if doc.status_mpm not in ('Menunggu','Belum Diperiksa') then raise exception 'Proposal tidak berada dalam antrean MPM.'; end if;
    if p_tindakan not in ('Diteruskan','Revisi') then raise exception 'Keputusan MPM tidak valid.'; end if;
    update public.activity_documents set status_mpm = p_tindakan,
      status_biro = case when p_tindakan = 'Diteruskan' then 'Menunggu' else 'Belum Dikirim' end,
      catatan_mpm = p_catatan
      where id = p_document_id;
  else
    raise exception 'Anda tidak memiliki hak pemeriksaan dokumen.';
  end if;

  insert into public.document_reviews(document_id,pemeriksa,tindakan,catatan,versi_dokumen,reviewer_id)
  values (p_document_id,reviewer,p_tindakan,p_catatan,doc.versi_aktif,auth.uid());
end;
$$;

create or replace function public.update_activity_agenda_status(
  p_agenda_id uuid,
  p_status text
) returns void language plpgsql security definer set search_path = public
as $$
declare agenda_row public.activity_agendas; actor_role text;
begin
  actor_role := public.current_app_role();
  if p_status <> 'Selesai' then raise exception 'Status agenda hanya dapat diubah menjadi Selesai.'; end if;
  select * into agenda_row from public.activity_agendas where id = p_agenda_id for update;
  if not found then raise exception 'Agenda tidak ditemukan.'; end if;
  if actor_role not in ('biro','superadmin') and upper(actor_role) <> agenda_row.pengirim then
    raise exception 'Agenda bukan milik organisasi Anda.';
  end if;
  if agenda_row.terkunci then raise exception 'Agenda telah dikunci.'; end if;
  update public.activity_agendas set status_kegiatan = 'Selesai', tanggal_diperbarui = now() where id = p_agenda_id;
end;
$$;

create or replace function public.set_active_academic_period(p_period_id uuid)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_biro_or_superadmin() then raise exception 'Hanya Biro atau Super Admin yang dapat mengubah periode aktif.'; end if;
  update public.academic_periods set aktif = false where aktif = true;
  update public.academic_periods set aktif = true where id = p_period_id;
  if not found then raise exception 'Periode akademik tidak ditemukan.'; end if;
end;
$$;

-- Reject attempts to bypass workflow restrictions through direct table updates.
create or replace function public.guard_activity_document_update()
returns trigger language plpgsql security definer set search_path = public
as $$
declare actor_role text;
begin
  actor_role := public.current_app_role();
  if old.terkunci then raise exception 'Dokumen telah dikunci dan tidak dapat diubah.'; end if;
  if new.id is distinct from old.id or new.pengirim is distinct from old.pengirim
     or new.jenis is distinct from old.jenis or new.created_by is distinct from old.created_by then
    raise exception 'Identitas dan pemilik dokumen tidak dapat diubah.';
  end if;

  if actor_role in ('biro','superadmin') then
    if old.status_biro in ('Disetujui','Ditolak') then raise exception 'Keputusan Biro bersifat final.'; end if;
    if new.status_biro is distinct from old.status_biro then
      if old.status_biro <> 'Menunggu' then
        raise exception 'Keputusan Biro hanya dapat diberikan untuk dokumen berstatus Menunggu.';
      end if;
      if new.jenis = 'Proposal' and new.status_biro not in ('Disetujui','Revisi','Ditolak') then
        raise exception 'Keputusan proposal tidak valid.';
      end if;
      if new.jenis = 'Laporan' and new.status_biro not in ('Disetujui','Revisi') then
        raise exception 'Laporan hanya dapat Disetujui atau diminta Revisi.';
      end if;
    end if;
  elsif actor_role = 'mpm' then
    if old.jenis <> 'Proposal' or old.pengirim not in ('BEM','BPM') or old.jalur_pengajuan <> 'MELALUI_MPM' then
      raise exception 'MPM tidak berwenang mengubah dokumen ini.';
    end if;
    if new.status_mpm is distinct from old.status_mpm then
      if old.status_mpm not in ('Menunggu','Belum Diperiksa') or new.status_mpm not in ('Diteruskan','Revisi') then
        raise exception 'Status pemeriksaan MPM tidak valid.';
      end if;
      if new.status_mpm = 'Diteruskan' and new.status_biro <> 'Menunggu' then
        raise exception 'Dokumen yang diteruskan MPM harus masuk antrean Biro.';
      end if;
      if new.status_mpm = 'Revisi' and new.status_biro <> 'Belum Dikirim' then
        raise exception 'Dokumen yang diminta revisi MPM tidak boleh masuk antrean Biro.';
      end if;
    end if;
    if new.status_biro is distinct from old.status_biro and new.status_mpm = old.status_mpm then
      raise exception 'MPM tidak dapat mengubah keputusan Biro.';
    end if;
  else
    if old.pengirim <> upper(actor_role) then raise exception 'Dokumen bukan milik organisasi Anda.'; end if;
    if old.status_biro in ('Disetujui','Ditolak') then raise exception 'Dokumen dengan keputusan final tidak dapat diubah.'; end if;
    if new.status_biro is distinct from old.status_biro then
      if not (old.status_biro = 'Revisi' and new.status_biro = 'Menunggu' and new.versi_aktif = old.versi_aktif + 1) then
        raise exception 'Status dokumen hanya dapat berubah melalui pengiriman ulang versi revisi.';
      end if;
    end if;
    if new.status_mpm is distinct from old.status_mpm and not (
      old.status_mpm = 'Revisi' and new.status_mpm = 'Menunggu'
      and old.status_biro = 'Belum Dikirim' and new.versi_aktif = old.versi_aktif + 1
    ) then
      raise exception 'Ormawa tidak dapat mengubah status pemeriksaan MPM.';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists activity_documents_guard_update on public.activity_documents;
create trigger activity_documents_guard_update before update on public.activity_documents
for each row execute procedure public.guard_activity_document_update();

create or replace function public.snapshot_activity_document_version()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.document_versions(document_id,versi,tanggal_kirim,nama_file,file_path,status_mpm,status_biro,catatan_mpm,catatan_biro,created_by)
    values (new.id,new.versi_aktif,new.tanggal_pengajuan,coalesce(new.file_path,'Dokumen'),new.file_path,new.status_mpm,new.status_biro,new.catatan_mpm,new.catatan_biro,new.created_by)
    on conflict (document_id,versi) do nothing;
  elsif new.versi_aktif is distinct from old.versi_aktif then
    insert into public.document_versions(document_id,versi,tanggal_kirim,nama_file,file_path,status_mpm,status_biro,catatan_mpm,catatan_biro,created_by)
    values (new.id,new.versi_aktif,new.tanggal_pengajuan,coalesce(new.file_path,'Dokumen'),new.file_path,new.status_mpm,new.status_biro,new.catatan_mpm,new.catatan_biro,new.created_by)
    on conflict (document_id,versi) do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists activity_documents_version_snapshot on public.activity_documents;
create trigger activity_documents_version_snapshot after insert or update of versi_aktif on public.activity_documents
for each row execute procedure public.snapshot_activity_document_version();

revoke all on function public.review_activity_document(uuid,text,text) from public;
revoke all on function public.update_activity_agenda_status(uuid,text) from public;
revoke all on function public.set_active_academic_period(uuid) from public;
grant execute on function public.review_activity_document(uuid,text,text) to authenticated;
grant execute on function public.update_activity_agenda_status(uuid,text) to authenticated;
grant execute on function public.set_active_academic_period(uuid) to authenticated;

-- Attach a submitted report to its agenda even if a client bypasses the RPC.
create or replace function public.attach_report_to_agenda()
returns trigger language plpgsql security definer set search_path = public
as $$
declare affected integer;
begin
  if new.jenis = 'Laporan' then
    if new.agenda_id is null then raise exception 'Laporan wajib terhubung dengan agenda.'; end if;
    update public.activity_agendas
      set report_document_id = new.id, tanggal_diperbarui = now()
      where id = new.agenda_id
        and pengirim = new.pengirim
        and status_kegiatan = 'Selesai'
        and terkunci = false
        and report_document_id is null;
    get diagnostics affected = row_count;
    if affected = 0 then raise exception 'Agenda tidak tersedia, belum selesai, atau sudah memiliki laporan.'; end if;
  end if;
  return new;
end;
$$;
drop trigger if exists activity_documents_attach_report on public.activity_documents;
create trigger activity_documents_attach_report after insert on public.activity_documents
for each row execute procedure public.attach_report_to_agenda();

-- Keep organization ownership and document identity immutable after submission.
create or replace function public.guard_activity_agenda_update()
returns trigger language plpgsql security definer set search_path = public
as $$
declare actor_role text;
begin
  actor_role := public.current_app_role();
  if old.terkunci then raise exception 'Agenda telah dikunci.'; end if;
  if actor_role not in ('biro','superadmin') and upper(actor_role) <> old.pengirim then
    raise exception 'Agenda bukan milik organisasi Anda.';
  end if;
  if new.proposal_document_id is distinct from old.proposal_document_id
     or new.pengirim is distinct from old.pengirim then
    raise exception 'Relasi proposal dan pemilik agenda tidak dapat diubah.';
  end if;
  if new.report_document_id is distinct from old.report_document_id then
    if old.report_document_id is not null or new.report_document_id is null or not exists (
      select 1 from public.activity_documents d
      where d.id = new.report_document_id and d.agenda_id = old.id
        and d.jenis = 'Laporan' and d.pengirim = old.pengirim
    ) then
      raise exception 'Relasi laporan agenda tidak valid.';
    end if;
  end if;
  if old.status_kegiatan = 'Selesai' and new.status_kegiatan <> 'Selesai' then
    raise exception 'Kegiatan yang sudah selesai tidak dapat dikembalikan ke status sebelumnya.';
  end if;
  return new;
end;
$$;
drop trigger if exists activity_agendas_guard_update on public.activity_agendas;
create trigger activity_agendas_guard_update before update on public.activity_agendas
for each row execute procedure public.guard_activity_agenda_update();

-- Keep the recipient register synchronized when an applicant is accepted or
-- moved out of the accepted state, matching the existing frontend workflow.
create or replace function public.sync_applicant_to_recipient()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.status = 'Penerima' then
    insert into public.scholarship_recipients(nim,nama,semester,fakultas,prodi,beasiswa,status,periode)
    values (new.nim,new.nama,new.semester,new.fakultas,new.prodi,new.beasiswa,'Penerima',new.periode)
    on conflict (nim,beasiswa,periode) do update set
      nama = excluded.nama,
      semester = excluded.semester,
      fakultas = excluded.fakultas,
      prodi = excluded.prodi,
      status = 'Penerima',
      updated_at = now();
  else
    delete from public.scholarship_recipients
      where nim = new.nim and beasiswa = new.beasiswa and periode = new.periode;
  end if;
  return new;
end;
$$;
drop trigger if exists scholarship_applicant_sync_recipient on public.scholarship_applicants;
create trigger scholarship_applicant_sync_recipient after insert or update of status, nama, semester, fakultas, prodi
on public.scholarship_applicants for each row execute procedure public.sync_applicant_to_recipient();
