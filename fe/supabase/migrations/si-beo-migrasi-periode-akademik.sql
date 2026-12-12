-- SI-BEO: Migrasi periode akademik otomatis (Agustus-Juli)
-- Jalankan seluruh skrip sekaligus melalui Supabase SQL Editor.
-- Prasyarat: backup CSV activity_documents, activity_agendas, document_versions sudah dibuat.
-- Migrasi ini tidak mengubah guard_activity_document_update() atau guard_activity_agenda_update().
-- Backfill hanya mengubah period_id dan, untuk laporan/agenda, menyelaraskan tahun_akademik
-- dengan proposal asal sebagai sumber kebenaran.

begin;

-- ---------------------------------------------------------------------------
-- 1. Tabel periode akademik (dibuat jika belum ada)
-- ---------------------------------------------------------------------------
create table if not exists public.academic_periods (
  id uuid primary key default gen_random_uuid(),
  tahun text not null unique,
  aktif boolean not null default false,
  created_at timestamptz not null default now(),
  constraint academic_periods_tahun_format_check
    check (tahun ~ '^20[0-9]{2}/20[0-9]{2}$')
);

alter table public.academic_periods enable row level security;

drop policy if exists academic_periods_read_authenticated on public.academic_periods;
create policy academic_periods_read_authenticated
  on public.academic_periods
  for select to authenticated
  using (true);

drop policy if exists academic_periods_admin_write on public.academic_periods;
-- Periode aktif dikelola otomatis oleh fungsi database, bukan diubah manual dari klien.

grant select on public.academic_periods to authenticated;
grant all on public.academic_periods to service_role;

-- ---------------------------------------------------------------------------
-- 2. Kolom relasi periode
-- ---------------------------------------------------------------------------
alter table public.activity_documents
  add column if not exists period_id uuid;

alter table public.activity_agendas
  add column if not exists period_id uuid;

-- ---------------------------------------------------------------------------
-- 3. Fungsi penentuan tahun akademik dan aktivasi otomatis
--    Tahun akademik dimulai setiap 1 Agustus, menggunakan zona Asia/Makassar.
-- ---------------------------------------------------------------------------
create or replace function public.academic_period_year(p_date date)
returns text
language plpgsql
immutable
set search_path = public
as $function$
declare
  start_year integer;
begin
  if extract(month from p_date)::integer >= 8 then
    start_year := extract(year from p_date)::integer;
  else
    start_year := extract(year from p_date)::integer - 1;
  end if;

  return start_year::text || '/' || (start_year + 1)::text;
end;
$function$;

create or replace function public.ensure_academic_period(
  p_date date default (timezone('Asia/Makassar', now()))::date
)
returns uuid
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_tahun text;
  v_period_id uuid;
begin
  -- Mencegah dua transaksi bersamaan mengaktifkan periode yang berbeda.
  perform pg_advisory_xact_lock(hashtext('sibeo_academic_period_active'));

  v_tahun := public.academic_period_year(p_date);

  update public.academic_periods
     set aktif = false
   where aktif = true
     and tahun <> v_tahun;

  insert into public.academic_periods(tahun, aktif)
  values (v_tahun, true)
  on conflict (tahun)
  do update set aktif = true
  returning id into v_period_id;

  return v_period_id;
end;
$function$;

revoke all on function public.academic_period_year(date) from public, anon, authenticated;
revoke all on function public.ensure_academic_period(date) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Validasi data lama sebelum backfill
--    Jika ada data tidak konsisten, transaksi dihentikan agar tidak ada
--    pemetaan periode yang dilakukan secara spekulatif.
-- ---------------------------------------------------------------------------
do $function$
begin
  if exists (
    select 1
      from public.activity_documents d
     where d.jenis = 'Proposal'
       and case
         when d.tahun_akademik ~ '^20[0-9]{2}/20[0-9]{2}$'
           then split_part(d.tahun_akademik, '/', 2)::integer
                  <> split_part(d.tahun_akademik, '/', 1)::integer + 1
         else true
       end
  ) then
    raise exception
      'Migrasi dibatalkan: ditemukan Proposal dengan format tahun_akademik tidak valid. Periksa data Proposal terlebih dahulu.';
  end if;

  if exists (
    select 1
      from public.activity_documents r
     where r.jenis = 'Laporan'
       and (
         r.agenda_id is null
         or not exists (
           select 1
             from public.activity_agendas a
             join public.activity_documents p
               on p.id = a.proposal_document_id
            where a.id = r.agenda_id
              and p.jenis = 'Proposal'
         )
       )
  ) then
    raise exception
      'Migrasi dibatalkan: ditemukan Laporan yang tidak terhubung ke Agenda/Proposal asal. Periksa relasi laporan terlebih dahulu.';
  end if;

  if exists (
    select 1
      from public.activity_agendas a
      left join public.activity_documents p
        on p.id = a.proposal_document_id
     where p.id is null or p.jenis <> 'Proposal'
  ) then
    raise exception
      'Migrasi dibatalkan: ditemukan Agenda yang proposal_document_id-nya bukan dokumen Proposal yang valid.';
  end if;
end;
$function$;

-- ---------------------------------------------------------------------------
-- 5. Buat baris periode historis dari Proposal dan periode berjalan
-- ---------------------------------------------------------------------------
insert into public.academic_periods(tahun, aktif)
select distinct d.tahun_akademik, false
  from public.activity_documents d
 where d.jenis = 'Proposal'
on conflict (tahun) do nothing;

-- Pastikan hanya satu periode aktif: periode yang sesuai tanggal WITA saat ini.
update public.academic_periods
   set aktif = false
 where aktif = true;

create unique index if not exists academic_periods_one_active
  on public.academic_periods(aktif)
  where aktif = true;

select public.ensure_academic_period(
  (timezone('Asia/Makassar', now()))::date
);

-- ---------------------------------------------------------------------------
-- 6. Backfill dengan menonaktifkan sementara trigger pengaman yang relevan
--    Trigger versi dan trigger status tidak disentuh karena UPDATE hanya
--    mengubah period_id/tahun_akademik.
-- ---------------------------------------------------------------------------
do $function$
begin
  if exists (
    select 1 from pg_trigger
     where tgrelid = 'public.activity_documents'::regclass
       and tgname = 'activity_documents_guard_update'
       and not tgisinternal
  ) then
    execute 'alter table public.activity_documents disable trigger activity_documents_guard_update';
  end if;

  if exists (
    select 1 from pg_trigger
     where tgrelid = 'public.activity_documents'::regclass
       and tgname = 'activity_documents_updated_at'
       and not tgisinternal
  ) then
    execute 'alter table public.activity_documents disable trigger activity_documents_updated_at';
  end if;

  if exists (
    select 1 from pg_trigger
     where tgrelid = 'public.activity_agendas'::regclass
       and tgname = 'activity_agendas_guard_update'
       and not tgisinternal
  ) then
    execute 'alter table public.activity_agendas disable trigger activity_agendas_guard_update';
  end if;
end;
$function$;

-- Proposal: periode mengikuti tahun_akademik yang sudah tersimpan.
update public.activity_documents d
   set period_id = ap.id
  from public.academic_periods ap
 where d.jenis = 'Proposal'
   and ap.tahun = d.tahun_akademik;

-- Agenda: periode dan tahun akademik selalu mengikuti Proposal asal.
update public.activity_agendas a
   set period_id = p.period_id,
       tahun_akademik = p.tahun_akademik
  from public.activity_documents p
 where p.id = a.proposal_document_id
   and p.jenis = 'Proposal';

-- Laporan: periode dan tahun akademik mengikuti Proposal melalui Agenda.
update public.activity_documents r
   set period_id = p.period_id,
       tahun_akademik = p.tahun_akademik
  from public.activity_agendas a
  join public.activity_documents p
    on p.id = a.proposal_document_id
 where r.jenis = 'Laporan'
   and r.agenda_id = a.id
   and p.jenis = 'Proposal';

-- Pastikan tidak ada data yang tertinggal sebelum kolom diwajibkan.
do $function$
begin
  if exists (select 1 from public.activity_documents where period_id is null) then
    raise exception
      'Migrasi dibatalkan: masih ada activity_documents yang belum memperoleh period_id.';
  end if;

  if exists (select 1 from public.activity_agendas where period_id is null) then
    raise exception
      'Migrasi dibatalkan: masih ada activity_agendas yang belum memperoleh period_id.';
  end if;
end;
$function$;

-- Aktifkan kembali trigger yang dinonaktifkan untuk backfill.
do $function$
begin
  if exists (
    select 1 from pg_trigger
     where tgrelid = 'public.activity_documents'::regclass
       and tgname = 'activity_documents_guard_update'
       and not tgisinternal
  ) then
    execute 'alter table public.activity_documents enable trigger activity_documents_guard_update';
  end if;

  if exists (
    select 1 from pg_trigger
     where tgrelid = 'public.activity_documents'::regclass
       and tgname = 'activity_documents_updated_at'
       and not tgisinternal
  ) then
    execute 'alter table public.activity_documents enable trigger activity_documents_updated_at';
  end if;

  if exists (
    select 1 from pg_trigger
     where tgrelid = 'public.activity_agendas'::regclass
       and tgname = 'activity_agendas_guard_update'
       and not tgisinternal
  ) then
    execute 'alter table public.activity_agendas enable trigger activity_agendas_guard_update';
  end if;
end;
$function$;

alter table public.activity_documents
  alter column period_id set not null;

alter table public.activity_agendas
  alter column period_id set not null;

do $function$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'activity_documents_period_id_fkey'
       and conrelid = 'public.activity_documents'::regclass
  ) then
    alter table public.activity_documents
      add constraint activity_documents_period_id_fkey
      foreign key (period_id) references public.academic_periods(id)
      on delete restrict;
  end if;

  if not exists (
    select 1 from pg_constraint
     where conname = 'activity_agendas_period_id_fkey'
       and conrelid = 'public.activity_agendas'::regclass
  ) then
    alter table public.activity_agendas
      add constraint activity_agendas_period_id_fkey
      foreign key (period_id) references public.academic_periods(id)
      on delete restrict;
  end if;
end;
$function$;

create index if not exists activity_documents_period_id_idx
  on public.activity_documents(period_id);
create index if not exists activity_agendas_period_id_idx
  on public.activity_agendas(period_id);

-- ---------------------------------------------------------------------------
-- 7. Periode otomatis untuk Proposal baru; periode dokumen lama tidak berubah
-- ---------------------------------------------------------------------------
create or replace function public.assign_activity_document_academic_period()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_period_id uuid;
  v_tahun text;
begin
  if tg_op = 'INSERT' then
    if new.jenis = 'Proposal' then
      v_period_id := public.ensure_academic_period(
        (timezone('Asia/Makassar', now()))::date
      );
      select tahun into v_tahun
        from public.academic_periods
       where id = v_period_id;

      new.period_id := v_period_id;
      new.tahun_akademik := v_tahun;

    elsif new.jenis = 'Laporan' then
      select a.period_id, p.tahun_akademik
        into v_period_id, v_tahun
        from public.activity_agendas a
        join public.activity_documents p
          on p.id = a.proposal_document_id
       where a.id = new.agenda_id
         and p.jenis = 'Proposal';

      if v_period_id is null then
        raise exception 'Laporan harus terhubung dengan Agenda dan Proposal yang valid.';
      end if;

      new.period_id := v_period_id;
      new.tahun_akademik := v_tahun;
    end if;

  elsif tg_op = 'UPDATE' then
    -- Periode dan tahun akademik dokumen yang sudah dibuat bersifat immutable.
    new.period_id := old.period_id;
    new.tahun_akademik := old.tahun_akademik;
  end if;

  return new;
end;
$function$;

drop trigger if exists activity_documents_assign_period
  on public.activity_documents;

create trigger activity_documents_assign_period
before insert or update of period_id, tahun_akademik
on public.activity_documents
for each row
execute function public.assign_activity_document_academic_period();

-- ---------------------------------------------------------------------------
-- 8. Agenda baru selalu mewarisi periode dari Proposal asal
-- ---------------------------------------------------------------------------
create or replace function public.assign_agenda_academic_period()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_period_id uuid;
  v_tahun text;
begin
  select p.period_id, p.tahun_akademik
    into v_period_id, v_tahun
    from public.activity_documents p
   where p.id = new.proposal_document_id
     and p.jenis = 'Proposal';

  if v_period_id is null then
    raise exception 'Agenda harus terhubung dengan Proposal yang memiliki periode akademik.';
  end if;

  new.period_id := v_period_id;
  new.tahun_akademik := v_tahun;

  return new;
end;
$function$;

drop trigger if exists activity_agendas_assign_period
  on public.activity_agendas;

create trigger activity_agendas_assign_period
before insert or update of proposal_document_id, period_id, tahun_akademik
on public.activity_agendas
for each row
execute function public.assign_agenda_academic_period();

create or replace function public.create_agenda_after_proposal_approval()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
begin
  if new.jenis = 'Proposal'
     and new.status_biro = 'Disetujui'
     and (tg_op = 'INSERT' or old.status_biro is distinct from new.status_biro) then
    insert into public.activity_agendas (
      proposal_document_id, pengirim, kegiatan, lokasi, tanggal_pelaksanaan,
      waktu_mulai, waktu_selesai, tahun_akademik, period_id
    ) values (
      new.id, new.pengirim, new.kegiatan, new.lokasi, new.tanggal_pelaksanaan,
      new.waktu_mulai, new.waktu_selesai, new.tahun_akademik, new.period_id
    )
    on conflict (proposal_document_id) do nothing;
  end if;

  return new;
end;
$function$;

-- ---------------------------------------------------------------------------
-- 9. Pengiriman laporan mempertahankan signature RPC yang sudah dipakai FE/BE
-- ---------------------------------------------------------------------------
create or replace function public.submit_activity_report(
  p_agenda_id uuid,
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

  if role_row not in ('BEM','BPM','MPM') then
    raise exception 'Role tidak berwenang mengirim laporan.';
  end if;

  select *
    into agenda_row
    from public.activity_agendas
   where id = p_agenda_id
   for update;

  if not found then
    raise exception 'Agenda tidak ditemukan.';
  end if;

  if agenda_row.pengirim <> role_row then
    raise exception 'Agenda bukan milik organisasi Anda.';
  end if;

  if agenda_row.status_kegiatan <> 'Selesai' then
    raise exception 'Laporan hanya dapat dikirim untuk kegiatan yang selesai.';
  end if;

  if p_tahun_akademik is distinct from agenda_row.tahun_akademik then
    raise exception 'Tahun akademik laporan harus sama dengan agenda.';
  end if;

  if agenda_row.terkunci or agenda_row.report_document_id is not null then
    raise exception 'Agenda sudah memiliki laporan atau terkunci.';
  end if;

  insert into public.activity_documents (
    pengirim, kegiatan, lokasi, jenis, tahun_akademik, period_id,
    jalur_pengajuan, status_mpm, status_biro, file_path,
    agenda_id, catatan_tambahan, created_by
  ) values (
    role_row, agenda_row.kegiatan, agenda_row.lokasi, 'Laporan',
    agenda_row.tahun_akademik, agenda_row.period_id,
    'LANGSUNG_BIRO', 'Tidak Diperlukan', 'Menunggu', p_file_path,
    p_agenda_id, p_catatan_tambahan, auth.uid()
  )
  returning id into new_document_id;

  -- Trigger attach_report_to_agenda() tetap bertugas menghubungkan laporan
  -- ke agenda; update eksplisit ini dipertahankan agar sesuai perilaku RPC lama.
  update public.activity_agendas
     set report_document_id = new_document_id,
         tanggal_diperbarui = now()
   where id = p_agenda_id;

  return new_document_id;
end;
$function$;

revoke all on function public.submit_activity_report(uuid,text,text,text,text,text)
  from public, anon;
grant execute on function public.submit_activity_report(uuid,text,text,text,text,text)
  to authenticated;

-- Nonaktifkan jalur RPC lama untuk mengganti periode aktif secara manual.
-- Pergantian periode aktif kini hanya dilakukan oleh ensure_academic_period().
do $function$
begin
  if to_regprocedure('public.set_active_academic_period(uuid)') is not null then
    execute 'revoke all on function public.set_active_academic_period(uuid) from public, anon, authenticated, service_role';
  end if;
end;
$function$;

commit;

-- ---------------------------------------------------------------------------
-- PEMERIKSAAN SETELAH MIGRASI (jalankan terpisah setelah COMMIT)
-- ---------------------------------------------------------------------------
-- 1) Periode dan status aktif:
-- select id, tahun, aktif from public.academic_periods order by tahun desc;
--
-- 2) Dokumen tanpa periode (hasil seharusnya 0):
-- select count(*) from public.activity_documents where period_id is null;
--
-- 3) Agenda tanpa periode (hasil seharusnya 0):
-- select count(*) from public.activity_agendas where period_id is null;
--
-- 4) Laporan yang periodenya tidak sama dengan Proposal asal (hasil seharusnya 0):
-- select count(*)
-- from public.activity_documents r
-- join public.activity_agendas a on a.id = r.agenda_id
-- join public.activity_documents p on p.id = a.proposal_document_id
-- where r.jenis = 'Laporan'
--   and (r.period_id <> p.period_id or r.tahun_akademik <> p.tahun_akademik);
--
-- 5) Trigger pengaman harus aktif:
-- select c.relname as tabel, t.tgname as trigger, t.tgenabled
-- from pg_trigger t
-- join pg_class c on c.oid = t.tgrelid
-- where t.tgname in (
--   'activity_documents_guard_update',
--   'activity_documents_updated_at',
--   'activity_agendas_guard_update'
-- );
