import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  ChevronDown,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { endSession } from '../../utils/authStorage';
import {
  listAccounts,
  setAccountStatus,
  deleteAccount,
} from '../../services/backend/accountService';
import {
  getRegistrationSettings,
  updateRegistrationSettings,
  type RegistrationSettings,
} from '../../services/backend/settingsService';
import type { AccountStatus, OperationalRole } from '../../services/backend/authService';

type RoleAkun = OperationalRole;
type StatusAkun = AccountStatus;
type AkunPengguna = {
  id: string;
  email: string;
  role: RoleAkun;
  status: StatusAkun;
  tanggalDaftar: string;
};
type PengaturanRegistrasi = RegistrationSettings;
type NoticeState = { jenis: 'sukses' | 'error'; pesan: string } | null;

const URUTAN_STATUS: Record<StatusAkun, number> = {
  pending: 0,
  aktif: 1,
  nonaktif: 2,
};

const labelRole = (role: RoleAkun): string => {
  if (role === 'biro') return 'Biro Kemahasiswaan';
  return role.toUpperCase();
};

const badgeRoleClass = (role: RoleAkun): string => {
  if (role === 'biro') return 'bg-[#0B1E36]/[0.05] border-[#0B1E36]/20 text-[#0B1E36]';
  return 'bg-slate-50 border-slate-300 text-slate-700';
};

const badgeStatusClass = (status: StatusAkun): string => {
  if (status === 'aktif') return 'bg-emerald-50 border-emerald-200 text-emerald-800';
  if (status === 'pending') return 'bg-amber-50 border-amber-200 text-amber-800';
  return 'bg-rose-50 border-rose-200 text-rose-800';
};

const dotStatusClass = (status: StatusAkun): string => {
  if (status === 'aktif') return 'bg-emerald-600';
  if (status === 'pending') return 'bg-amber-500';
  return 'bg-rose-600';
};

const labelStatus = (status: StatusAkun): string => {
  if (status === 'aktif') return 'Aktif';
  if (status === 'pending') return 'Menunggu Persetujuan';
  return 'Nonaktif';
};

const formatTanggalID = (value?: string): string => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const cardClass =
  'rounded-lg border border-slate-300 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.06),0_3px_8px_-2px_rgba(15,23,42,0.04)]';

const selectFieldClass =
  'appearance-none rounded-md border border-slate-300 bg-white pl-2.5 pr-7 py-1 text-xs font-medium text-slate-800 outline-none transition-colors hover:border-slate-400 focus:border-[#0B1E36] focus:ring-1 focus:ring-[#0B1E36]/20 cursor-pointer';

export const DashboardSuperAdmin: React.FC = () => {
  const [daftarAkun, setDaftarAkun] = useState<AkunPengguna[]>([]);
  const [filterRole, setFilterRole] = useState<'semua' | RoleAkun>('semua');
  const [filterStatus, setFilterStatus] = useState<'semua' | StatusAkun>('semua');
  const [kataKunci, setKataKunci] = useState('');
  const [pengaturan, setPengaturan] = useState<PengaturanRegistrasi>({
    bukaOrmawa: true,
    bukaBiro: true,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [busySetting, setBusySetting] = useState<'bukaOrmawa' | 'bukaBiro' | null>(null);
  const [busyAccountId, setBusyAccountId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [notice, setNotice] = useState<NoticeState>(null);

  const [akunToDelete, setAkunToDelete] = useState<AkunPengguna | null>(null);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const muatData = useCallback(async (mode: 'awal' | 'segarkan' = 'segarkan') => {
    if (mode === 'segarkan') setIsRefreshing(true);
    try {
      const [accounts, settings] = await Promise.all([
        listAccounts(),
        getRegistrationSettings(),
      ]);
      const normalized = (
        accounts as Array<{
          id: string;
          email: string;
          role: string;
          status: string;
          created_at: string;
        }>
      )
        .filter((account) => account.role !== 'superadmin')
        .map((account) => ({
          id: account.id,
          email: account.email,
          role: account.role as RoleAkun,
          status: account.status as StatusAkun,
          tanggalDaftar: account.created_at,
        }));
      setDaftarAkun(normalized);
      setPengaturan(settings);
    } catch (error) {
      console.error('Gagal memuat akun dan pengaturan:', error);
      setNotice({
        jenis: 'error',
        pesan: error instanceof Error ? error.message : 'Gagal memuat data akun.',
      });
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void muatData('awal');
    const sinkronkan = () => {
      void muatData('segarkan');
    };
    window.addEventListener('storage', sinkronkan);
    window.addEventListener('focus', sinkronkan);
    return () => {
      window.removeEventListener('storage', sinkronkan);
      window.removeEventListener('focus', sinkronkan);
    };
  }, [muatData]);

  useEffect(() => {
    if (!akunToDelete && !isLogoutModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (!isDeleting) setAkunToDelete(null);
        setIsLogoutModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [akunToDelete, isLogoutModalOpen, isDeleting]);

  const handleToggleRegistrasi = async (target: 'bukaOrmawa' | 'bukaBiro') => {
    if (busySetting) return;
    const baru = { ...pengaturan, [target]: !pengaturan[target] };
    setBusySetting(target);
    setNotice(null);
    try {
      await updateRegistrationSettings(baru);
      setPengaturan(baru);
      const label =
        target === 'bukaOrmawa' ? 'Organisasi Mahasiswa' : 'Biro Kemahasiswaan';
      setNotice({
        jenis: 'sukses',
        pesan: `Registrasi akun ${label} ${baru[target] ? 'dibuka' : 'ditutup'}.`,
      });
    } catch (error) {
      setNotice({
        jenis: 'error',
        pesan: error instanceof Error ? error.message : 'Pengaturan gagal disimpan.',
      });
    } finally {
      setBusySetting(null);
    }
  };

  const handleUbahStatus = async (akun: AkunPengguna, status: StatusAkun) => {
    if (busyAccountId) return;
    setBusyAccountId(akun.id);
    setNotice(null);
    try {
      await setAccountStatus(akun.id, status);
      await muatData('segarkan');
      const aksi =
        status === 'aktif'
          ? akun.status === 'pending'
            ? 'disetujui'
            : 'diaktifkan kembali'
          : 'dinonaktifkan';
      setNotice({
        jenis: 'sukses',
        pesan: `Akun ${akun.email} berhasil ${aksi}.`,
      });
    } catch (error) {
      setNotice({
        jenis: 'error',
        pesan: error instanceof Error ? error.message : 'Status akun gagal diperbarui.',
      });
    } finally {
      setBusyAccountId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!akunToDelete || isDeleting) return;
    const targetEmail = akunToDelete.email;
    setIsDeleting(true);
    setNotice(null);
    try {
      await deleteAccount(akunToDelete.id);
      setAkunToDelete(null);
      await muatData('segarkan');
      setNotice({
        jenis: 'sukses',
        pesan: `Akun ${targetEmail} berhasil dihapus.`,
      });
    } catch (error) {
      setNotice({
        jenis: 'error',
        pesan: error instanceof Error ? error.message : 'Akun gagal dihapus.',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleLogout = () => {
    setIsLogoutModalOpen(false);
    endSession();
    window.location.href = '/superadmin/login';
  };

  const resetFilter = () => {
    setFilterRole('semua');
    setFilterStatus('semua');
    setKataKunci('');
  };

  const akunTersaring = useMemo(() => {
    const q = kataKunci.trim().toLowerCase();
    return daftarAkun
      .filter((a) => {
        if (filterRole !== 'semua' && a.role !== filterRole) return false;
        if (filterStatus !== 'semua' && a.status !== filterStatus) return false;
        if (!q) return true;
        return (
          a.email.toLowerCase().includes(q) ||
          labelRole(a.role).toLowerCase().includes(q) ||
          a.role.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const diffStatus = URUTAN_STATUS[a.status] - URUTAN_STATUS[b.status];
        if (diffStatus !== 0) return diffStatus;
        const tA = new Date(a.tanggalDaftar).getTime();
        const tB = new Date(b.tanggalDaftar).getTime();
        return (Number.isNaN(tB) ? 0 : tB) - (Number.isNaN(tA) ? 0 : tA);
      });
  }, [daftarAkun, filterRole, filterStatus, kataKunci]);

  const totalAkun = daftarAkun.length;
  const totalPending = daftarAkun.filter((a) => a.status === 'pending').length;
  const totalAktif = daftarAkun.filter((a) => a.status === 'aktif').length;
  const totalNonaktif = daftarAkun.filter((a) => a.status === 'nonaktif').length;
  const adaFilterAktif =
    filterRole !== 'semua' || filterStatus !== 'semua' || kataKunci.trim() !== '';

  return (
    <div className="h-screen bg-[#EDF1F6] flex font-sans text-slate-800 relative overflow-hidden">
      <style>{`
        @keyframes sibeoCardEnter {
          0% {
            opacity: 0;
            transform: translateY(6px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-card-enter {
          opacity: 0;
          animation: sibeoCardEnter 0.24s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
      `}</style>

      {/* SIDEBAR KIRI */}
      <aside className="sticky top-0 h-screen w-60 bg-[#0B1E36] text-white flex flex-col justify-between p-4 shrink-0 border-r border-slate-800 overflow-y-auto">
        <div>
          <div className="flex items-center gap-3 pb-4 mb-4 border-b border-white/10">
            <img
              src="/logo.jpg"
              alt="Logo Kampus"
              className="w-8 h-8 object-contain rounded-md shrink-0 bg-white p-0.5"
            />
            <div className="min-w-0">
              <span className="text-[10.5px] font-bold text-white tracking-[0.06em] uppercase block truncate">
                Super Admin
              </span>
              <span className="text-[11px] text-slate-300/80 block truncate">
                Kendali Sistem SI-BEO
              </span>
            </div>
          </div>

          <p className="px-2.5 mb-1.5 text-[9.5px] font-semibold uppercase tracking-[0.08em] text-slate-400">
            Administrasi
          </p>
          <nav className="space-y-1 text-xs">
            <Link
              to="/superadmin/dashboard"
              className="relative flex items-center gap-2.5 px-3 py-2 rounded-md bg-white/10 text-white font-semibold border border-white/10"
            >
              <span
                className="absolute left-0 top-1.5 bottom-1.5 w-0.5 bg-white rounded-r"
                aria-hidden="true"
              />
              <UserCheck className="w-4 h-4 shrink-0 text-slate-200" />
              <span className="truncate">Manajemen Akun</span>
            </Link>

            <Link
              to="/superadmin/periode-akademik"
              className="flex items-center gap-2.5 px-3 py-2 rounded-md text-slate-300 hover:bg-white/5 hover:text-white font-medium border border-transparent transition-colors"
            >
              <Calendar className="w-4 h-4 shrink-0 text-slate-300" />
              <span className="truncate">Periode Akademik</span>
            </Link>
          </nav>
        </div>

        <div className="pt-4 mt-4 border-t border-white/10 space-y-2.5">
          <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-md bg-white/[0.04] border border-white/10">
            <div className="w-7 h-7 rounded bg-white/10 flex items-center justify-center text-slate-200 shrink-0">
              <ShieldCheck className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-white truncate">Super Admin</p>
              <p className="text-[10px] text-slate-400 truncate">Sesi aktif</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsLogoutModalOpen(true)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-transparent hover:bg-rose-600/90 text-slate-200 hover:text-white border border-white/15 hover:border-rose-600 rounded-md text-xs font-medium transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* AREA KONTEN UTAMA */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto px-5 py-4 lg:px-7 lg:py-5 flex flex-col">
        {/* Header Terpadu */}
        <header
          style={{ animationDelay: '0ms' }}
          className={`animate-card-enter ${cardClass} px-5 py-3.5 mb-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0`}
        >
          <div className="min-w-0 flex items-start gap-3">
            <span
              className="hidden sm:block w-1 h-10 rounded-sm bg-[#0B1E36] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-[10.5px] font-medium text-slate-400 tracking-[0.04em]">
                SUPER ADMIN / KONTROL AKSES
              </p>
              <h1 className="text-lg sm:text-[20px] font-bold text-slate-900 tracking-[-0.02em] leading-tight mt-0.5">
                Manajemen Akun &amp; Registrasi
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Verifikasi akun Biro Kemahasiswaan maupun Organisasi Mahasiswa (termasuk 1 akun bersama UKM) serta kelola pembukaan registrasi mandiri.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 border-t sm:border-t-0 border-slate-200 pt-2.5 sm:pt-0 shrink-0">
            {totalPending > 0 && (
              <button
                type="button"
                onClick={() => {
                  setFilterStatus('pending');
                  setFilterRole('semua');
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 hover:bg-amber-100 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900 transition-colors cursor-pointer tabular-nums"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" aria-hidden="true" />
                {totalPending} menunggu verifikasi
              </button>
            )}

            <button
              type="button"
              onClick={() => void muatData('segarkan')}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>Muat ulang</span>
            </button>
          </div>
        </header>

        {/* Notifikasi Inline */}
        {notice && (
          <div
            role="status"
            className={`mb-3.5 px-3.5 py-2 rounded-md border border-l-[3px] flex items-center justify-between gap-3 text-xs font-medium shrink-0 ${
              notice.jenis === 'error'
                ? 'border-rose-200 border-l-rose-600 bg-rose-50/90 text-rose-800'
                : 'border-emerald-200 border-l-emerald-600 bg-emerald-50/90 text-emerald-800'
            }`}
          >
            <span>{notice.pesan}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Tutup pemberitahuan"
              className="p-0.5 rounded hover:bg-black/5 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Strip Metrik Satu Baris */}
        <div
          style={{ animationDelay: '40ms' }}
          className={`animate-card-enter ${cardClass} grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 mb-3.5 shrink-0 tabular-nums`}
        >
          <button
            type="button"
            onClick={() => setFilterStatus('semua')}
            className="px-4 py-3 text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
          >
            <p className="text-[10px] font-semibold uppercase tracking-[0.04em] text-slate-400">
              Total Akun
            </p>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-xl font-bold text-slate-900">{totalAkun}</span>
              <span className="text-[11px] text-slate-500">terdaftar</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setFilterStatus('pending')}
            className="px-4 py-3 text-left border-l lg:border-l-0 border-slate-200 hover:bg-slate-50/80 transition-colors cursor-pointer"
          >
            <p className="text-[10px] font-semibold uppercase tracking-[0.04em] text-amber-700/90">
              Menunggu Persetujuan
            </p>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span
                className={`text-xl font-bold ${
                  totalPending > 0 ? 'text-amber-700' : 'text-slate-400'
                }`}
              >
                {totalPending}
              </span>
              <span className="text-[11px] text-slate-500">perlu verifikasi</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setFilterStatus('aktif')}
            className="px-4 py-3 text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
          >
            <p className="text-[10px] font-semibold uppercase tracking-[0.04em] text-emerald-700/90">
              Akun Aktif
            </p>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-xl font-bold text-emerald-700">{totalAktif}</span>
              <span className="text-[11px] text-slate-500">akses diizinkan</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setFilterStatus('nonaktif')}
            className="px-4 py-3 text-left border-l lg:border-l-0 border-slate-200 hover:bg-slate-50/80 transition-colors cursor-pointer"
          >
            <p className="text-[10px] font-semibold uppercase tracking-[0.04em] text-slate-400">
              Akun Nonaktif
            </p>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span
                className={`text-xl font-bold ${
                  totalNonaktif > 0 ? 'text-rose-700' : 'text-slate-400'
                }`}
              >
                {totalNonaktif}
              </span>
              <span className="text-[11px] text-slate-500">akses ditangguhkan</span>
            </div>
          </button>
        </div>

        {/* Pengaturan Akses Registrasi */}
        <section
          style={{ animationDelay: '80ms' }}
          className={`animate-card-enter ${cardClass} overflow-hidden mb-3.5 shrink-0`}
        >
          <div className="px-4 py-2.5 bg-slate-50/75 border-b border-slate-200 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xs font-bold text-slate-900">Pengaturan Akses Registrasi</h2>
            <span className="text-[11px] text-slate-500">
              Kontrol pembukaan formulir pendaftaran akun baru pada halaman login
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
            <div className="px-4 py-3 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900">
                  Organisasi Mahasiswa (BEM, BPM, MPM &amp; UKM)
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Formulir pendaftaran akun di halaman login Ormawa — seluruh UKM menggunakan 1 akun bersama
                </p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <span
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[10.5px] font-semibold ${
                    pengaturan.bukaOrmawa
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-slate-100 border-slate-300 text-slate-600'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      pengaturan.bukaOrmawa ? 'bg-emerald-600' : 'bg-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  {pengaturan.bukaOrmawa ? 'Dibuka' : 'Ditutup'}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={pengaturan.bukaOrmawa}
                  aria-label="Ubah akses registrasi Organisasi Mahasiswa"
                  disabled={busySetting !== null}
                  onClick={() => void handleToggleRegistrasi('bukaOrmawa')}
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1E36]/30 disabled:opacity-60 disabled:cursor-not-allowed ${
                    pengaturan.bukaOrmawa
                      ? 'bg-[#0B1E36] border-[#0B1E36]'
                      : 'bg-slate-300 border-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform ${
                      pengaturan.bukaOrmawa ? 'translate-x-4' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900">Biro Kemahasiswaan</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Formulir pendaftaran akun pada halaman login Biro
                </p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <span
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[10.5px] font-semibold ${
                    pengaturan.bukaBiro
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-slate-100 border-slate-300 text-slate-600'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      pengaturan.bukaBiro ? 'bg-emerald-600' : 'bg-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  {pengaturan.bukaBiro ? 'Dibuka' : 'Ditutup'}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={pengaturan.bukaBiro}
                  aria-label="Ubah akses registrasi Biro Kemahasiswaan"
                  disabled={busySetting !== null}
                  onClick={() => void handleToggleRegistrasi('bukaBiro')}
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1E36]/30 disabled:opacity-60 disabled:cursor-not-allowed ${
                    pengaturan.bukaBiro
                      ? 'bg-[#0B1E36] border-[#0B1E36]'
                      : 'bg-slate-300 border-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform ${
                      pengaturan.bukaBiro ? 'translate-x-4' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Tabel Daftar Akun Terdaftar */}
        <section
          style={{ animationDelay: '120ms' }}
          className={`animate-card-enter ${cardClass} overflow-hidden mb-6 shrink-0`}
        >
          <div className="px-4 py-2.5 bg-slate-50/75 border-b border-slate-200 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <h2 className="text-xs font-bold text-slate-900">Daftar Akun Terdaftar</h2>
              <span className="text-[11px] text-slate-500 tabular-nums">
                {akunTersaring.length} dari {totalAkun} akun
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-52">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={kataKunci}
                  onChange={(e) => setKataKunci(e.target.value)}
                  placeholder="Cari email atau role..."
                  className="w-full rounded-md border border-slate-300 bg-white pl-8 pr-3 py-1 text-xs font-medium text-slate-800 placeholder:text-slate-400 outline-none transition-colors hover:border-slate-400 focus:border-[#0B1E36] focus:ring-1 focus:ring-[#0B1E36]/20"
                />
              </div>

              <div className="relative">
                <select
                  aria-label="Filter status akun"
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value as 'semua' | StatusAkun)}
                  className={selectFieldClass}
                >
                  <option value="semua">Semua status</option>
                  <option value="pending">Menunggu</option>
                  <option value="aktif">Aktif</option>
                  <option value="nonaktif">Nonaktif</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              <div
                role="tablist"
                aria-label="Filter hak akses"
                className="inline-flex rounded-md border border-slate-300 bg-slate-100 p-0.5"
              >
               {(['semua', 'biro', 'bem', 'bpm', 'mpm', 'ukm'] as const).map((item) => (
                  <button
                    key={item}
                    type="button"
                    role="tab"
                    aria-selected={filterRole === item}
                    onClick={() => setFilterRole(item)}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                      filterRole === item
                        ? 'bg-[#0B1E36] text-white shadow-[0_1px_1px_rgba(11,30,54,0.18)]'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item === 'semua' ? 'Semua' : item === 'biro' ? 'Biro' : item.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-slate-50 text-slate-500 font-semibold uppercase text-[10px] tracking-[0.05em] border-b border-slate-200">
                <tr>
                  <th className="py-2 px-4">Akun (Email)</th>
                  <th className="py-2 px-4">Hak Akses</th>
                  <th className="py-2 px-4">Tanggal Daftar</th>
                  <th className="py-2 px-4">Status</th>
                  <th className="py-2 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {isLoading ? (
                  <tr>
                    <td colSpan={5} className="py-10 px-4 text-center text-xs text-slate-500">
                      Memuat daftar akun...
                    </td>
                  </tr>
                ) : akunTersaring.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 px-4 text-center">
                      <p className="text-xs font-semibold text-slate-600">
                        {adaFilterAktif
                          ? 'Tidak ada akun yang cocok dengan filter'
                          : 'Belum ada akun terdaftar'}
                      </p>
                      {adaFilterAktif ? (
                        <button
                          type="button"
                          onClick={resetFilter}
                          className="mt-2 inline-flex items-center px-3 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer"
                        >
                          Reset filter
                        </button>
                      ) : (
                        <p className="text-[11px] text-slate-400 mt-1">
                          Akun baru dari halaman registrasi Biro maupun Ormawa akan muncul di sini.
                        </p>
                      )}
                    </td>
                  </tr>
                ) : (
                  akunTersaring.map((akun) => {
                    const isBusy = busyAccountId === akun.id;
                    const isPending = akun.status === 'pending';
                    return (
                      <tr
                        key={akun.id}
                        className={`transition-colors ${
                          isPending
                            ? 'bg-amber-50/35 hover:bg-amber-50/60'
                            : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <td
                          className={`py-2.5 px-4 font-semibold text-slate-900 border-l-[3px] ${
                            isPending ? 'border-l-amber-500' : 'border-l-transparent'
                          }`}
                        >
                          {akun.email}
                        </td>
                        <td className="py-2.5 px-4">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded border text-[10.5px] font-bold tracking-[0.02em] ${badgeRoleClass(
                              akun.role
                            )}`}
                          >
                            {labelRole(akun.role)}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-slate-600 tabular-nums">
                          {formatTanggalID(akun.tanggalDaftar)}
                        </td>
                        <td className="py-2.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[10.5px] font-semibold ${badgeStatusClass(
                              akun.status
                            )}`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${dotStatusClass(
                                akun.status
                              )}`}
                              aria-hidden="true"
                            />
                            {labelStatus(akun.status)}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {akun.status === 'pending' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleUbahStatus(akun, 'aktif')}
                                className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded-md text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                              >
                                Setujui
                              </button>
                            )}
                            {akun.status === 'nonaktif' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleUbahStatus(akun, 'aktif')}
                                className="px-2.5 py-1 border border-emerald-300 bg-white hover:bg-emerald-50 text-emerald-800 rounded-md text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                              >
                                Aktifkan
                              </button>
                            )}
                            {akun.status === 'aktif' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleUbahStatus(akun, 'nonaktif')}
                                className="px-2.5 py-1 border border-slate-300 bg-white hover:border-amber-400 hover:bg-amber-50 text-slate-700 hover:text-amber-900 rounded-md text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                              >
                                Nonaktifkan
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setAkunToDelete(akun)}
                              className="px-2.5 py-1 border border-slate-200 bg-white hover:border-rose-300 hover:bg-rose-50 text-slate-500 hover:text-rose-700 rounded-md text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                              Hapus
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Footer Bawah */}
        <footer className="mt-auto pt-4 border-t border-slate-300 text-[11px] text-slate-500 flex flex-col md:flex-row justify-between items-center gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo sibeo.jpeg"
              alt="Logo SI-BEO"
              className="w-7 h-7 object-contain rounded-md bg-white p-0.5 border border-slate-300"
            />
            <div>
              <span className="font-extrabold text-xs text-slate-900 tracking-tight block">
                SI-BEO
              </span>
              <span className="text-[10px] text-slate-500">
                Sistem Informasi Beasiswa &amp; Ormawa
              </span>
            </div>
          </div>

          <div className="text-center md:text-right text-xs text-slate-500">
            <p>© 2026 SI-BEO · Satu Akses, Beragam Peluang.</p>
          </div>
        </footer>
      </main>

      {/* MODAL KONFIRMASI HAPUS AKUN */}
      {akunToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          onClick={() => {
            if (!isDeleting) setAkunToDelete(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-hapus-title"
            className="animate-card-enter bg-white w-full max-w-md rounded-lg shadow-xl border border-slate-300 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-slate-50 border-b border-slate-200">
              <h3 id="modal-hapus-title" className="text-sm font-bold text-slate-900">
                Hapus Akun Pengguna
              </h3>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setAkunToDelete(null)}
                className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer disabled:opacity-50"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5">
              <p className="text-xs text-slate-600 leading-relaxed">
                Anda akan menghapus akun{' '}
                <span className="font-semibold text-slate-900">{akunToDelete.email}</span>{' '}
                dengan hak akses{' '}
                <span className="font-semibold text-slate-900">
                  {labelRole(akunToDelete.role)}
                </span>
                . Tindakan ini permanen dan tidak dapat dibatalkan.
              </p>

              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setAkunToDelete(null)}
                  className="px-3.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-md transition-colors cursor-pointer disabled:opacity-60"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => void handleConfirmDelete()}
                  className="px-3.5 py-1.5 bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold rounded-md transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isDeleting ? 'Menghapus...' : 'Hapus Akun'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI LOGOUT */}
      {isLogoutModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          onClick={() => setIsLogoutModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-logout-title"
            className="animate-card-enter bg-white w-full max-w-md rounded-lg shadow-xl border border-slate-300 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-slate-50 border-b border-slate-200">
              <h3 id="modal-logout-title" className="text-sm font-bold text-slate-900">
                Keluar dari Sesi
              </h3>
              <button
                type="button"
                onClick={() => setIsLogoutModalOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5">
              <p className="text-xs text-slate-600 leading-relaxed">
                Apakah Anda yakin ingin mengakhiri sesi{' '}
                <span className="font-semibold text-slate-900">Super Admin SI-BEO</span>?
                Anda perlu masuk kembali untuk mengakses panel kontrol ini.
              </p>

              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsLogoutModalOpen(false)}
                  className="px-3.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-md transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-3.5 py-1.5 bg-[#0B1E36] hover:bg-[#13335C] text-white text-xs font-semibold rounded-md transition-colors cursor-pointer"
                >
                  Keluar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardSuperAdmin;
