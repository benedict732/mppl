-- Tighten private activity-documents storage read access for MPM.
-- MPM may read BEM/BPM files only when the linked activity_documents row (or one
-- of its document_versions snapshots) explicitly uses jalur_pengajuan = 'MELALUI_MPM'.
-- Biro, Super Admin, BEM, BPM, and MPM's own folder retain their normal access.

drop policy if exists activity_documents_private_read on storage.objects;

create policy activity_documents_private_read on storage.objects
for select to authenticated
using (
  bucket_id = 'activity-documents'
  and (
    public.is_biro_or_superadmin()
    or (storage.foldername(name))[1] = public.current_app_role()
    or (
      public.current_app_role() = 'mpm'
      and (storage.foldername(name))[1] in ('bem', 'bpm')
      and (
        exists (
          select 1
          from public.activity_documents d
          where d.file_path = storage.objects.name
            and d.pengirim in ('BEM', 'BPM')
            and d.jalur_pengajuan = 'MELALUI_MPM'
        )
        or exists (
          select 1
          from public.document_versions dv
          join public.activity_documents d on d.id = dv.document_id
          where dv.file_path = storage.objects.name
            and d.pengirim in ('BEM', 'BPM')
            and d.jalur_pengajuan = 'MELALUI_MPM'
        )
      )
    )
  )
);

