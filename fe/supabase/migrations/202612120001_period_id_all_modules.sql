-- SI-BEO: Extend academic_periods foreign-key integration to all period-scoped modules.
-- Additive migration: preserves existing display columns (periode/tahun_akademik)
-- while period_id becomes the relational key.
-- Run after the automatic academic-period migration has been applied.

begin;

-- ---------------------------------------------------------------------------
-- 1. Normalize legacy period labels without silently accepting invalid values.
-- ---------------------------------------------------------------------------
create or replace function public.normalize_academic_period_label(p_label text)
returns text
language plpgsql
immutable
set search_path = public
as $function$
declare
  v_label text;
  v_start integer;
  v_end integer;
begin
  v_label := regexp_replace(btrim(coalesce(p_label, '')), '\s+', '', 'g');
  if v_label = '' then
    raise exception 'Label periode akademik tidak boleh kosong.';
  end if;

  if v_label ~ '^20[0-9]{2}$' then
    v_start := v_label::integer;
    return v_start::text || '/' || (v_start + 1)::text;
  end if;

  if v_label ~ '^20[0-9]{2}/20[0-9]{2}$' then
    v_start := split_part(v_label, '/', 1)::integer;
    v_end := split_part(v_label, '/', 2)::integer;
    if v_end = v_start + 1 then
      return v_label;
    end if;
  end if;

  raise exception 'Format tahun akademik tidak valid: "%". Gunakan format YYYY/YYYY berurutan.', p_label;
end;
$function$;

-- ---------------------------------------------------------------------------
-- 2. Create historical period rows referenced by all modules.
-- ---------------------------------------------------------------------------
insert into public.academic_periods(tahun, aktif)
select distinct public.normalize_academic_period_label(period_label), false
from (
  select tahun_akademik as period_label from public.announcements
  union all select periode from public.ormawa_members
  union all select periode from public.organization_structures
  union all select periode from public.bureau_structures
  union all select periode from public.scholarship_applicants
  union all select periode from public.scholarship_recipients
  union all select periode from public.scholarship_history
) labels
on conflict (tahun) do nothing;

-- ---------------------------------------------------------------------------
-- 3. Add period_id to modules that previously stored only a text label.
-- ---------------------------------------------------------------------------
alter table public.announcements add column if not exists period_id uuid;
alter table public.ormawa_members add column if not exists period_id uuid;
alter table public.organization_structures add column if not exists period_id uuid;
alter table public.bureau_structures add column if not exists period_id uuid;
alter table public.scholarship_applicants add column if not exists period_id uuid;
alter table public.scholarship_recipients add column if not exists period_id uuid;
alter table public.scholarship_history add column if not exists period_id uuid;

-- Backfill IDs using the normalized period label. Text labels are retained for
-- API/UI compatibility; they are not rewritten by this migration.
update public.announcements t
   set period_id = p.id
  from public.academic_periods p
 where p.tahun = public.normalize_academic_period_label(t.tahun_akademik)
   and t.period_id is distinct from p.id;

update public.ormawa_members t
   set period_id = p.id
  from public.academic_periods p
 where p.tahun = public.normalize_academic_period_label(t.periode)
   and t.period_id is distinct from p.id;

update public.organization_structures t
   set period_id = p.id
  from public.academic_periods p
 where p.tahun = public.normalize_academic_period_label(t.periode)
   and t.period_id is distinct from p.id;

update public.bureau_structures t
   set period_id = p.id
  from public.academic_periods p
 where p.tahun = public.normalize_academic_period_label(t.periode)
   and t.period_id is distinct from p.id;

update public.scholarship_applicants t
   set period_id = p.id
  from public.academic_periods p
 where p.tahun = public.normalize_academic_period_label(t.periode)
   and t.period_id is distinct from p.id;

update public.scholarship_recipients t
   set period_id = p.id
  from public.academic_periods p
 where p.tahun = public.normalize_academic_period_label(t.periode)
   and t.period_id is distinct from p.id;

update public.scholarship_history t
   set period_id = p.id
  from public.academic_periods p
 where p.tahun = public.normalize_academic_period_label(t.periode)
   and t.period_id is distinct from p.id;

-- Fail atomically rather than leave an unlinked period-scoped record.
do $function$
begin
  if exists (select 1 from public.announcements where period_id is null)
     or exists (select 1 from public.ormawa_members where period_id is null)
     or exists (select 1 from public.organization_structures where period_id is null)
     or exists (select 1 from public.bureau_structures where period_id is null)
     or exists (select 1 from public.scholarship_applicants where period_id is null)
     or exists (select 1 from public.scholarship_recipients where period_id is null)
     or exists (select 1 from public.scholarship_history where period_id is null) then
    raise exception 'Migrasi dibatalkan: terdapat data modul yang belum terhubung ke academic_periods.';
  end if;
end;
$function$;

-- ---------------------------------------------------------------------------
-- 4. Add foreign keys, NOT NULL constraints, and indexes.
-- ---------------------------------------------------------------------------
alter table public.announcements alter column period_id set not null;
alter table public.ormawa_members alter column period_id set not null;
alter table public.organization_structures alter column period_id set not null;
alter table public.bureau_structures alter column period_id set not null;
alter table public.scholarship_applicants alter column period_id set not null;
alter table public.scholarship_recipients alter column period_id set not null;
alter table public.scholarship_history alter column period_id set not null;

do $function$
begin
  if not exists (select 1 from pg_constraint where conname = 'announcements_period_id_fkey' and conrelid = 'public.announcements'::regclass) then
    alter table public.announcements add constraint announcements_period_id_fkey foreign key (period_id) references public.academic_periods(id) on delete restrict;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ormawa_members_period_id_fkey' and conrelid = 'public.ormawa_members'::regclass) then
    alter table public.ormawa_members add constraint ormawa_members_period_id_fkey foreign key (period_id) references public.academic_periods(id) on delete restrict;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'organization_structures_period_id_fkey' and conrelid = 'public.organization_structures'::regclass) then
    alter table public.organization_structures add constraint organization_structures_period_id_fkey foreign key (period_id) references public.academic_periods(id) on delete restrict;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'bureau_structures_period_id_fkey' and conrelid = 'public.bureau_structures'::regclass) then
    alter table public.bureau_structures add constraint bureau_structures_period_id_fkey foreign key (period_id) references public.academic_periods(id) on delete restrict;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'scholarship_applicants_period_id_fkey' and conrelid = 'public.scholarship_applicants'::regclass) then
    alter table public.scholarship_applicants add constraint scholarship_applicants_period_id_fkey foreign key (period_id) references public.academic_periods(id) on delete restrict;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'scholarship_recipients_period_id_fkey' and conrelid = 'public.scholarship_recipients'::regclass) then
    alter table public.scholarship_recipients add constraint scholarship_recipients_period_id_fkey foreign key (period_id) references public.academic_periods(id) on delete restrict;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'scholarship_history_period_id_fkey' and conrelid = 'public.scholarship_history'::regclass) then
    alter table public.scholarship_history add constraint scholarship_history_period_id_fkey foreign key (period_id) references public.academic_periods(id) on delete restrict;
  end if;
end;
$function$;

create index if not exists announcements_period_id_idx on public.announcements(period_id);
create index if not exists ormawa_members_period_id_idx on public.ormawa_members(period_id);
create index if not exists organization_structures_period_id_idx on public.organization_structures(period_id);
create index if not exists bureau_structures_period_id_idx on public.bureau_structures(period_id);
create index if not exists scholarship_applicants_period_id_idx on public.scholarship_applicants(period_id);
create index if not exists scholarship_recipients_period_id_idx on public.scholarship_recipients(period_id);
create index if not exists scholarship_history_period_id_idx on public.scholarship_history(period_id);

-- ---------------------------------------------------------------------------
-- 5. Keep period_id synchronized for future writes from existing API payloads.
-- ---------------------------------------------------------------------------
create or replace function public.sync_period_id_from_label()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_label text;
  v_tahun text;
  v_period_id uuid;
begin
  v_label := to_jsonb(new) ->> tg_argv[0];
  v_tahun := public.normalize_academic_period_label(v_label);

  select id into v_period_id
    from public.academic_periods
   where tahun = v_tahun;

  if v_period_id is null then
    raise exception 'Periode akademik % belum terdaftar.', v_tahun;
  end if;

  new := jsonb_populate_record(new, jsonb_build_object('period_id', v_period_id));
  return new;
end;
$function$;

revoke all on function public.sync_period_id_from_label() from public, anon, authenticated;

-- Announcements use tahun_akademik; the other tables use periode.
drop trigger if exists announcements_sync_period_id on public.announcements;
create trigger announcements_sync_period_id
before insert or update of tahun_akademik, period_id on public.announcements
for each row execute function public.sync_period_id_from_label('tahun_akademik');

drop trigger if exists ormawa_members_sync_period_id on public.ormawa_members;
create trigger ormawa_members_sync_period_id
before insert or update of periode, period_id on public.ormawa_members
for each row execute function public.sync_period_id_from_label('periode');

drop trigger if exists organization_structures_sync_period_id on public.organization_structures;
create trigger organization_structures_sync_period_id
before insert or update of periode, period_id on public.organization_structures
for each row execute function public.sync_period_id_from_label('periode');

drop trigger if exists bureau_structures_sync_period_id on public.bureau_structures;
create trigger bureau_structures_sync_period_id
before insert or update of periode, period_id on public.bureau_structures
for each row execute function public.sync_period_id_from_label('periode');

drop trigger if exists scholarship_applicants_sync_period_id on public.scholarship_applicants;
create trigger scholarship_applicants_sync_period_id
before insert or update of periode, period_id on public.scholarship_applicants
for each row execute function public.sync_period_id_from_label('periode');

drop trigger if exists scholarship_recipients_sync_period_id on public.scholarship_recipients;
create trigger scholarship_recipients_sync_period_id
before insert or update of periode, period_id on public.scholarship_recipients
for each row execute function public.sync_period_id_from_label('periode');

drop trigger if exists scholarship_history_sync_period_id on public.scholarship_history;
create trigger scholarship_history_sync_period_id
before insert or update of periode, period_id on public.scholarship_history
for each row execute function public.sync_period_id_from_label('periode');

-- ---------------------------------------------------------------------------
-- 6. Harden automatic active-period resolution for backend calls.
--    Authenticated API callers cannot supply an arbitrary date to move the
--    active period; SQL administrators can still pass explicit dates in tests.
-- ---------------------------------------------------------------------------
create or replace function public.ensure_academic_period(
  p_date date default (timezone('Asia/Makassar', now()))::date
)
returns uuid
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_date date;
  v_tahun text;
  v_period_id uuid;
begin
  if coalesce(auth.role(), '') in ('anon', 'authenticated') then
    v_date := (timezone('Asia/Makassar', now()))::date;
  else
    v_date := coalesce(p_date, (timezone('Asia/Makassar', now()))::date);
  end if;

  perform pg_advisory_xact_lock(hashtext('sibeo_academic_period_active'));
  v_tahun := public.academic_period_year(v_date);

  update public.academic_periods
     set aktif = false
   where aktif = true and tahun <> v_tahun;

  insert into public.academic_periods(tahun, aktif)
  values (v_tahun, true)
  on conflict (tahun) do update set aktif = true
  returning id into v_period_id;

  return v_period_id;
end;
$function$;

revoke all on function public.ensure_academic_period(date) from public, anon;
grant execute on function public.ensure_academic_period(date) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 7. Restore the exact seven-argument report RPC contract used by BE.
--    The earlier period migration accidentally added an unused six-argument
--    overload; remove it to avoid PostgREST overload ambiguity.
-- ---------------------------------------------------------------------------
drop function if exists public.submit_activity_report(uuid, text, text, text, text, text);

drop function if exists public.submit_activity_report(uuid, bigint, text, text, text, text, text);

create function public.submit_activity_report(
  p_agenda_id uuid,
  p_legacy_id bigint,
  p_kegiatan text,
  p_lokasi text,
  p_tahun_akademik text,
  p_file_path text,
  p_catatan_tambahan text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $function$
declare
  agenda_row public.activity_agendas;
  role_row text;
  new_document_id uuid;
begin
  role_row := upper(public.current_app_role());
  if role_row not in ('BEM', 'BPM', 'MPM') then
    raise exception 'Role tidak berwenang mengirim laporan.';
  end if;

  select * into agenda_row
    from public.activity_agendas
   where id = p_agenda_id
   for update;

  if not found then raise exception 'Agenda tidak ditemukan.'; end if;
  if agenda_row.pengirim <> role_row then raise exception 'Agenda bukan milik organisasi Anda.'; end if;
  if agenda_row.status_kegiatan <> 'Selesai' then raise exception 'Laporan hanya dapat dikirim untuk kegiatan yang selesai.'; end if;
  if p_tahun_akademik is distinct from agenda_row.tahun_akademik then
    raise exception 'Tahun akademik laporan harus sama dengan agenda.';
  end if;
  if agenda_row.period_id is null then
    raise exception 'Periode akademik proposal belum terhubung. Hubungi administrator.';
  end if;
  if agenda_row.terkunci or agenda_row.report_document_id is not null then
    raise exception 'Agenda sudah memiliki laporan atau terkunci.';
  end if;

  insert into public.activity_documents (
    legacy_id, pengirim, kegiatan, lokasi, jenis, tahun_akademik, period_id,
    jalur_pengajuan, status_mpm, status_biro, file_path, agenda_id,
    catatan_tambahan, created_by
  ) values (
    p_legacy_id, role_row, agenda_row.kegiatan, agenda_row.lokasi, 'Laporan',
    agenda_row.tahun_akademik, agenda_row.period_id, 'LANGSUNG_BIRO',
    'Tidak Diperlukan', 'Menunggu', p_file_path, p_agenda_id,
    p_catatan_tambahan, auth.uid()
  ) returning id into new_document_id;

  -- activity_documents_attach_report also maintains this relation. This
  -- guarded update is idempotent and retains the existing workflow behavior.
  update public.activity_agendas
     set report_document_id = new_document_id,
         tanggal_diperbarui = now()
   where id = p_agenda_id;

  return new_document_id;
end;
$function$;

revoke all on function public.submit_activity_report(uuid, bigint, text, text, text, text, text) from public, anon;
grant execute on function public.submit_activity_report(uuid, bigint, text, text, text, text, text) to authenticated;

commit;

-- ---------------------------------------------------------------------------
-- POST-MIGRATION VALIDATION (run separately)
-- ---------------------------------------------------------------------------
-- SELECT 'announcements' AS tabel, COUNT(*) FILTER (WHERE period_id IS NULL) AS tanpa_periode FROM public.announcements
-- UNION ALL SELECT 'ormawa_members', COUNT(*) FILTER (WHERE period_id IS NULL) FROM public.ormawa_members
-- UNION ALL SELECT 'organization_structures', COUNT(*) FILTER (WHERE period_id IS NULL) FROM public.organization_structures
-- UNION ALL SELECT 'bureau_structures', COUNT(*) FILTER (WHERE period_id IS NULL) FROM public.bureau_structures
-- UNION ALL SELECT 'scholarship_applicants', COUNT(*) FILTER (WHERE period_id IS NULL) FROM public.scholarship_applicants
-- UNION ALL SELECT 'scholarship_recipients', COUNT(*) FILTER (WHERE period_id IS NULL) FROM public.scholarship_recipients
-- UNION ALL SELECT 'scholarship_history', COUNT(*) FILTER (WHERE period_id IS NULL) FROM public.scholarship_history;
--
-- SELECT p.tahun, p.aktif, COUNT(*) AS jumlah_modul
-- FROM public.academic_periods p
-- LEFT JOIN public.activity_documents d ON d.period_id = p.id
-- GROUP BY p.id, p.tahun, p.aktif
-- ORDER BY p.tahun DESC;
