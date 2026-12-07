-- Keep each review decision and note attached to the exact document version.
-- Existing review rows are backfilled into their corresponding version snapshots.

create or replace function public.sync_document_review_to_version()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.pemeriksa = 'MPM' then
    update public.document_versions
       set status_mpm = new.tindakan,
           catatan_mpm = new.catatan
     where document_id = new.document_id
       and versi = new.versi_dokumen;
  elsif new.pemeriksa = 'Biro' then
    update public.document_versions
       set status_biro = new.tindakan,
           catatan_biro = new.catatan
     where document_id = new.document_id
       and versi = new.versi_dokumen;
  end if;
  return new;
end;
$$;

drop trigger if exists document_reviews_sync_version on public.document_reviews;
create trigger document_reviews_sync_version
after insert on public.document_reviews
for each row execute procedure public.sync_document_review_to_version();

-- Repair version snapshots for reviews that were already recorded before this migration.
update public.document_versions v
   set status_mpm = coalesce((
         select r.tindakan from public.document_reviews r
          where r.document_id = v.document_id
            and r.versi_dokumen = v.versi
            and r.pemeriksa = 'MPM'
          order by r.tanggal desc limit 1
       ), v.status_mpm),
       catatan_mpm = case when exists (
         select 1 from public.document_reviews r
          where r.document_id = v.document_id
            and r.versi_dokumen = v.versi
            and r.pemeriksa = 'MPM'
       ) then (
         select r.catatan from public.document_reviews r
          where r.document_id = v.document_id
            and r.versi_dokumen = v.versi
            and r.pemeriksa = 'MPM'
          order by r.tanggal desc limit 1
       ) else v.catatan_mpm end,
       status_biro = coalesce((
         select r.tindakan from public.document_reviews r
          where r.document_id = v.document_id
            and r.versi_dokumen = v.versi
            and r.pemeriksa = 'Biro'
          order by r.tanggal desc limit 1
       ), v.status_biro),
       catatan_biro = case when exists (
         select 1 from public.document_reviews r
          where r.document_id = v.document_id
            and r.versi_dokumen = v.versi
            and r.pemeriksa = 'Biro'
       ) then (
         select r.catatan from public.document_reviews r
          where r.document_id = v.document_id
            and r.versi_dokumen = v.versi
            and r.pemeriksa = 'Biro'
          order by r.tanggal desc limit 1
       ) else v.catatan_biro end;

revoke all on function public.sync_document_review_to_version() from public;
