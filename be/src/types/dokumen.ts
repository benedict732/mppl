export type RolePengirim = 'BEM' | 'BPM' | 'MPM';

export type JalurPengajuan = 'MELALUI_MPM' | 'LANGSUNG_BIRO';

export type StatusMPM =
  | 'Belum Diperiksa'
  | 'Menunggu'
  | 'Diteruskan'
  | 'Revisi'
  | 'Tidak Diperlukan';

export type StatusBiro =
  | 'Belum Dikirim'
  | 'Menunggu'
  | 'Disetujui'
  | 'Revisi'
  | 'Ditolak';

/** Keputusan yang sah untuk proposal ketika diperiksa Biro. */
export type KeputusanProposalBiro = 'Disetujui' | 'Revisi' | 'Ditolak';

/** Laporan pertanggungjawaban tidak dapat ditolak; hanya disetujui atau direvisi. */
export type KeputusanLaporanBiro = 'Disetujui' | 'Revisi';

export type StatusKegiatan = 'Belum Selesai' | 'Selesai';
export type JenisDokumen = 'Proposal' | 'Laporan';

export interface RiwayatVersi {
  versi: number;
  tanggalKirim: string;
  namaFile: string;
  statusMPM: StatusMPM;
  statusBiro: StatusBiro;
  catatanMPM?: string;
  catatanBiro?: string;
}

export interface RiwayatPemeriksaan {
  id: number;
  pemeriksa: 'MPM' | 'Biro';
  tindakan: 'Diteruskan' | 'Revisi' | 'Disetujui' | 'Ditolak';
  tanggal: string;
  catatan?: string;
  versiDokumen: number;
}

export interface DokumenItem {
  id: number;
  pengirim: RolePengirim;
  kegiatan: string;
  lokasi: string;
  tanggalPelaksanaan: string;
  waktuMulai?: string;
  waktuSelesai?: string;
  dokumen: JenisDokumen;
  tahunAkademik: string;
  /** Foreign-key reference to academic_periods; display label remains tahunAkademik. */
  periodId?: string;
  tanggalPengajuan: string;

  jalurPengajuan: JalurPengajuan;
  statusMPM: StatusMPM;
  statusBiro: StatusBiro;

  catatanMPM?: string;
  catatanBiro?: string;
  keteranganRevisi?: string;

  fileUrl: string;
  versiAktif: number;
  riwayatVersi: RiwayatVersi[];
  riwayatPemeriksaan: RiwayatPemeriksaan[];

  /** Relasi ke agenda: dipakai oleh proposal maupun laporan. */
  agendaId?: string;
  /** Properti opsional menjaga kompatibilitas dengan data localStorage lama. */
  terkunci?: boolean;
  tanggalDisetujuiBiro?: string;
  catatanTambahan?: string;
}

/**
 * Data agenda yang terbentuk setelah proposal disetujui Biro.
 * agendaId stabil dan menjadi penghubung proposal serta laporan.
 */
export interface AgendaKegiatan {
  id: string;
  proposalDokumenId: number;
  laporanDokumenId?: number;
  pengirim: RolePengirim;
  kegiatan: string;
  lokasi: string;
  tanggalPelaksanaan: string;
  waktuMulai?: string;
  waktuSelesai?: string;
  tahunAkademik: string;
  /** Foreign-key reference to academic_periods; display label remains tahunAkademik. */
  periodId?: string;
  statusKegiatan: StatusKegiatan;
  tanggalDibuat: string;
  tanggalDiperbarui: string;
  /** Agenda dikunci setelah laporan pertanggungjawabannya disetujui Biro. */
  terkunci: boolean;
}
