import type { AgendaKegiatan, DokumenItem, RolePengirim } from '../types/dokumen';
import type { ProfilBeasiswaItem, ProfilOrmawaItem } from '../types/profil';
import type { PengumumanItem } from '../types/pengumuman';
import { ambilSemuaAgenda, ambilSemuaDokumen } from './dokumenStorage';
import { ambilSemuaProfilBeasiswa, ambilSemuaProfilOrmawa } from './profilStorage';
import { ambilPengumumanPublik } from './pengumumanStorage';

export interface RingkasanBiroDashboard {
  profilBeasiswa: ProfilBeasiswaItem[];
  jumlahOrmawa: number;
  dokumenMenunggu: number;
  agendaAktif: number;
  dokumenTerbaru: DokumenItem[];
  totalDokumen: number;
  pengumumanPublik: PengumumanItem[];
}

export interface RingkasanOrmawaDashboard {
  totalAgenda: number;
  agendaBelumSelesai: number;
  totalDokumen: number;
  dokumenMenunggu: number;
  dokumenDisetujui: number;
  dokumenRevisi: number;
  dokumenDitolak: number;
  agenda: AgendaKegiatan[];
  dokumenTerbaru: DokumenItem[];
}

const cocokTahun = (tahun: string, pilihan: string) => !pilihan || tahun === pilihan;

export function ambilRingkasanBiroDashboard(tahunAkademik: string): RingkasanBiroDashboard {
  const dokumen = ambilSemuaDokumen().filter((item) => cocokTahun(item.tahunAkademik, tahunAkademik));
  const agenda = ambilSemuaAgenda().filter((item) => cocokTahun(item.tahunAkademik, tahunAkademik));
  const pengumumanPublik = ambilPengumumanPublik();
  return {
    profilBeasiswa: ambilSemuaProfilBeasiswa(),
    jumlahOrmawa: ambilSemuaProfilOrmawa().length,
    dokumenMenunggu: dokumen.filter((item) => item.statusBiro === 'Menunggu').length,
    agendaAktif: agenda.filter((item) => item.statusKegiatan === 'Belum Selesai').length,
    dokumenTerbaru: [...dokumen].sort((a, b) => b.tanggalPengajuan.localeCompare(a.tanggalPengajuan)).slice(0, 5),
    totalDokumen: dokumen.length,
    pengumumanPublik,
  };
}

export function ambilRingkasanOrmawaDashboard(
  role: RolePengirim,
  tahunAkademik: string,
): RingkasanOrmawaDashboard {
  const dokumen = ambilSemuaDokumen().filter((item) =>
    item.pengirim === role && cocokTahun(item.tahunAkademik, tahunAkademik),
  );
  const agenda = ambilSemuaAgenda().filter((item) =>
    item.pengirim === role && cocokTahun(item.tahunAkademik, tahunAkademik),
  );
  return {
    totalAgenda: agenda.length,
    agendaBelumSelesai: agenda.filter((item) => item.statusKegiatan === 'Belum Selesai').length,
    totalDokumen: dokumen.length,
    dokumenMenunggu: dokumen.filter((item) => item.statusBiro === 'Menunggu' || item.statusMPM === 'Menunggu').length,
    dokumenDisetujui: dokumen.filter((item) => item.statusBiro === 'Disetujui').length,
    dokumenRevisi: dokumen.filter((item) => item.statusBiro === 'Revisi' || item.statusMPM === 'Revisi').length,
    dokumenDitolak: dokumen.filter((item) => item.dokumen === 'Proposal' && item.statusBiro === 'Ditolak').length,
    agenda,
    dokumenTerbaru: [...dokumen].sort((a, b) => b.tanggalPengajuan.localeCompare(a.tanggalPengajuan)).slice(0, 5),
  };
}

export function ambilDataDashboardVisitor(): {
  beasiswa: ProfilBeasiswaItem[];
  ormawa: ProfilOrmawaItem[];
  pengumuman: PengumumanItem[];
} {
  return {
    beasiswa: ambilSemuaProfilBeasiswa(),
    ormawa: ambilSemuaProfilOrmawa(),
    pengumuman: ambilPengumumanPublik(),
  };
}
