-- Table privileges for the announcement module. Row-level security remains
-- responsible for deciding which rows each role can access or modify.
grant usage on schema public to anon, authenticated;
grant select on table public.announcements to anon, authenticated;
grant select on table public.announcement_attachments to anon, authenticated;
grant insert, update, delete on table public.announcements to authenticated;
grant insert, update, delete on table public.announcement_attachments to authenticated;

-- Allow an owner (or Biro/Super Admin through the policy predicate) to remove
-- an image from the announcement-media bucket when its announcement is deleted.
create policy announcement_media_owner_delete on storage.objects
for delete to authenticated
using (
  bucket_id = 'announcement-media'
  and (
    public.is_biro_or_superadmin()
    or (storage.foldername(name))[1] = public.current_app_role()
  )
);
-- The publisher label is read from the public Ormawa profile table.
grant select on table public.ormawa_profiles to authenticated;
