import { apiRequest } from './apiClient';
import { uploadFile } from './storageService';
import type { AgendaKegiatan, DokumenItem } from '../../types/dokumen';

export const listActivityDocuments = () => apiRequest<DokumenItem[]>('/documents');

export const listActivityAgendas = () => apiRequest<AgendaKegiatan[]>('/documents/agendas');

export async function uploadActivityDocument(
  file: File,
  ownerRole: 'bem' | 'bpm' | 'mpm' | 'ukm',
  documentId: string,
): Promise<string> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  return uploadFile('activity-documents', `${ownerRole}/${documentId}/${Date.now()}-${safeName}`, file);
}

export async function createProposalDocument(doc: DokumenItem, file: File): Promise<void> {
  const path = await uploadActivityDocument(
    file,
    doc.pengirim.toLowerCase() as 'bem' | 'bpm' | 'mpm' | 'ukm',
    String(doc.id),
  );
  await apiRequest('/documents', {
    method: 'POST',
    body: JSON.stringify({
      legacy_id: doc.id,
      pengirim: doc.pengirim,
      kegiatan: doc.kegiatan,
      lokasi: doc.lokasi,
      tanggal_pelaksanaan: doc.tanggalPelaksanaan || null,
      waktu_mulai: doc.waktuMulai || null,
      waktu_selesai: doc.waktuSelesai || null,
      jenis: 'Proposal',
      tahun_akademik: doc.tahunAkademik,
      tanggal_pengajuan: new Date().toISOString(),
      jalur_pengajuan: 'LANGSUNG_BIRO',
      status_mpm: 'Tidak Diperlukan',
      status_biro: doc.statusBiro === 'Belum Dikirim' ? 'Menunggu' : doc.statusBiro,
      file_path: path,
      versi_aktif: 1,
      catatan_tambahan: doc.catatanTambahan ?? null,
    }),
  });
}

export async function reviseActivityDocument(doc: DokumenItem, file: File): Promise<void> {
  const path = await uploadActivityDocument(
    file,
    doc.pengirim.toLowerCase() as 'bem' | 'bpm' | 'mpm' | 'ukm',
    `${doc.id}-v${doc.versiAktif}`,
  );
  await apiRequest(`/documents/${doc.id}/resubmit`, {
    method: 'PATCH',
    body: JSON.stringify({
      file_path: path,
      versi_aktif: doc.versiAktif,
      tanggal_pengajuan: new Date().toISOString(),
      jalur_pengajuan: doc.jalurPengajuan,
      status_mpm: doc.statusMPM,
      status_biro: doc.statusBiro,
      catatan_mpm: null,
      catatan_biro: null,
      keterangan_revisi: doc.keteranganRevisi ?? null,
    }),
  });
}

export async function submitProposalOrReport(
  doc: DokumenItem,
  file: File,
  agendaId?: string,
): Promise<void> {
  if (doc.dokumen === 'Proposal') return createProposalDocument(doc, file);
  if (!agendaId) throw new Error('Agenda untuk laporan belum dipilih.');
  const path = await uploadActivityDocument(
    file,
    doc.pengirim.toLowerCase() as 'bem' | 'bpm' | 'mpm' | 'ukm',
    String(doc.id),
  );
  await apiRequest('/documents/reports', {
    method: 'POST',
    body: JSON.stringify({
      agendaId,
      legacyId: doc.id,
      kegiatan: doc.kegiatan,
      lokasi: doc.lokasi,
      tahunAkademik: doc.tahunAkademik,
      filePath: path,
      catatanTambahan: doc.catatanTambahan,
    }),
  });
}

export const updateDocumentFromReview = (
  doc: DokumenItem,
  decision: 'Diteruskan' | 'Revisi' | 'Disetujui' | 'Ditolak',
  note = '',
) =>
  apiRequest<void>('/documents/review-legacy', {
    method: 'POST',
    body: JSON.stringify({ doc, decision, note }),
  });

export const updateDocumentAgendaStatus = (
  agendaId: string,
  status: 'Belum Selesai' | 'Selesai',
) =>
  apiRequest<void>(`/documents/agendas/${agendaId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });