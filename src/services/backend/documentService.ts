import { supabase, requireSupabaseConfig } from '../../lib/supabase';
import type { AgendaKegiatan, DokumenItem } from '../../types/dokumen';
import { uploadFile, getPrivateFileUrl } from './storageService';

type DbDocument = Record<string, any>;
const dateLabel = (value?: string | null) => value ? new Date(value).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }) : '';
const asTime = (value?: string | null) => value ? String(value).slice(0, 5) : undefined;

async function mapDocument(row: DbDocument): Promise<DokumenItem> {
  const versions = [...((row.document_versions ?? []) as DbDocument[])].sort((a, b) => a.versi - b.versi);
  const reviews = (row.document_reviews ?? []) as DbDocument[];
  let fileUrl = row.file_path ?? '';
  if (fileUrl) {
    try { fileUrl = await getPrivateFileUrl(fileUrl, 1800); } catch { /* URL tetap kosong jika akses berkas gagal */ fileUrl = ''; }
  }
  const riwayatVersi = await Promise.all(versions.map(async (v) => {
    // Catatan dan keputusan pemeriksa disimpan di document_reviews.
    // Gabungkan ke versi yang tepat agar catatan setelah pengiriman versi
    // tidak hilang hanya karena snapshot versi dibuat sebelum pemeriksaan.
    const reviewVersi = reviews
      .filter((review) => Number(review.versi_dokumen) === Number(v.versi))
      .sort((a, b) => new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime());
    const reviewMPM = reviewVersi.find((review) => review.pemeriksa === 'MPM');
    const reviewBiro = reviewVersi.find((review) => review.pemeriksa === 'Biro');

    return {
      versi: v.versi,
      tanggalKirim: dateLabel(v.tanggal_kirim),
      namaFile: v.nama_file ?? '',
      statusMPM: reviewMPM?.tindakan ?? v.status_mpm,
      statusBiro: reviewBiro?.tindakan ?? v.status_biro,
      catatanMPM: reviewMPM ? (reviewMPM.catatan ?? undefined) : (v.catatan_mpm ?? undefined),
      catatanBiro: reviewBiro ? (reviewBiro.catatan ?? undefined) : (v.catatan_biro ?? undefined),
    };
  }));
  return {
    id: Number(row.legacy_id ?? 0),
    pengirim: row.pengirim,
    kegiatan: row.kegiatan,
    lokasi: row.lokasi ?? '',
    tanggalPelaksanaan: row.tanggal_pelaksanaan ?? '',
    waktuMulai: asTime(row.waktu_mulai),
    waktuSelesai: asTime(row.waktu_selesai),
    dokumen: row.jenis,
    tahunAkademik: row.tahun_akademik,
    tanggalPengajuan: dateLabel(row.tanggal_pengajuan),
    jalurPengajuan: row.jalur_pengajuan,
    statusMPM: row.status_mpm,
    statusBiro: row.status_biro,
    catatanMPM: row.catatan_mpm ?? undefined,
    catatanBiro: row.catatan_biro ?? undefined,
    keteranganRevisi: row.keterangan_revisi ?? undefined,
    fileUrl,
    versiAktif: row.versi_aktif,
    riwayatVersi,
    riwayatPemeriksaan: reviews.map((r) => ({
      id: r.id,
      pemeriksa: r.pemeriksa,
      tindakan: r.tindakan,
      tanggal: dateLabel(r.tanggal),
      catatan: r.catatan ?? undefined,
      versiDokumen: r.versi_dokumen,
    })),
    agendaId: row.agenda_id ?? undefined,
    terkunci: row.terkunci ?? false,
    tanggalDisetujuiBiro: row.tanggal_disetujui_biro ?? undefined,
    catatanTambahan: row.catatan_tambahan ?? undefined,
  };
}

export async function listActivityDocuments(): Promise<DokumenItem[]> {
  requireSupabaseConfig();
  const [{ data, error }, { data: agendas, error: agendaError }] = await Promise.all([
    supabase.from('activity_documents').select('*,document_versions(*),document_reviews(*)').order('tanggal_pengajuan', { ascending: false }),
    supabase.from('activity_agendas').select('id,proposal_document_id'),
  ]);
  if (error) throw new Error(error.message);
  if (agendaError) throw new Error(agendaError.message);
  const agendaByProposal = new Map((agendas ?? []).map((agenda: DbDocument) => [agenda.proposal_document_id, agenda.id]));
  return Promise.all((data ?? []).map((row: DbDocument) => mapDocument({
    ...(row as DbDocument),
    agenda_id: (row as DbDocument).agenda_id ?? agendaByProposal.get((row as DbDocument).id) ?? null,
  })));
}

export async function listActivityAgendas(): Promise<AgendaKegiatan[]> {
  requireSupabaseConfig();
  const [{ data: agendas, error }, { data: documents, error: docError }] = await Promise.all([
    supabase.from('activity_agendas').select('*').order('tanggal_pelaksanaan', { ascending: false }),
    supabase.from('activity_documents').select('id,legacy_id,agenda_id,jenis'),
  ]);
  if (error) throw new Error(error.message);
  if (docError) throw new Error(docError.message);
  const docs = (documents ?? []) as DbDocument[];
  return (agendas ?? []).map((row: DbDocument) => {
    const proposal = docs.find((d) => d.id === row.proposal_document_id);
    const report = docs.find((d) => d.id === row.report_document_id);
    return {
      id: row.id,
      proposalDokumenId: Number(proposal?.legacy_id ?? 0),
      ...(report ? { laporanDokumenId: Number(report.legacy_id) } : {}),
      pengirim: row.pengirim,
      kegiatan: row.kegiatan,
      lokasi: row.lokasi ?? '',
      tanggalPelaksanaan: row.tanggal_pelaksanaan,
      waktuMulai: asTime(row.waktu_mulai),
      waktuSelesai: asTime(row.waktu_selesai),
      tahunAkademik: row.tahun_akademik,
      statusKegiatan: row.status_kegiatan,
      tanggalDibuat: row.tanggal_dibuat,
      tanggalDiperbarui: row.tanggal_diperbarui,
      terkunci: row.terkunci,
    };
  });
}

export async function uploadActivityDocument(file: File, ownerRole: 'bem' | 'bpm' | 'mpm', documentId: string): Promise<string> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  return uploadFile('activity-documents', `${ownerRole}/${documentId}/${Date.now()}-${safeName}`, file);
}

export async function createActivityDocument(payload: Record<string, unknown>): Promise<unknown> {
  requireSupabaseConfig();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error('Sesi login tidak ditemukan.');
  const { data, error } = await supabase.from('activity_documents').insert({ ...payload, created_by: auth.user.id }).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function resubmitActivityDocument(documentId: string, changes: Record<string, unknown>): Promise<unknown> {
  requireSupabaseConfig();
  const { data, error } = await supabase.from('activity_documents').update(changes).eq('id', documentId).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function reviewActivityDocument(documentId: string, decision: 'Diteruskan' | 'Revisi' | 'Disetujui' | 'Ditolak', note = ''): Promise<void> {
  requireSupabaseConfig();
  const { error } = await supabase.rpc('review_activity_document', { p_document_id: documentId, p_tindakan: decision, p_catatan: note });
  if (error) throw new Error(error.message);
}

export async function submitActivityReport(input: { agendaId: string; legacyId: number; kegiatan: string; lokasi: string; tahunAkademik: string; filePath: string; catatanTambahan?: string }): Promise<string> {
  requireSupabaseConfig();
  const { data, error } = await supabase.rpc('submit_activity_report', {
    p_agenda_id: input.agendaId, p_legacy_id: input.legacyId, p_kegiatan: input.kegiatan, p_lokasi: input.lokasi,
    p_tahun_akademik: input.tahunAkademik, p_file_path: input.filePath,
    p_catatan_tambahan: input.catatanTambahan ?? null,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

export async function updateActivityAgendaStatus(agendaId: string, status: 'Belum Selesai' | 'Selesai'): Promise<void> {
  requireSupabaseConfig();
  const { error } = await supabase.rpc('update_activity_agenda_status', { p_agenda_id: agendaId, p_status: status });
  if (error) throw new Error(error.message);
}

async function uuidForLegacyId(legacyId: number): Promise<string> {
  const { data, error } = await supabase.from('activity_documents').select('id').eq('legacy_id', legacyId).single();
  if (error || !data) throw new Error(error?.message ?? 'Dokumen tidak ditemukan di database.');
  return data.id;
}

export async function createProposalDocument(doc: DokumenItem, file: File): Promise<void> {
  requireSupabaseConfig();
  const documentId = String(doc.id);
  const path = await uploadActivityDocument(file, doc.pengirim.toLowerCase() as 'bem' | 'bpm' | 'mpm', documentId);
  await createActivityDocument({
    legacy_id: doc.id, pengirim: doc.pengirim, kegiatan: doc.kegiatan, lokasi: doc.lokasi,
    tanggal_pelaksanaan: doc.tanggalPelaksanaan || null, waktu_mulai: doc.waktuMulai || null,
    waktu_selesai: doc.waktuSelesai || null, jenis: 'Proposal', tahun_akademik: doc.tahunAkademik,
    tanggal_pengajuan: new Date().toISOString(), jalur_pengajuan: doc.jalurPengajuan,
    status_mpm: doc.statusMPM, status_biro: doc.statusBiro, file_path: path,
    versi_aktif: 1, catatan_tambahan: doc.catatanTambahan ?? null,
  });
}

export async function reviseActivityDocument(doc: DokumenItem, file: File): Promise<void> {
  requireSupabaseConfig();
  const uuid = await uuidForLegacyId(doc.id);
  const path = await uploadActivityDocument(file, doc.pengirim.toLowerCase() as 'bem' | 'bpm' | 'mpm', `${doc.id}-v${doc.versiAktif}`);
  const { error } = await supabase.from('activity_documents').update({
    file_path: path, versi_aktif: doc.versiAktif, tanggal_pengajuan: new Date().toISOString(),
    jalur_pengajuan: doc.jalurPengajuan, status_mpm: doc.statusMPM, status_biro: doc.statusBiro,
    // Catatan pemeriksaan melekat pada versi sebelumnya dan tersimpan di
    // document_reviews. Versi baru memulai pemeriksaan dengan catatan kosong.
    catatan_mpm: null, catatan_biro: null,
    keterangan_revisi: doc.keteranganRevisi ?? null,
  }).eq('id', uuid);
  if (error) throw new Error(error.message);
}

export async function submitProposalOrReport(doc: DokumenItem, file: File, agendaId?: string): Promise<void> {
  if (doc.dokumen === 'Proposal') return createProposalDocument(doc, file);
  if (!agendaId) throw new Error('Agenda untuk laporan belum dipilih.');
  const path = await uploadActivityDocument(file, doc.pengirim.toLowerCase() as 'bem' | 'bpm' | 'mpm', String(doc.id));
  await submitActivityReport({ agendaId, legacyId: doc.id, kegiatan: doc.kegiatan, lokasi: doc.lokasi, tahunAkademik: doc.tahunAkademik, filePath: path, catatanTambahan: doc.catatanTambahan });
}

export async function updateDocumentFromReview(doc: DokumenItem, decision: 'Diteruskan' | 'Revisi' | 'Disetujui' | 'Ditolak', note = ''): Promise<void> {
  const uuid = await uuidForLegacyId(doc.id);
  await reviewActivityDocument(uuid, decision, note);
}

export async function updateDocumentAgendaStatus(agendaId: string, status: 'Belum Selesai' | 'Selesai'): Promise<void> {
  await updateActivityAgendaStatus(agendaId, status);
}

export function toBackendDocumentPayload(document: DokumenItem, filePath: string) {
  return {
    legacy_id: document.id, pengirim: document.pengirim, kegiatan: document.kegiatan,
    lokasi: document.lokasi, tanggal_pelaksanaan: document.tanggalPelaksanaan || null,
    waktu_mulai: document.waktuMulai || null, waktu_selesai: document.waktuSelesai || null,
    jenis: document.dokumen, tahun_akademik: document.tahunAkademik,
    tanggal_pengajuan: document.tanggalPengajuan, jalur_pengajuan: document.jalurPengajuan,
    status_mpm: document.statusMPM, status_biro: document.statusBiro,
    catatan_mpm: document.catatanMPM ?? null, catatan_biro: document.catatanBiro ?? null,
    keterangan_revisi: document.keteranganRevisi ?? null, file_path: filePath,
    versi_aktif: document.versiAktif, agenda_id: document.agendaId ?? null,
    terkunci: document.terkunci ?? false, tanggal_disetujui_biro: document.tanggalDisetujuiBiro ?? null,
    catatan_tambahan: document.catatanTambahan ?? null,
  };
}
