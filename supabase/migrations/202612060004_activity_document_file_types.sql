-- Allow the same document formats accepted by the proposal/report frontend.
update storage.buckets
set allowed_mime_types = array[
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
]
where id = 'activity-documents';

-- Preserve the frontend legacy identifier for report rows created through the
-- atomic RPC, so the shared document list can resolve and revise the same row.
drop function if exists public.submit_activity_report(uuid,text,text,text,text,text);

create or replace function public.submit_activity_report(
  p_agenda_id uuid,
  p_legacy_id bigint,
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
    legacy_id, pengirim, kegiatan, lokasi, jenis, tahun_akademik, jalur_pengajuan,
    status_mpm, status_biro, file_path, agenda_id, catatan_tambahan, created_by
  ) values (
    p_legacy_id, role_row, agenda_row.kegiatan, agenda_row.lokasi, 'Laporan', agenda_row.tahun_akademik,
    'LANGSUNG_BIRO', 'Tidak Diperlukan', 'Menunggu', p_file_path,
    p_agenda_id, p_catatan_tambahan, auth.uid()
  ) returning id into new_document_id;
  update public.activity_agendas set report_document_id = new_document_id, tanggal_diperbarui = now()
    where id = p_agenda_id;
  return new_document_id;
end;
$$;

revoke all on function public.submit_activity_report(uuid,bigint,text,text,text,text,text) from public;
grant execute on function public.submit_activity_report(uuid,bigint,text,text,text,text,text) to authenticated;
