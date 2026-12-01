import type { AgendaKegiatan, DokumenItem, StatusBiro } from '../types/dokumen';

/**
 * Penyimpanan browser saat ini menjadi adapter sementara.
 * Untuk integrasi backend nanti, pemanggilan halaman dapat tetap menggunakan
 * fungsi-fungsi ini sementara implementasinya diganti menjadi HTTP/API.
 */
const STORAGE_KEY = 'sibeo_dokumen_bersama';
const AGENDA_STORAGE_KEY = 'sibeo_agenda_bersama';

const bacaArray = <T,>(key: string, label: string): T[] => {
  try {
    const data = localStorage.getItem(key);
    if (!data) return [];
    const hasil: unknown = JSON.parse(data);
    if (!Array.isArray(hasil)) {
      console.error(`Format penyimpanan ${label} tidak valid.`);
      return [];
    }
    return hasil as T[];
  } catch (error) {
    console.error(`Gagal mengambil data ${label}:`, error);
    return [];
  }
};

const tulisArray = <T,>(key: string, daftar: T[], label: string): void => {
  try {
    localStorage.setItem(key, JSON.stringify(daftar));
  } catch (error) {
    console.error(`Gagal menyimpan data ${label}:`, error);
    throw error;
  }
};

// ========================= DOKUMEN =========================

export const ambilSemuaDokumen = (): DokumenItem[] =>
  bacaArray<DokumenItem>(STORAGE_KEY, 'dokumen');

const simpanSemuaDokumen = (daftarDokumen: DokumenItem[]): void =>
  tulisArray(STORAGE_KEY, daftarDokumen, 'dokumen');

export const tambahDokumen = (dokumenBaru: DokumenItem): void => {
  if (dokumenBaru.dokumen === 'Proposal') {
    if (!dokumenBaru.tanggalPelaksanaan) throw new Error('Tanggal pelaksanaan wajib diisi.');
    if (!dokumenBaru.waktuMulai || !dokumenBaru.waktuSelesai) {
      throw new Error('Waktu mulai dan waktu selesai wajib diisi.');
    }
    if (dokumenBaru.waktuSelesai <= dokumenBaru.waktuMulai) {
      throw new Error('Waktu selesai harus setelah waktu mulai.');
    }
  }
  const daftarDokumen = ambilSemuaDokumen();
  if (daftarDokumen.some((item) => item.id === dokumenBaru.id)) {
    throw new Error(`Dokumen dengan ID ${dokumenBaru.id} sudah tersedia.`);
  }
  simpanSemuaDokumen([...daftarDokumen, dokumenBaru]);
};

/**
 * Memperbarui dokumen. Laporan yang telah disetujui Biro atau ditandai
 * terkunci tidak dapat dimodifikasi melalui fungsi penyimpanan umum ini.
 */
export const perbaruiDokumen = (dokumenDiperbarui: DokumenItem): void => {
  const daftarDokumen = ambilSemuaDokumen();
  const dokumenLama = daftarDokumen.find((item) => item.id === dokumenDiperbarui.id);

  if (!dokumenLama) {
    throw new Error(`Dokumen dengan ID ${dokumenDiperbarui.id} tidak ditemukan.`);
  }

  const keputusanBiroFinal =
    dokumenLama.statusBiro === 'Disetujui' || dokumenLama.statusBiro === 'Ditolak';

  if (keputusanBiroFinal) {
    throw new Error(
      `Keputusan Biro untuk dokumen ini sudah final (${dokumenLama.statusBiro}) dan tidak dapat diubah.`,
    );
  }

  if (
    dokumenLama.dokumen === 'Laporan' &&
    (dokumenLama.terkunci === true || dokumenLama.statusBiro === 'Disetujui')
  ) {
    throw new Error('Laporan telah disetujui Biro dan terkunci dari perubahan.');
  }

  if (dokumenDiperbarui.statusBiro !== dokumenLama.statusBiro) {
    const transisiMpmAwal =
      dokumenLama.statusBiro === 'Belum Dikirim' &&
      dokumenDiperbarui.statusBiro === 'Menunggu';
    const pengirimanVersiRevisi =
      dokumenLama.statusBiro === 'Revisi' &&
      dokumenDiperbarui.statusBiro === 'Menunggu' &&
      dokumenDiperbarui.versiAktif === dokumenLama.versiAktif + 1;
    const revisiMpmDikirimUlang =
      dokumenLama.statusBiro === 'Revisi' &&
      dokumenDiperbarui.statusBiro === 'Belum Dikirim' &&
      dokumenDiperbarui.versiAktif === dokumenLama.versiAktif + 1;

    if (!transisiMpmAwal && !pengirimanVersiRevisi && !revisiMpmDikirimUlang) {
      throw new Error('Perubahan status Biro hanya dapat dilakukan melalui alur pemeriksaan yang sah.');
    }
  }

  const hasil = daftarDokumen.map((item) =>
    item.id === dokumenDiperbarui.id ? dokumenDiperbarui : item
  );
  simpanSemuaDokumen(hasil);
};

/**
 * Menyimpan keputusan Biro hanya jika dokumen versi aktif masih berstatus Menunggu.
 * Keputusan Disetujui dan Ditolak bersifat final; revisi hanya dapat diperiksa
 * kembali setelah Ormawa mengirim versi baru yang mengembalikan status ke Menunggu.
 */
export const simpanKeputusanBiro = (
  dokumenDiperbarui: DokumenItem,
): void => {
  const daftarDokumen = ambilSemuaDokumen();
  const dokumenLama = daftarDokumen.find((item) => item.id === dokumenDiperbarui.id);

  if (!dokumenLama) {
    throw new Error(`Dokumen dengan ID ${dokumenDiperbarui.id} tidak ditemukan.`);
  }
  if (dokumenLama.statusBiro !== 'Menunggu') {
    throw new Error(
      dokumenLama.statusBiro === 'Disetujui' || dokumenLama.statusBiro === 'Ditolak'
        ? `Keputusan Biro sebelumnya adalah ${dokumenLama.statusBiro} dan bersifat final.`
        : 'Dokumen belum berada dalam antrean pemeriksaan Biro.',
    );
  }
  if (dokumenDiperbarui.versiAktif !== dokumenLama.versiAktif) {
    throw new Error('Versi dokumen berubah. Muat ulang data sebelum memberikan keputusan.');
  }

  const keputusan = dokumenDiperbarui.statusBiro as StatusBiro;
  const keputusanValid = dokumenLama.dokumen === 'Proposal'
    ? ['Disetujui', 'Revisi', 'Ditolak'].includes(keputusan)
    : ['Disetujui', 'Revisi'].includes(keputusan);
  if (!keputusanValid) {
    throw new Error('Keputusan tidak sesuai dengan jenis dokumen.');
  }

  const hasil = daftarDokumen.map((item) =>
    item.id === dokumenDiperbarui.id ? dokumenDiperbarui : item,
  );
  simpanSemuaDokumen(hasil);
};

// ========================= AGENDA KEGIATAN =========================

export const ambilSemuaAgenda = (): AgendaKegiatan[] =>
  bacaArray<AgendaKegiatan>(AGENDA_STORAGE_KEY, 'agenda');

const simpanSemuaAgenda = (daftarAgenda: AgendaKegiatan[]): void =>
  tulisArray(AGENDA_STORAGE_KEY, daftarAgenda, 'agenda');

export const tambahAgenda = (agendaBaru: AgendaKegiatan): void => {
  const daftarAgenda = ambilSemuaAgenda();
  if (daftarAgenda.some((item) => item.id === agendaBaru.id)) {
    throw new Error(`Agenda dengan ID ${agendaBaru.id} sudah tersedia.`);
  }
  if (daftarAgenda.some((item) => item.proposalDokumenId === agendaBaru.proposalDokumenId)) {
    throw new Error('Proposal tersebut sudah memiliki agenda.');
  }
  simpanSemuaAgenda([...daftarAgenda, agendaBaru]);
};

export const perbaruiAgenda = (agendaDiperbarui: AgendaKegiatan): void => {
  const daftarAgenda = ambilSemuaAgenda();
  const agendaLama = daftarAgenda.find((item) => item.id === agendaDiperbarui.id);
  if (!agendaLama) {
    throw new Error(`Agenda dengan ID ${agendaDiperbarui.id} tidak ditemukan.`);
  }

  const semuaDokumen = ambilSemuaDokumen();
  const laporanTerkunci = agendaLama.laporanDokumenId !== undefined &&
    semuaDokumen.some((item) =>
      item.id === agendaLama.laporanDokumenId &&
      item.dokumen === 'Laporan' &&
      (item.terkunci === true || item.statusBiro === 'Disetujui')
    );

  if (agendaLama.terkunci || laporanTerkunci) {
    throw new Error('Agenda telah dikunci setelah laporan disetujui Biro.');
  }

  if (agendaLama.statusKegiatan === 'Selesai' && agendaDiperbarui.statusKegiatan !== 'Selesai') {
    throw new Error('Status kegiatan yang sudah Selesai tidak dapat dikembalikan.');
  }

  const hasil = daftarAgenda.map((item) =>
    item.id === agendaDiperbarui.id ? agendaDiperbarui : item
  );
  simpanSemuaAgenda(hasil);
};

/**
 * Membuat agenda dari proposal yang sudah disetujui Biro.
 * Idempotent: pemanggilan berulang untuk proposal yang sama mengembalikan
 * agenda yang sudah ada, bukan membuat agenda duplikat.
 */
export const buatAgendaDariProposal = (proposal: DokumenItem): AgendaKegiatan => {
  if (proposal.dokumen !== 'Proposal') {
    throw new Error('Hanya dokumen Proposal yang dapat membentuk agenda.');
  }
  if (proposal.statusBiro !== 'Disetujui') {
    throw new Error('Proposal harus disetujui Biro sebelum menjadi agenda.');
  }

  const daftarAgenda = ambilSemuaAgenda();
  const agendaSudahAda = daftarAgenda.find(
    (item) => item.proposalDokumenId === proposal.id
  );
  if (agendaSudahAda) {
    if (proposal.agendaId !== agendaSudahAda.id) {
      simpanSemuaDokumen(ambilSemuaDokumen().map((item) =>
        item.id === proposal.id ? { ...item, agendaId: agendaSudahAda.id } : item
      ));
    }
    return agendaSudahAda;
  }

  const sekarang = new Date().toISOString();
  const agendaBaru: AgendaKegiatan = {
    id: `agenda-${proposal.id}`,
    proposalDokumenId: proposal.id,
    pengirim: proposal.pengirim,
    kegiatan: proposal.kegiatan,
    lokasi: proposal.lokasi,
    tanggalPelaksanaan: proposal.tanggalPelaksanaan,
    waktuMulai: proposal.waktuMulai,
    waktuSelesai: proposal.waktuSelesai,
    tahunAkademik: proposal.tahunAkademik,
    statusKegiatan: 'Belum Selesai',
    tanggalDibuat: sekarang,
    tanggalDiperbarui: sekarang,
    terkunci: false,
  };

  tambahAgenda(agendaBaru);
  simpanSemuaDokumen(ambilSemuaDokumen().map((item) =>
    item.id === proposal.id ? { ...item, agendaId: agendaBaru.id } : item
  ));
  return agendaBaru;
};

/**
 * Menambahkan laporan dan menghubungkannya ke agenda dalam satu alur validasi.
 * Ini mencegah laporan yatim ketika agenda tidak lagi memenuhi syarat atau
 * sudah lebih dahulu memiliki laporan.
 */
export const tambahLaporanUntukAgenda = (
  agendaId: string,
  laporanBaru: DokumenItem
): AgendaKegiatan => {
  if (laporanBaru.dokumen !== 'Laporan') {
    throw new Error('Dokumen yang dihubungkan ke agenda harus berupa Laporan.');
  }

  const daftarAgenda = ambilSemuaAgenda();
  const agenda = daftarAgenda.find((item) => item.id === agendaId);
  if (!agenda) throw new Error('Agenda yang dipilih tidak ditemukan.');
  if (agenda.statusKegiatan !== 'Selesai') {
    throw new Error('Laporan hanya dapat dikirim untuk kegiatan yang sudah selesai.');
  }
  if (agenda.terkunci) throw new Error('Agenda sudah dikunci.');
  if (agenda.pengirim !== laporanBaru.pengirim) {
    throw new Error('Laporan hanya dapat dikirim oleh Ormawa pemilik agenda.');
  }
  if (agenda.laporanDokumenId !== undefined) {
    throw new Error('Agenda tersebut sudah memiliki dokumen laporan. Gunakan proses revisi laporan yang sama.');
  }

  const daftarDokumen = ambilSemuaDokumen();
  if (daftarDokumen.some((item) => item.id === laporanBaru.id)) {
    throw new Error(`Dokumen dengan ID ${laporanBaru.id} sudah tersedia.`);
  }
  if (laporanBaru.agendaId && laporanBaru.agendaId !== agendaId) {
    throw new Error('Laporan sudah terhubung dengan agenda lain.');
  }

  const sekarang = new Date().toISOString();
  const laporanTerkait = { ...laporanBaru, agendaId };
  const agendaDiperbarui: AgendaKegiatan = {
    ...agenda,
    laporanDokumenId: laporanBaru.id,
    tanggalDiperbarui: sekarang,
  };

  // Simpan dokumen lebih dahulu. Jika penyimpanan agenda gagal, pulihkan
  // daftar dokumen agar tidak meninggalkan laporan tanpa relasi agenda.
  simpanSemuaDokumen([...daftarDokumen, laporanTerkait]);
  try {
    simpanSemuaAgenda(daftarAgenda.map((item) =>
      item.id === agendaId ? agendaDiperbarui : item
    ));
  } catch (error) {
    simpanSemuaDokumen(daftarDokumen);
    throw error;
  }

  return agendaDiperbarui;
};

/** Mengunci agenda setelah laporan terkait disetujui Biro. */
export const kunciAgendaSetelahLaporanDisetujui = (agendaId: string): void => {
  const daftarAgenda = ambilSemuaAgenda();
  const agenda = daftarAgenda.find((item) => item.id === agendaId);
  if (!agenda) throw new Error('Agenda tidak ditemukan.');
  if (agenda.laporanDokumenId === undefined) {
    throw new Error('Agenda belum memiliki laporan yang terhubung.');
  }

  const laporan = ambilSemuaDokumen().find((item) => item.id === agenda.laporanDokumenId);
  if (!laporan || laporan.dokumen !== 'Laporan' || laporan.statusBiro !== 'Disetujui') {
    throw new Error('Agenda hanya dapat dikunci setelah laporan disetujui Biro.');
  }

  // Tandai dokumen laporan dan agenda sebagai terkunci.
  simpanSemuaDokumen(ambilSemuaDokumen().map((item) =>
    item.id === laporan.id ? { ...item, terkunci: true } : item
  ));
  simpanSemuaAgenda(daftarAgenda.map((item) => item.id === agendaId
    ? { ...item, terkunci: true, tanggalDiperbarui: new Date().toISOString() }
    : item
  ));
};
