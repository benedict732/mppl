import { useEffect, useState, type ReactNode } from 'react';
import { endSession, getActiveSession, startSession, type ActiveRole } from './utils/authStorage';
import { getAccessToken } from './services/backend/apiClient';
import { getAuthenticatedProfile } from './services/backend/authService';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';

// ================= AUTH =================
import LoginAdmin from './pages/biro/LoginAdmin';
import { BuatAkunBiro } from './pages/biro/BuatAkunBiro';
import { LupaPasswordBiro } from './pages/biro/LupaPasswordBiro';
import LoginOrmawa from './pages/adminOrmawa/LoginOrmawa';
import { BuatAkun } from './pages/adminOrmawa/BuatAkun';
import { LupaPasswordOrmawa } from './pages/adminOrmawa/LupaPasswordOrmawa';
import LoginSuperAdmin from './pages/superAdmin/LoginSuperAdmin';
import ResetPassword from './pages/auth/ResetPassword';

// ================= HALAMAN VISITOR =================
import Beranda from './pages/visitor/Beranda';
import Beasiswa from './pages/visitor/Beasiswa';
import ProfilBeasiswa from './pages/visitor/ProfilBeasiswa';
import Ormawa from './pages/visitor/Ormawa';
import ProfilOrmawa from './pages/visitor/ProfilOrmawa';
import KegiatanAgenda from './pages/visitor/Pengumuman';
import DetailKegiatan from './pages/visitor/DetailKegiatan';

// ================= HALAMAN SUPER ADMIN =================
import DashboardSuperAdmin from './pages/superAdmin/DashboardSuperAdmin';
import ManajemenPeriode from './pages/superAdmin/ManajemenPeriode';

// ================= HALAMAN BIRO KEMAHASISWAAN =================
import DashboardAdmin from './pages/biro/DashboardAdmin';
import DataPenerima from './pages/biro/DataBeasiswa/DataPenerima';
import DataCalonPenerima from './pages/biro/DataBeasiswa/DataCalonPenerima';
import DataAnggotaOrmawaBiro from './pages/biro/DataOrmawa';
import StrukturKepengurusanAdmin from './pages/biro/StrukturKepengurusanAdmin';
import ProposalLaporan from './pages/biro/ProposalLaporan';
import Rekapitulasi from './pages/biro/Rekapitulasi';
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

import { TentangKami } from './pages/visitor/TentangKami';

type OrmawaRole = 'bem' | 'bpm' | 'mpm' | 'ukm';

/** Memvalidasi sesi tab ini saat aplikasi mendapat fokus kembali. */
const useActiveRole = (): ActiveRole | null => {
  const [activeRole, setActiveRole] = useState<ActiveRole | null>(
    () => getActiveSession()?.role ?? null,
  );

  useEffect(() => {
    let mounted = true;
    const syncAuthenticatedRole = async () => {
      if (!getAccessToken()) {
        if (mounted) {
          endSession();
          setActiveRole(null);
        }
        return;
      }
      const profile = await getAuthenticatedProfile();
      if (!mounted) return;
      if (!profile || profile.status !== 'aktif') {
        endSession();
        setActiveRole(null);
        return;
      }
      startSession(profile.role);
      setActiveRole(profile.role);
    };

    void syncAuthenticatedRole();
    const syncOnFocus = () => { void syncAuthenticatedRole(); };
    window.addEventListener('focus', syncOnFocus);
    return () => {
      mounted = false;
      window.removeEventListener('focus', syncOnFocus);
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
const AnyOrmawaGuard = () => {
  const activeRole = useActiveRole();
  const location = useLocation();
  if (!activeRole || activeRole === 'biro' || activeRole === 'superadmin') {
    return <Navigate to="/ormawa/login" replace />;
  }
  const legacyPath = location.pathname.replace(/^\/ormawa/, '');
  const destinationPath =
    legacyPath === '/data-ormawa'
      ? activeRole === 'bem'
        ? '/data-anggota-bem'
        : activeRole === 'bpm'
          ? '/data-anggota-bpm'
          : activeRole === 'mpm'
            ? '/data-anggota-mpm'
            : '/data-anggota-ukm'
      : legacyPath;
  return <Navigate to={`/${activeRole}${destinationPath}`} replace />;
};

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* ================= HALAMAN VISITOR ================= */}
        <Route path="/" element={<Beranda />} />
        <Route path="/beasiswa" element={<Beasiswa />} />
        <Route path="/beasiswa/detail" element={<ProfilBeasiswa />} />
        <Route path="/beasiswa/profil" element={<ProfilBeasiswa />} />
        <Route path="/ormawa" element={<Ormawa />} />
        <Route path="/ormawa/profil" element={<ProfilOrmawa />} />
        <Route path="/tentang-kami" element={<TentangKami />} />

        {/* Rute Kegiatan & Agenda Visitor */}
        <Route path="/kegiatan-agenda" element={<KegiatanAgenda />} />
        <Route path="/kegiatan-agenda/detail" element={<DetailKegiatan />} />

        {/* Redirect kompatibilitas path lama */}
        <Route path="/berita-kegiatan" element={<Navigate to="/kegiatan-agenda" replace />} />
        <Route path="/berita" element={<Navigate to="/kegiatan-agenda" replace />} />

        {/* ================= AUTH ROUTES ================= */}
        <Route path="/biro/login" element={<LoginAdmin />} />
        <Route path="/biro/buat-akun" element={<BuatAkunBiro />} />
        <Route path="/biro/lupa-password" element={<LupaPasswordBiro />} />
        <Route path="/ormawa/login" element={<LoginOrmawa />} />
        <Route path="/ormawa/buat-akun" element={<BuatAkun />} />
        <Route path="/ormawa/lupa-password" element={<LupaPasswordOrmawa />} />
        <Route path="/superadmin/login" element={<LoginSuperAdmin />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        {/* ================= HAK AKSES: SUPER ADMIN ================= */}
        <Route path="/superadmin" element={<Navigate to="/superadmin/dashboard" replace />} />
        <Route path="/superadmin/dashboard" element={<SuperAdminGuard><DashboardSuperAdmin /></SuperAdminGuard>} />
        <Route path="/superadmin/periode-akademik" element={<SuperAdminGuard><ManajemenPeriode /></SuperAdminGuard>} />

        {/* ================= HAK AKSES: BIRO KEMAHASISWAAN ================= */}
        <Route path="/biro/dashboard" element={<BiroGuard><DashboardAdmin /></BiroGuard>} />
        <Route path="/biro/beasiswa" element={<BiroGuard><Navigate to="/biro/beasiswa/penerima" replace /></BiroGuard>} />
        <Route path="/biro/beasiswa/penerima" element={<BiroGuard><DataPenerima /></BiroGuard>} />
        <Route path="/biro/beasiswa/calon" element={<BiroGuard><DataCalonPenerima /></BiroGuard>} />

        <Route path="/biro/ormawa" element={<BiroGuard><DataAnggotaOrmawaBiro /></BiroGuard>} />
        <Route path="/biro/struktur" element={<BiroGuard><StrukturKepengurusanAdmin /></BiroGuard>} />
        <Route path="/biro/proposal" element={<BiroGuard><ProposalLaporan /></BiroGuard>} />
        <Route path="/biro/agenda-kegiatan" element={<BiroGuard><AgendaKegiatanBiro /></BiroGuard>} />

        {/* Rekapitulasi Biro */}
        <Route path="/biro/rekapitulasi" element={<BiroGuard><Rekapitulasi /></BiroGuard>} />
        <Route path="/biro/rekapitulasi/beasiswa" element={<BiroGuard><Rekapitulasi /></BiroGuard>} />
        <Route path="/biro/rekapitulasi/ormawa" element={<BiroGuard><Rekapitulasi /></BiroGuard>} />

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

        {/* ================= HAK AKSES: UKM (1 AKUN BERSAMA) ================= */}
        <Route path="/ukm" element={<Navigate to="/ukm/dashboard" replace />} />
        <Route path="/ukm/dashboard" element={<RoleGuard role="ukm"><DashboardOrmawa /></RoleGuard>} />
        <Route path="/ukm/data-anggota-ukm" element={<RoleGuard role="ukm"><DataAnggotaOrmawa /></RoleGuard>} />
        <Route path="/ukm/pengumuman" element={<RoleGuard role="ukm"><PengumumanOrmawa /></RoleGuard>} />
        <Route path="/ukm/agenda-kegiatan" element={<RoleGuard role="ukm"><AgendaKegiatanOrmawa /></RoleGuard>} />
        <Route path="/ukm/proposal" element={<RoleGuard role="ukm"><ProposalLaporanKegiatan /></RoleGuard>} />
        <Route path="/ukm/pengumpulan" element={<RoleGuard role="ukm"><PengumpulanLaporanOrmawa /></RoleGuard>} />
        <Route path="/ukm/pengumpulan-laporan" element={<RoleGuard role="ukm"><PengumpulanLaporanOrmawa /></RoleGuard>} />
        <Route path="/ukm/pengumpulan-kegiatan" element={<RoleGuard role="ukm"><PengumpulanLaporanOrmawa /></RoleGuard>} />
        <Route path="/ukm/laporan-kegiatan" element={<RoleGuard role="ukm"><LaporanKegiatanOrmawa /></RoleGuard>} />
        <Route path="/ukm/detail-kegiatan" element={<RoleGuard role="ukm"><DetailKegiatanAdmin /></RoleGuard>} />
        <Route path="/ukm/revisi" element={<RoleGuard role="ukm"><RevisiDokumenOrmawa /></RoleGuard>} />
        <Route path="/ukm/struktur" element={<RoleGuard role="ukm"><StrukturKepengurusanOrmawa /></RoleGuard>} />
        <Route path="/ukm/edit-profil" element={<RoleGuard role="ukm"><EditProfilOrmawa /></RoleGuard>} />
        <Route path="/ukm/profil-organisasi" element={<RoleGuard role="ukm"><ProfilOrganisasi /></RoleGuard>} />

        {/* ================= HAK AKSES: ADMIN ORMAWA (KOMPATIBILITAS) ================= */}
        <Route path="/ormawa/dashboard" element={<AnyOrmawaGuard />} />
        <Route path="/ormawa/data-ormawa" element={<AnyOrmawaGuard />} />
        <Route path="/ormawa/pengumuman" element={<AnyOrmawaGuard />} />
        <Route path="/ormawa/agenda-kegiatan" element={<AnyOrmawaGuard />} />
        <Route path="/ormawa/proposal" element={<AnyOrmawaGuard />} />
        <Route path="/ormawa/pengumpulan" element={<AnyOrmawaGuard />} />
        <Route path="/ormawa/pengumpulan-laporan" element={<AnyOrmawaGuard />} />
        <Route path="/ormawa/pengumpulan-kegiatan" element={<AnyOrmawaGuard />} />
        <Route path="/ormawa/laporan-kegiatan" element={<AnyOrmawaGuard />} />
        <Route path="/ormawa/detail-kegiatan" element={<AnyOrmawaGuard />} />
        <Route path="/ormawa/revisi" element={<AnyOrmawaGuard />} />
        <Route path="/ormawa/struktur" element={<AnyOrmawaGuard />} />
        <Route path="/ormawa/edit-profil" element={<AnyOrmawaGuard />} />
        <Route path="/ormawa/profil-organisasi" element={<AnyOrmawaGuard />} />

        {/* ================= HAK AKSES: AKUN MPM ================= */}
        <Route path="/mpm" element={<Navigate to="/mpm/dashboard" replace />} />
        <Route path="/mpm/dashboard" element={<RoleGuard role="mpm"><DashboardOrmawa /></RoleGuard>} />
        <Route path="/mpm/data-anggota-mpm" element={<RoleGuard role="mpm"><DataAnggotaOrmawa /></RoleGuard>} />
        <Route path="/mpm/pengumuman" element={<RoleGuard role="mpm"><PengumumanOrmawa /></RoleGuard>} />
        <Route path="/mpm/agenda-kegiatan" element={<RoleGuard role="mpm"><AgendaKegiatanOrmawa /></RoleGuard>} />
        <Route path="/mpm/proposal" element={<RoleGuard role="mpm"><ProposalLaporanKegiatan /></RoleGuard>} />
        <Route path="/mpm/pengumpulan" element={<RoleGuard role="mpm"><PengumpulanLaporanOrmawa /></RoleGuard>} />
        <Route path="/mpm/pengumpulan-laporan" element={<RoleGuard role="mpm"><Navigate to="/mpm/pengumpulan" replace /></RoleGuard>} />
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