-- Atomic archive-and-reapply operations for the scholarship workflow.
-- Existing applicant/recipient tables and RLS policies remain the source of truth.

create index if not exists scholarship_history_source
  on public.scholarship_history(source_id, sumber);

create or replace function public.reapply_scholarship_applicant(
  p_applicant_id uuid,
  p_next_application jsonb
)
returns public.scholarship_applicants
language plpgsql
security definer
set search_path = public
as $$
declare
  old_row public.scholarship_applicants%rowtype;
  new_row public.scholarship_applicants%rowtype;
  next_status text;
begin
  if not public.is_biro_or_superadmin() then
    raise exception 'Hanya Biro yang dapat mengelola pendaftaran beasiswa.';
  end if;

  select * into old_row
  from public.scholarship_applicants
  where id = p_applicant_id
  for update;

  if not found then
    raise exception 'Data calon penerima tidak ditemukan.';
  end if;

  insert into public.scholarship_history (
    source_id, nim, nama, semester, fakultas, prodi, beasiswa,
    status, periode, sumber, archived_by
  ) values (
    old_row.id, old_row.nim, old_row.nama, old_row.semester,
    old_row.fakultas, old_row.prodi, old_row.beasiswa,
    old_row.status, old_row.periode, 'Calon Penerima', auth.uid()
  );

  delete from public.scholarship_applicants where id = old_row.id;

  next_status := coalesce(nullif(p_next_application->>'status', ''), 'Calon Penerima');
  if next_status not in ('Calon Penerima', 'Penerima', 'Tidak Lulus') then
    raise exception 'Status calon penerima tidak valid.';
  end if;

  insert into public.scholarship_applicants (
    nim, nama, semester, fakultas, prodi, beasiswa, status, periode
  ) values (
    coalesce(nullif(p_next_application->>'nim', ''), old_row.nim),
    coalesce(nullif(p_next_application->>'nama', ''), old_row.nama),
    coalesce(nullif(p_next_application->>'semester', '')::integer, old_row.semester),
    coalesce(p_next_application->>'fakultas', old_row.fakultas),
    coalesce(p_next_application->>'prodi', old_row.prodi),
    coalesce(nullif(p_next_application->>'beasiswa', ''), old_row.beasiswa),
    next_status,
    coalesce(nullif(p_next_application->>'periode', ''), old_row.periode)
  ) returning * into new_row;

  return new_row;
end;
$$;

create or replace function public.reapply_scholarship_recipient(
  p_recipient_id uuid,
  p_next_application jsonb
)
returns public.scholarship_applicants
language plpgsql
security definer
set search_path = public
as $$
declare
  old_row public.scholarship_recipients%rowtype;
  new_row public.scholarship_applicants%rowtype;
  next_status text;
begin
  if not public.is_biro_or_superadmin() then
    raise exception 'Hanya Biro yang dapat mengelola pendaftaran beasiswa.';
  end if;

  select * into old_row
  from public.scholarship_recipients
  where id = p_recipient_id
  for update;

  if not found then
    raise exception 'Data penerima beasiswa tidak ditemukan.';
  end if;

  insert into public.scholarship_history (
    source_id, nim, nama, semester, fakultas, prodi, beasiswa,
    status, periode, sumber, archived_by
  ) values (
    old_row.id, old_row.nim, old_row.nama, old_row.semester,
    old_row.fakultas, old_row.prodi, old_row.beasiswa,
    old_row.status, old_row.periode, 'Penerima', auth.uid()
  );

  delete from public.scholarship_recipients where id = old_row.id;

  next_status := coalesce(nullif(p_next_application->>'status', ''), 'Calon Penerima');
  if next_status not in ('Calon Penerima', 'Penerima', 'Tidak Lulus') then
    raise exception 'Status calon penerima tidak valid.';
  end if;

  insert into public.scholarship_applicants (
    nim, nama, semester, fakultas, prodi, beasiswa, status, periode
  ) values (
    coalesce(nullif(p_next_application->>'nim', ''), old_row.nim),
    coalesce(nullif(p_next_application->>'nama', ''), old_row.nama),
    coalesce(nullif(p_next_application->>'semester', '')::integer, old_row.semester),
    coalesce(p_next_application->>'fakultas', old_row.fakultas),
    coalesce(p_next_application->>'prodi', old_row.prodi),
    coalesce(nullif(p_next_application->>'beasiswa', ''), old_row.beasiswa),
    next_status,
    coalesce(nullif(p_next_application->>'periode', ''), old_row.periode)
  ) returning * into new_row;

  return new_row;
end;
$$;

revoke all on function public.reapply_scholarship_applicant(uuid, jsonb) from public;
revoke all on function public.reapply_scholarship_recipient(uuid, jsonb) from public;
grant execute on function public.reapply_scholarship_applicant(uuid, jsonb) to authenticated;
grant execute on function public.reapply_scholarship_recipient(uuid, jsonb) to authenticated;

-- Keep the recipient row aligned when an accepted applicant's identity,
-- scholarship, period, or academic details are edited.
create or replace function public.guard_scholarship_applicant_recipient_conflict()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1 from public.scholarship_recipients r
    where r.nim = new.nim and r.beasiswa = new.beasiswa and r.periode = new.periode
  ) then
    if tg_op <> 'UPDATE' or old.status <> 'Penerima'
       or old.nim is distinct from new.nim
       or old.beasiswa is distinct from new.beasiswa
       or old.periode is distinct from new.periode then
      raise exception 'Mahasiswa masih tercatat sebagai penerima untuk beasiswa dan periode ini. Gunakan proses pendaftaran ulang dari Data Penerima.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists scholarship_applicant_recipient_conflict on public.scholarship_applicants;
create trigger scholarship_applicant_recipient_conflict
before insert or update of nim, beasiswa, periode, status
on public.scholarship_applicants
for each row execute procedure public.guard_scholarship_applicant_recipient_conflict();

create or replace function public.sync_applicant_to_recipient()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and old.status = 'Penerima' and (
    new.status <> 'Penerima' or
    old.nim is distinct from new.nim or
    old.beasiswa is distinct from new.beasiswa or
    old.periode is distinct from new.periode
  ) then
    delete from public.scholarship_recipients
    where nim = old.nim and beasiswa = old.beasiswa and periode = old.periode;
  end if;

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
  end if;
  return new;
end;
$$;

drop trigger if exists scholarship_applicant_sync_recipient on public.scholarship_applicants;
create trigger scholarship_applicant_sync_recipient
after insert or update of status, nama, semester, fakultas, prodi, nim, beasiswa, periode
on public.scholarship_applicants
for each row execute procedure public.sync_applicant_to_recipient();

-- The authenticated role needs table privileges in addition to the RLS policies.
-- RLS continues to restrict these operations to Biro/Superadmin.
grant select, insert, update, delete
on table public.scholarship_applicants, public.scholarship_recipients, public.scholarship_history
 to authenticated;
