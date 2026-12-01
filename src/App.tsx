import { useEffect, useState, type ReactNode } from 'react';
import { getActiveSession, type ActiveRole } from './utils/authStorage';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';

// ================= AUTH =================
import LoginAdmin from './pages/biro/LoginAdmin';
import { BuatAkunBiro } from './pages/biro/BuatAkunBiro';
import LoginOrmawa from './pages/adminOrmawa/LoginOrmawa';
import { BuatAkun } from './pages/adminOrmawa/BuatAkun';
import LoginSuperAdmin from './pages/superAdmin/LoginSuperAdmin';

// ================= HALAMAN VISITOR =================
import Beranda from './pages/visitor/Beranda';
import Beasiswa from './pages/visitor/Beasiswa';
import ProfilBeasiswa from './pages/visitor/ProfilBeasiswa';
import Ormawa from './pages/visitor/Ormawa';
import ProfilOrmawa from './pages/visitor/ProfilOrmawa';
import KegiatanAgenda from './pages/visitor/Pengumuman';
import DetailKegiatanVisitor from './pages/visitor/DetailKegiatan';

// ================= HALAMAN SUPER ADMIN =================
import DashboardSuperAdmin from './pages/superAdmin/DashboardSuperAdmin';

// ================= HALAMAN BIRO KEMAHASISWAAN =================
import DashboardAdmin from './pages/biro/DashboardAdmin';
import DataPenerima from './pages/biro/DataBeasiswa/DataPenerima';
import DataCalonPenerima from './pages/biro/DataBeasiswa/DataCalonPenerima';
import DataAnggotaOrmawaBiro from './pages/biro/DataOrmawa';
import StrukturKepengurusanAdmin from './pages/biro/StrukturKepengurusanAdmin';
import ProposalLaporan from './pages/biro/ProposalLaporan';
import PengumpulanBiro from './pages/biro/Pengumpulan';
import RekapBeasiswa from './pages/biro/Rekapitulasi/Beasiswa';
import RekapOrmawa from './pages/biro/Rekapitulasi/Ormawa';
import EditProfil from './pages/biro/EditProfil';
import KelolaProfil from './pages/biro/KelolaProfil';
import PengumumanBiro from './pages/biro/Pengumuman';
import AgendaKegiatanBiro from './pages/biro/AgendaKegiatan';

// ================= HALAMAN ADMIN ORMAWA =================
import DashboardOrmawa from './pages/adminOrmawa/DashboardOrmawa';
import DataAnggotaOrmawa from './pages/adminOrmawa/DataOrmawa';
import PengumumanOrmawa from './pages/adminOrmawa/PengumumanOrmawa';
import ProposalLaporanKegiatan from './pages/adminOrmawa/ProposalLaporanKegiatan';
import AgendaKegiatanOrmawa from './pages/adminOrmawa/AgendaKegiatanOrmawa';
import PengumpulanLaporanOrmawa from './pages/adminOrmawa/PengumpulanKegiatan';
import LaporanKegiatanOrmawa from './pages/adminOrmawa/LaporanKegiatan';
import DetailKegiatanAdmin from './pages/adminOrmawa/DetailKegiatan';
import RevisiDokumenOrmawa from './pages/adminOrmawa/RevisiDokumen';
import StrukturKepengurusanOrmawa from './pages/adminOrmawa/StrukturKepengurusanOrmawa';
import EditProfilOrmawa from './pages/adminOrmawa/EditProfil';
import ProfilOrganisasi from './pages/adminOrmawa/ProfilOrganisasi';

// ================= HALAMAN AKUN MPM =================
import MPMPengumpulanLaporan from './pages/adminOrmawa/MPMPengumpulanLaporan';

type OrmawaRole = 'bem' | 'bpm' | 'mpm';

/** Menjaga status guard tetap sinkron ketika sesi berubah dari tab browser lain. */
const useActiveRole = (): ActiveRole | null => {
  const [activeRole, setActiveRole] = useState<ActiveRole | null>(
    () => getActiveSession()?.role ?? null,
  );

  useEffect(() => {
    const syncSession = () => setActiveRole(getActiveSession()?.role ?? null);
    window.addEventListener('storage', syncSession);
    window.addEventListener('focus', syncSession);
    document.addEventListener('visibilitychange', syncSession);
    return () => {
      window.removeEventListener('storage', syncSession);
      window.removeEventListener('focus', syncSession);
      document.removeEventListener('visibilitychange', syncSession);
    };
  }, []);

  return activeRole;
};

const RoleGuard = ({
  role,
  children,
}: {
  role: OrmawaRole;
  children: ReactNode;
}) => {
  const activeRole = useActiveRole();
  if (activeRole !== role) {
    return <Navigate to="/ormawa/login" replace />;
  }
  return <>{children}</>;
};

const BiroGuard = ({ children }: { children: ReactNode }) => {
  const activeRole = useActiveRole();
  if (activeRole !== 'biro') {
    return <Navigate to="/biro/login" replace />;
  }
  return <>{children}</>;
};

const SuperAdminGuard = ({ children }: { children: ReactNode }) => {
  const activeRole = useActiveRole();
  if (activeRole !== 'superadmin') {
    return <Navigate to="/superadmin/login" replace />;
  }
  return <>{children}</>;
};

/** Rute lama /ormawa/* hanya menjadi alias dan selalu diarahkan ke rute role aktif. */
const AnyOrmawaGuard = ({ children }: { children: ReactNode }) => {
  void children;
  const activeRole = useActiveRole();
  const location = useLocation();
  if (!activeRole || activeRole === 'biro' || activeRole === 'superadmin') {
    return <Navigate to="/ormawa/login" replace />;
  }
  const legacyPath = location.pathname.replace(/^\/ormawa/, '');
  const destinationPath = legacyPath === '/data-ormawa'
    ? (activeRole === 'bem' ? '/data-anggota-bem' : activeRole === 'bpm' ? '/data-anggota-bpm' : '/data-anggota-mpm')
    : legacyPath;
  const destination = `/${activeRole}${destinationPath}`;
  return <Navigate to={destination} replace />;
};

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* ================= HALAMAN VISITOR ================= */}
        <Route path="/" element={<Beranda />} />
        <Route path="/beasiswa" element={<Beasiswa />} />
        <Route path="/beasiswa/detail" element={<ProfilBeasiswa />} />
        <Route path="/ormawa" element={<Ormawa />} />
        <Route path="/ormawa/profil" element={<ProfilOrmawa />} />

        {/* Rute Kegiatan & Agenda Visitor */}
        <Route path="/kegiatan-agenda" element={<KegiatanAgenda />} />
        <Route path="/kegiatan-agenda/detail" element={<DetailKegiatanVisitor />} />

        {/* Redirect kompatibilitas path lama */}
        <Route path="/berita-kegiatan" element={<Navigate to="/kegiatan-agenda" replace />} />
        <Route path="/berita" element={<Navigate to="/kegiatan-agenda" replace />} />

        {/* ================= AUTH ROUTES ================= */}
        <Route path="/biro/login" element={<LoginAdmin />} />
        <Route path="/biro/buat-akun" element={<BuatAkunBiro />} />
        <Route path="/ormawa/login" element={<LoginOrmawa />} />
        <Route path="/ormawa/buat-akun" element={<BuatAkun />} />
        <Route path="/superadmin/login" element={<LoginSuperAdmin />} />

        {/* ================= HAK AKSES: SUPER ADMIN ================= */}
        <Route path="/superadmin" element={<Navigate to="/superadmin/dashboard" replace />} />
        <Route path="/superadmin/dashboard" element={<SuperAdminGuard><DashboardSuperAdmin /></SuperAdminGuard>} />

        {/* ================= HAK AKSES: BIRO KEMAHASISWAAN ================= */}
        <Route path="/biro/dashboard" element={<BiroGuard><DashboardAdmin /></BiroGuard>} />
        <Route path="/biro/beasiswa" element={<BiroGuard><Navigate to="/biro/beasiswa/penerima" replace /></BiroGuard>} />
        <Route path="/biro/beasiswa/penerima" element={<BiroGuard><DataPenerima /></BiroGuard>} />
        <Route path="/biro/beasiswa/calon" element={<BiroGuard><DataCalonPenerima /></BiroGuard>} />

        <Route path="/biro/ormawa" element={<BiroGuard><DataAnggotaOrmawaBiro /></BiroGuard>} />
        <Route path="/biro/struktur" element={<BiroGuard><StrukturKepengurusanAdmin /></BiroGuard>} />
        <Route path="/biro/proposal" element={<BiroGuard><ProposalLaporan /></BiroGuard>} />
        <Route path="/biro/agenda-kegiatan" element={<BiroGuard><AgendaKegiatanBiro /></BiroGuard>} />
        <Route path="/biro/pengumpulan" element={<BiroGuard><PengumpulanBiro /></BiroGuard>} />
        <Route path="/biro/rekapitulasi" element={<BiroGuard><Navigate to="/biro/rekapitulasi/beasiswa" replace /></BiroGuard>} />
        <Route path="/biro/rekapitulasi/beasiswa" element={<BiroGuard><RekapBeasiswa /></BiroGuard>} />
        <Route path="/biro/rekapitulasi/ormawa" element={<BiroGuard><RekapOrmawa /></BiroGuard>} />
        <Route path="/biro/pengumuman" element={<BiroGuard><PengumumanBiro /></BiroGuard>} />
        <Route path="/biro/edit-profil" element={<BiroGuard><EditProfil /></BiroGuard>} />
        <Route path="/biro/kelola-profil" element={<BiroGuard><KelolaProfil /></BiroGuard>} />

        {/* ================= HAK AKSES: BEM ================= */}
        <Route path="/bem" element={<Navigate to="/bem/dashboard" replace />} />
        <Route path="/bem/dashboard" element={<RoleGuard role="bem"><DashboardOrmawa /></RoleGuard>} />
        <Route path="/bem/data-anggota-bem" element={<RoleGuard role="bem"><DataAnggotaOrmawa /></RoleGuard>} />
        <Route path="/bem/pengumuman" element={<RoleGuard role="bem"><PengumumanOrmawa /></RoleGuard>} />
        <Route path="/bem/agenda-kegiatan" element={<RoleGuard role="bem"><AgendaKegiatanOrmawa /></RoleGuard>} />
        <Route path="/bem/proposal" element={<RoleGuard role="bem"><ProposalLaporanKegiatan /></RoleGuard>} />
        <Route path="/bem/pengumpulan" element={<RoleGuard role="bem"><PengumpulanLaporanOrmawa /></RoleGuard>} />
        <Route path="/bem/pengumpulan-laporan" element={<RoleGuard role="bem"><PengumpulanLaporanOrmawa /></RoleGuard>} />
        <Route path="/bem/pengumpulan-kegiatan" element={<RoleGuard role="bem"><PengumpulanLaporanOrmawa /></RoleGuard>} />
        <Route path="/bem/laporan-kegiatan" element={<RoleGuard role="bem"><LaporanKegiatanOrmawa /></RoleGuard>} />
        <Route path="/bem/detail-kegiatan" element={<RoleGuard role="bem"><DetailKegiatanAdmin /></RoleGuard>} />
        <Route path="/bem/revisi" element={<RoleGuard role="bem"><RevisiDokumenOrmawa /></RoleGuard>} />
        <Route path="/bem/struktur" element={<RoleGuard role="bem"><StrukturKepengurusanOrmawa /></RoleGuard>} />
        <Route path="/bem/edit-profil" element={<RoleGuard role="bem"><EditProfilOrmawa /></RoleGuard>} />
        <Route path="/bem/profil-organisasi" element={<RoleGuard role="bem"><ProfilOrganisasi /></RoleGuard>} />

        {/* ================= HAK AKSES: BPM ================= */}
        <Route path="/bpm" element={<Navigate to="/bpm/dashboard" replace />} />
        <Route path="/bpm/dashboard" element={<RoleGuard role="bpm"><DashboardOrmawa /></RoleGuard>} />
        <Route path="/bpm/data-anggota-bpm" element={<RoleGuard role="bpm"><DataAnggotaOrmawa /></RoleGuard>} />
        <Route path="/bpm/pengumuman" element={<RoleGuard role="bpm"><PengumumanOrmawa /></RoleGuard>} />
        <Route path="/bpm/agenda-kegiatan" element={<RoleGuard role="bpm"><AgendaKegiatanOrmawa /></RoleGuard>} />
        <Route path="/bpm/proposal" element={<RoleGuard role="bpm"><ProposalLaporanKegiatan /></RoleGuard>} />
        <Route path="/bpm/pengumpulan" element={<RoleGuard role="bpm"><PengumpulanLaporanOrmawa /></RoleGuard>} />
        <Route path="/bpm/pengumpulan-laporan" element={<RoleGuard role="bpm"><PengumpulanLaporanOrmawa /></RoleGuard>} />
        <Route path="/bpm/pengumpulan-kegiatan" element={<RoleGuard role="bpm"><PengumpulanLaporanOrmawa /></RoleGuard>} />
        <Route path="/bpm/laporan-kegiatan" element={<RoleGuard role="bpm"><LaporanKegiatanOrmawa /></RoleGuard>} />
        <Route path="/bpm/detail-kegiatan" element={<RoleGuard role="bpm"><DetailKegiatanAdmin /></RoleGuard>} />
        <Route path="/bpm/revisi" element={<RoleGuard role="bpm"><RevisiDokumenOrmawa /></RoleGuard>} />
        <Route path="/bpm/struktur" element={<RoleGuard role="bpm"><StrukturKepengurusanOrmawa /></RoleGuard>} />
        <Route path="/bpm/edit-profil" element={<RoleGuard role="bpm"><EditProfilOrmawa /></RoleGuard>} />
        <Route path="/bpm/profil-organisasi" element={<RoleGuard role="bpm"><ProfilOrganisasi /></RoleGuard>} />

        {/* ================= HAK AKSES: ADMIN ORMAWA (KOMPATIBILITAS) ================= */}
        <Route path="/ormawa/dashboard" element={<AnyOrmawaGuard><DashboardOrmawa /></AnyOrmawaGuard>} />
        <Route path="/ormawa/data-ormawa" element={<AnyOrmawaGuard><DataAnggotaOrmawa /></AnyOrmawaGuard>} />
        <Route path="/ormawa/pengumuman" element={<AnyOrmawaGuard><PengumumanOrmawa /></AnyOrmawaGuard>} />
        <Route path="/ormawa/agenda-kegiatan" element={<AnyOrmawaGuard><AgendaKegiatanOrmawa /></AnyOrmawaGuard>} />
        <Route path="/ormawa/proposal" element={<AnyOrmawaGuard><ProposalLaporanKegiatan /></AnyOrmawaGuard>} />
        <Route path="/ormawa/pengumpulan" element={<AnyOrmawaGuard><PengumpulanLaporanOrmawa /></AnyOrmawaGuard>} />
        <Route path="/ormawa/pengumpulan-laporan" element={<AnyOrmawaGuard><PengumpulanLaporanOrmawa /></AnyOrmawaGuard>} />
        <Route path="/ormawa/pengumpulan-kegiatan" element={<AnyOrmawaGuard><PengumpulanLaporanOrmawa /></AnyOrmawaGuard>} />
        <Route path="/ormawa/laporan-kegiatan" element={<AnyOrmawaGuard><LaporanKegiatanOrmawa /></AnyOrmawaGuard>} />
        <Route path="/ormawa/detail-kegiatan" element={<AnyOrmawaGuard><DetailKegiatanAdmin /></AnyOrmawaGuard>} />
        <Route path="/ormawa/revisi" element={<AnyOrmawaGuard><RevisiDokumenOrmawa /></AnyOrmawaGuard>} />
        <Route path="/ormawa/struktur" element={<AnyOrmawaGuard><StrukturKepengurusanOrmawa /></AnyOrmawaGuard>} />
        <Route path="/ormawa/edit-profil" element={<AnyOrmawaGuard><EditProfilOrmawa /></AnyOrmawaGuard>} />
        <Route path="/ormawa/profil-organisasi" element={<AnyOrmawaGuard><ProfilOrganisasi /></AnyOrmawaGuard>} />

        {/* ================= HAK AKSES: AKUN MPM ================= */}
        <Route path="/mpm" element={<Navigate to="/mpm/dashboard" replace />} />
        <Route path="/mpm/dashboard" element={<RoleGuard role="mpm"><DashboardOrmawa /></RoleGuard>} />
        <Route path="/mpm/data-anggota-mpm" element={<RoleGuard role="mpm"><DataAnggotaOrmawa /></RoleGuard>} />
        <Route path="/mpm/pengumuman" element={<RoleGuard role="mpm"><PengumumanOrmawa /></RoleGuard>} />
        <Route path="/mpm/agenda-kegiatan" element={<RoleGuard role="mpm"><AgendaKegiatanOrmawa /></RoleGuard>} />
        <Route path="/mpm/proposal" element={<RoleGuard role="mpm"><ProposalLaporanKegiatan /></RoleGuard>} />
        <Route path="/mpm/pengumpulan" element={<RoleGuard role="mpm"><PengumpulanLaporanOrmawa /></RoleGuard>} />
        <Route path="/mpm/pengumpulan-laporan" element={<RoleGuard role="mpm"><MPMPengumpulanLaporan /></RoleGuard>} />
        <Route path="/mpm/laporan-kegiatan" element={<RoleGuard role="mpm"><LaporanKegiatanOrmawa /></RoleGuard>} />
        <Route path="/mpm/detail-kegiatan" element={<RoleGuard role="mpm"><DetailKegiatanAdmin /></RoleGuard>} />
        <Route path="/mpm/struktur" element={<RoleGuard role="mpm"><StrukturKepengurusanOrmawa /></RoleGuard>} />
        <Route path="/mpm/revisi" element={<RoleGuard role="mpm"><RevisiDokumenOrmawa /></RoleGuard>} />
        <Route path="/mpm/edit-profil" element={<RoleGuard role="mpm"><EditProfilOrmawa /></RoleGuard>} />
        <Route path="/mpm/profil-organisasi" element={<RoleGuard role="mpm"><ProfilOrganisasi /></RoleGuard>} />

        {/* Fallback route */}
        <Route path="*" element={<Navigate to="/biro/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;