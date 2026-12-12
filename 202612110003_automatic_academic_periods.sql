-- HISTORICAL / OBSOLETE MIGRATION FILE
-- Do not run this file against the current SI-BEO Supabase database.
-- The initial automatic-period migration has already been applied and verified.
-- For the current next step, run:
--   supabase/migrations/202612120001_period_id_all_modules.sql
-- See PANDUAN_LANJUTAN_INTEGRASI_PERIODE.md for the correct order and validation.

-- Automatic academic periods: August-July, with proposal as the source of truth
-- Campus timezone: Asia/Makassar (WITA).

create or replace function public.academic_period_year(p_date date default (now() at time zone 'Asia/Makassar')::date)
returns text
language sql
immutable
set search_path = public
as $$
  select
    case
      when extract(month from p_date)::int >= 8 then extract(year from p_date)::int
      else extract(year from p_date)::int - 1
    end::text
    || '/' ||
    (
      case
        when extract(month from p_date)::int >= 8 then extract(year from p_date)::int + 1
        else extract(year from p_date)::int
      end
    )::text;
$$;

create or replace function public.ensure_academic_period(p_date date default (now() at time zone 'Asia/Makassar')::date)
returns public.academic_periods
language plpgsql
security definer
set search_path = public
as $$
declare
  target_year text;
  period_row public.academic_periods;
begin
  target_year := public.academic_period_year(coalesce(p_date, (now() at time zone 'Asia/Makassar')::date));

  insert into public.academic_periods(tahun, aktif)
  values (target_year, false)
  on conflict (tahun) do nothing;

  -- The active period is derived only from the campus date; no manual override.
  update public.academic_periods set aktif = false where aktif = true and tahun <> target_year;
  update public.academic_periods set aktif = true where tahun = target_year and aktif = false;

  select * into period_row
    from public.academic_periods
   where tahun = target_year;

  return period_row;
end;
$$;

revoke all on function public.ensure_academic_period(date) from public;
grant execute on function public.ensure_academic_period(date) to authenticated, service_role;

alter table public.activity_documents
  add column if not exists period_id uuid references public.academic_periods(id);
alter table public.activity_agendas
  add column if not exists period_id uuid references public.academic_periods(id);

-- Backfill existing records using their persisted academic-year labels.
insert into public.academic_periods(tahun, aktif)
select distinct tahun_akademik, false
  from public.activity_documents
 where tahun_akademik ~ '^20[0-9]{2}/20[0-9]{2}$'
on conflict (tahun) do nothing;

insert into public.academic_periods(tahun, aktif)
select distinct tahun_akademik, false
  from public.activity_agendas
 where tahun_akademik ~ '^20[0-9]{2}/20[0-9]{2}$'
on conflict (tahun) do nothing;

update public.activity_documents d
   set period_id = p.id
  from public.academic_periods p
 where d.period_id is null and p.tahun = d.tahun_akademik;

update public.activity_agendas a
   set period_id = p.id
  from public.academic_periods p
 where a.period_id is null and p.tahun = a.tahun_akademik;

-- All existing records keep their historical period. New proposals use their
-- submission timestamp (WITA), and their period cannot be changed afterwards.
create or replace function public.assign_proposal_academic_period()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  period_row public.academic_periods;
  proposal_date date;
begin
  if new.jenis = 'Proposal' and tg_op = 'INSERT' then
    proposal_date := (coalesce(new.tanggal_pengajuan, now()) at time zone 'Asia/Makassar')::date;
    period_row := public.ensure_academic_period(proposal_date);
    new.period_id := period_row.id;
    new.tahun_akademik := period_row.tahun;
  elsif tg_op = 'UPDATE' then
    new.period_id := old.period_id;
    new.tahun_akademik := old.tahun_akademik;
  end if;
  return new;
end;
$$;

drop trigger if exists activity_documents_assign_period on public.activity_documents;
create trigger activity_documents_assign_period
before insert or update of period_id, tahun_akademik on public.activity_documents
for each row execute function public.assign_proposal_academic_period();

-- Agenda period is always inherited from its approved proposal.
create or replace function public.create_agenda_after_proposal_approval()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.jenis = 'Proposal' and new.status_biro = 'Disetujui'
     and (tg_op = 'INSERT' or old.status_biro is distinct from new.status_biro) then
    insert into public.activity_agendas (
      proposal_document_id, pengirim, kegiatan, lokasi, tanggal_pelaksanaan,
      waktu_mulai, waktu_selesai, tahun_akademik, period_id
    ) values (
      new.id, new.pengirim, new.kegiatan, new.lokasi, new.tanggal_pelaksanaan,
      new.waktu_mulai, new.waktu_selesai, new.tahun_akademik, new.period_id
    ) on conflict (proposal_document_id) do nothing;
  end if;
  return new;
end;
$$;

-- Prevent agenda period from drifting away from its proposal.
create or replace function public.sync_agenda_academic_period()
returns trigger language plpgsql security definer set search_path = public
as $$
declare proposal_row public.activity_documents;
begin
  select * into proposal_row
    from public.activity_documents
   where id = new.proposal_document_id and jenis = 'Proposal';
  if not found then raise exception 'Proposal asal agenda tidak ditemukan.'; end if;
  new.period_id := proposal_row.period_id;
  new.tahun_akademik := proposal_row.tahun_akademik;
  return new;
end;
$$;

drop trigger if exists activity_agendas_sync_period on public.activity_agendas;
create trigger activity_agendas_sync_period
before insert or update of proposal_document_id, period_id, tahun_akademik on public.activity_agendas
for each row execute function public.sync_agenda_academic_period();

-- Reports inherit the period from the agenda/proposal, irrespective of upload date.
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
  if agenda_row.terkunci or agenda_row.report_document_id is not null then raise exception 'Agenda sudah memiliki laporan atau terkunci.'; end if;
  if agenda_row.period_id is null then raise exception 'Periode akademik proposal belum terhubung. Hubungi administrator.'; end if;

  insert into public.activity_documents (
    pengirim, kegiatan, lokasi, jenis, tahun_akademik, period_id, jalur_pengajuan,
    status_mpm, status_biro, file_path, agenda_id, catatan_tambahan, created_by
  ) values (
    role_row, agenda_row.kegiatan, agenda_row.lokasi, 'Laporan', agenda_row.tahun_akademik,
    agenda_row.period_id, 'LANGSUNG_BIRO', 'Tidak Diperlukan', 'Menunggu', p_file_path,
    p_agenda_id, p_catatan_tambahan, auth.uid()
  ) returning id into new_document_id;

  update public.activity_agendas set report_document_id = new_document_id, tanggal_diperbarui = now()
    where id = p_agenda_id;
  return new_document_id;
end;
$$;

-- Make sure active period is correct immediately when the migration is applied.
select public.ensure_academic_period((now() at time zone 'Asia/Makassar')::date);

-- Disable the former manual period-management path.
drop policy if exists academic_periods_admin_write on public.academic_periods;
revoke insert, update, delete on public.academic_periods from anon, authenticated;
revoke all on function public.set_active_academic_period(uuid) from public, anon, authenticated;
