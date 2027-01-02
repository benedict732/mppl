import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Plus,
  Search,
  RefreshCw,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Trash2,
  SquarePen,
  AlertTriangle,
  CheckCircle2,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Building2,
  Users,
  Info,
  Check,
  SlidersHorizontal,
  LogOut,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  STORAGE_KEY_PERIODE,
  aktifkanPeriodeGlobalServer,
  aktifkanPeriodeModulServer,
  fetchPeriodeWithUsage,
  hapusPeriodeServer,
  tambahPeriodeServer,
  ubahPengaturanPeriodeServer,
  type PengaturanPeriodePatch,
  type PeriodeAkademikWithUsage,
} from '../../utils/periodeStorage';
import { endSession } from '../../utils/authStorage';

type FilterStatusKey = '' | 'aktif' | 'terkunci' | 'tersembunyi';

type TargetAktivasi = 'biro' | 'ormawa' | 'keduanya';
type OpsiAktifAwal = 'none' | TargetAktivasi;

const LOGIN_PATH = '/superadmin/login';
const ITEMS_PER_PAGE = 10;
const FOCUS_REFRESH_COOLDOWN_MS = 15_000;

const cardBaseClass =
  'bg-white rounded-none border border-slate-300 shadow-[0_1px_3px_rgba(15,23,42,0.08),0_4px_12px_-2px_rgba(15,23,42,0.06)]';

const inputFieldClass =
  'w-full px-3.5 py-2.5 bg-slate-50/90 border border-slate-300 rounded-none text-xs font-medium text-slate-800 placeholder:text-slate-400 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/15 transition-colors disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed';

const selectFieldClass =
  'w-full appearance-none pl-3.5 pr-9 py-2.5 bg-slate-50/90 border border-slate-300 rounded-none text-xs font-medium text-slate-800 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none focus:bg-white focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/15 cursor-pointer transition-colors disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed';

const isAuthExpiredError = (error: unknown): boolean => {
  if (!error) return false;
  const errObj = error as { status?: unknown; code?: unknown; message?: unknown };
  const status = typeof errObj.status === 'number' ? errObj.status : 0;
  const code = typeof errObj.code === 'string' ? errObj.code.toLowerCase() : '';
  const pesan =
    error instanceof Error
      ? error.message.toLowerCase()
      : typeof errObj.message === 'string'
      ? errObj.message.toLowerCase()
      : String(error).toLowerCase();

  return (
    status === 401 ||
    code === 'pgrst303' ||
    pesan.includes('jwt expired') ||
    pesan.includes('invalid jwt') ||
    pesan.includes('session expired') ||
    pesan.includes('not authenticated') ||
    pesan.includes('refresh_token_not_found')
  );
};

const getErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof Error && error.message.trim()) return error.message;
  const msg = (error as { message?: unknown } | null)?.message;
  return typeof msg === 'string' && msg.trim() ? msg : fallback;
};

const formatTanggalWaktu = (iso?: string): string => {
  if (!iso) return '-';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '-';
  return parsed.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const buatSaranTahunMulai = (daftar: PeriodeAkademikWithUsage[]): number => {
  const tahunList = daftar
    .map((item) => {
      const m = item.tahun.match(/^(\d{4})\/\d{4}$/);
      return m ? Number(m[1]) : 0;
    })
    .filter((n) => n > 0);
  if (tahunList.length === 0) return new Date().getFullYear();
  return Math.max(...tahunList) + 1;
};

const labelTargetAktivasi = (target: TargetAktivasi): string => {
  if (target === 'biro') return 'Modul Biro';
  if (target === 'ormawa') return 'Modul Ormawa';
  return 'Biro & Ormawa';
};

export const ManajemenPeriode: React.FC = () => {
  const hasRedirectedRef = useRef(false);
  const lastFetchAtRef = useRef(0);

  const [daftarPeriode, setDaftarPeriode] = useState<PeriodeAkademikWithUsage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [busyRowId, setBusyRowId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<FilterStatusKey>('');
  const [currentPage, setCurrentPage] = useState(1);

  const [pesanSukses, setPesanSukses] = useState('');
  const [errorMuat, setErrorMuat] = useState('');

  const [activeModal, setActiveModal] = useState<
    'tambah' | 'detail' | 'atur' | 'aktifkan' | 'hapus' | null
  >(null);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [selectedPeriode, setSelectedPeriode] =
    useState<PeriodeAkademikWithUsage | null>(null);
  const [targetAktivasi, setTargetAktivasi] = useState<TargetAktivasi>('biro');

  // Form Tambah Periode
  const [tahunMulaiInput, setTahunMulaiInput] = useState<string>('2028');
  const [tambahTersediaBiro, setTambahTersediaBiro] = useState(true);
  const [tambahTersediaOrmawa, setTambahTersediaOrmawa] = useState(true);
  const [aktifAwal, setAktifAwal] = useState<OpsiAktifAwal>('none');
  const [formError, setFormError] = useState('');

  // Form Atur Modul & Kunci Arsip
  const [settingsForm, setSettingsForm] = useState({
    tersedia_biro: true,
    tersedia_ormawa: true,
    is_locked_biro: false,
    is_locked_ormawa: false,
  });

  const handleSessionExpired = useCallback(() => {
    if (hasRedirectedRef.current) return;
    hasRedirectedRef.current = true;
    endSession();
    window.location.href = LOGIN_PATH;
  }, []);

  const handleLogout = () => {
    setIsLogoutModalOpen(false);
    endSession();
    window.location.href = LOGIN_PATH;
  };

  const muatPeriode = useCallback(
    async (opsi?: { force?: boolean; silent?: boolean }) => {
      if (hasRedirectedRef.current) return;
      if (
        !opsi?.force &&
        lastFetchAtRef.current > 0 &&
        Date.now() - lastFetchAtRef.current < FOCUS_REFRESH_COOLDOWN_MS
      ) {
        return;
      }

      if (opsi?.silent) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }

      try {
        const rows = await fetchPeriodeWithUsage();
        lastFetchAtRef.current = Date.now();
        setDaftarPeriode(rows);
        setErrorMuat('');
        setSelectedPeriode((prev) =>
          prev ? rows.find((item) => item.id === prev.id) ?? null : null
        );
      } catch (error) {
        if (isAuthExpiredError(error)) {
          handleSessionExpired();
          return;
        }
        setErrorMuat(
          getErrorMessage(error, 'Gagal memuat daftar periode akademik dari server.')
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [handleSessionExpired]
  );

  useEffect(() => {
    void muatPeriode({ force: true });

    const handleFocus = () => {
      void muatPeriode({ silent: true });
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY_PERIODE) {
        void muatPeriode({ force: true, silent: true });
      }
    };

    window.addEventListener('focus', handleFocus);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('storage', handleStorage);
    };
  }, [muatPeriode]);

  useEffect(() => {
    if (!isLogoutModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsLogoutModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLogoutModalOpen]);

  const periodeAktifBiro = useMemo(
    () => daftarPeriode.find((item) => item.is_active_biro) ?? null,
    [daftarPeriode]
  );

  const periodeAktifOrmawa = useMemo(
    () => daftarPeriode.find((item) => item.is_active_ormawa) ?? null,
    [daftarPeriode]
  );

  const ringkasanStat = useMemo(() => {
    const total = daftarPeriode.length;
    const terkunci = daftarPeriode.filter(
      (item) => item.is_locked_biro || item.is_locked_ormawa
    ).length;
    const bisaHapus = daftarPeriode.filter((item) => item.bisa_dihapus_permanen).length;
    return { total, terkunci, bisaHapus };
  }, [daftarPeriode]);

  const dataTerfilter = useMemo(() => {
    const q = search.trim().toLowerCase();
    return daftarPeriode.filter((item) => {
      if (q && !item.tahun.toLowerCase().includes(q)) return false;

      if (filterStatus === 'aktif') {
        return item.is_active_biro || item.is_active_ormawa;
      }
      if (filterStatus === 'terkunci') {
        return item.is_locked_biro || item.is_locked_ormawa;
      }
      if (filterStatus === 'tersembunyi') {
        return !item.tersedia_biro || !item.tersedia_ormawa;
      }
      return true;
    });
  }, [daftarPeriode, search, filterStatus]);

  const totalPages = Math.max(1, Math.ceil(dataTerfilter.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * ITEMS_PER_PAGE;
  const dataHalaman = useMemo(
    () =>
      dataTerfilter.slice(startIndex, startIndex + ITEMS_PER_PAGE).map((item, idx) => ({
        no: startIndex + idx + 1,
        item,
      })),
    [dataTerfilter, startIndex]
  );

  const tahunMulaiAngka = Number(tahunMulaiInput.replace(/\D/g, ''));
  const previewTahunBaru =
    Number.isInteger(tahunMulaiAngka) && tahunMulaiAngka >= 2000 && tahunMulaiAngka <= 2099
      ? `${tahunMulaiAngka}/${tahunMulaiAngka + 1}`
      : '';
  const tahunBaruSudahAda = useMemo(
    () => Boolean(previewTahunBaru && daftarPeriode.some((p) => p.tahun === previewTahunBaru)),
    [daftarPeriode, previewTahunBaru]
  );

  const bukaModalTambah = () => {
    setTahunMulaiInput(String(buatSaranTahunMulai(daftarPeriode)));
    setTambahTersediaBiro(true);
    setTambahTersediaOrmawa(true);
    setAktifAwal('none');
    setFormError('');
    setActiveModal('tambah');
  };

  const bukaModalDetail = (item: PeriodeAkademikWithUsage) => {
    setSelectedPeriode(item);
    setFormError('');
    setActiveModal('detail');
  };

  const bukaModalAtur = (item: PeriodeAkademikWithUsage) => {
    setSelectedPeriode(item);
    setSettingsForm({
      tersedia_biro: item.tersedia_biro,
      tersedia_ormawa: item.tersedia_ormawa,
      is_locked_biro: item.is_locked_biro,
      is_locked_ormawa: item.is_locked_ormawa,
    });
    setFormError('');
    setActiveModal('atur');
  };

  const bukaModalAktifkan = (item: PeriodeAkademikWithUsage, target: TargetAktivasi) => {
    setSelectedPeriode(item);
    setTargetAktivasi(target);
    setFormError('');
    setActiveModal('aktifkan');
  };

  const bukaModalHapus = (item: PeriodeAkademikWithUsage) => {
    if (!item.bisa_dihapus_permanen) return;
    setSelectedPeriode(item);
    setFormError('');
    setActiveModal('hapus');
  };

  const tutupModal = () => {
    if (isSubmitting) return;
    setActiveModal(null);
    setFormError('');
  };

  const handleUbahAktifAwal = (nilai: OpsiAktifAwal) => {
    setAktifAwal(nilai);
    if (nilai === 'biro') setTambahTersediaBiro(true);
    if (nilai === 'ormawa') setTambahTersediaOrmawa(true);
    if (nilai === 'keduanya') {
      setTambahTersediaBiro(true);
      setTambahTersediaOrmawa(true);
    }
  };

  const handleResetFilter = () => {
    setSearch('');
    setFilterStatus('');
    setCurrentPage(1);
  };

  const handleSubmitTambah = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!previewTahunBaru) {
      setFormError('Masukkan tahun mulai 4 digit yang valid antara 2000 sampai 2099.');
      return;
    }
    if (tahunBaruSudahAda) {
      setFormError(`Periode akademik ${previewTahunBaru} sudah terdaftar.`);
      return;
    }
    if (!tambahTersediaBiro && !tambahTersediaOrmawa) {
      setFormError('Pilih minimal satu modul tujuan (Biro atau Ormawa).');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await tambahPeriodeServer({
        tahun: previewTahunBaru,
        tersedia_biro: tambahTersediaBiro,
        tersedia_ormawa: tambahTersediaOrmawa,
      });

      let catatanAktivasi = '';
      if (aktifAwal !== 'none') {
        try {
          if (aktifAwal === 'keduanya') {
            await aktifkanPeriodeGlobalServer(created.id);
          } else {
            await aktifkanPeriodeModulServer(created.id, aktifAwal);
          }
          catatanAktivasi = ` dan langsung diaktifkan untuk ${labelTargetAktivasi(aktifAwal)}`;
        } catch (errAktif) {
          if (isAuthExpiredError(errAktif)) {
            handleSessionExpired();
            return;
          }
          await muatPeriode({ force: true, silent: true });
          setActiveModal(null);
          setPesanSukses(`Periode ${previewTahunBaru} berhasil ditambahkan.`);
          setErrorMuat(
            `Periode ${previewTahunBaru} sudah tersimpan, tetapi aktivasi otomatis gagal: ${getErrorMessage(
              errAktif,
              'Silakan aktifkan manual dari tabel.'
            )}`
          );
          return;
        }
      }

      await muatPeriode({ force: true, silent: true });
      setCurrentPage(1);
      setActiveModal(null);
      setPesanSukses(`Periode akademik ${previewTahunBaru} berhasil ditambahkan${catatanAktivasi}.`);
    } catch (error) {
      if (isAuthExpiredError(error)) {
        handleSessionExpired();
        return;
      }
      setFormError(getErrorMessage(error, 'Gagal menambahkan periode akademik.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleCepat = async (
    item: PeriodeAkademikWithUsage,
    field: keyof PengaturanPeriodePatch,
    nextValue: boolean,
    pesanBerhasil: string
  ) => {
    if (busyRowId) return;
    setBusyRowId(item.id);
    setErrorMuat('');

    const patch: PengaturanPeriodePatch =
      field === 'tersedia_biro'
        ? { tersedia_biro: nextValue }
        : field === 'tersedia_ormawa'
        ? { tersedia_ormawa: nextValue }
        : field === 'is_locked_biro'
        ? { is_locked_biro: nextValue }
        : { is_locked_ormawa: nextValue };

    try {
      await ubahPengaturanPeriodeServer(item.id, patch);
      await muatPeriode({ force: true, silent: true });
      setPesanSukses(pesanBerhasil);
    } catch (error) {
      if (isAuthExpiredError(error)) {
        handleSessionExpired();
        return;
      }
      setErrorMuat(getErrorMessage(error, 'Gagal memperbarui pengaturan periode.'));
    } finally {
      setBusyRowId(null);
    }
  };

  const hasSettingsChanges = Boolean(
    selectedPeriode &&
      (settingsForm.tersedia_biro !== selectedPeriode.tersedia_biro ||
        settingsForm.tersedia_ormawa !== selectedPeriode.tersedia_ormawa ||
        settingsForm.is_locked_biro !== selectedPeriode.is_locked_biro ||
        settingsForm.is_locked_ormawa !== selectedPeriode.is_locked_ormawa)
  );

  const handleSubmitAtur = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPeriode || isSubmitting || !hasSettingsChanges) return;
    setFormError('');

    const patch: PengaturanPeriodePatch = {};
    if (settingsForm.tersedia_biro !== selectedPeriode.tersedia_biro) {
      patch.tersedia_biro = settingsForm.tersedia_biro;
    }
    if (settingsForm.tersedia_ormawa !== selectedPeriode.tersedia_ormawa) {
      patch.tersedia_ormawa = settingsForm.tersedia_ormawa;
    }
    if (settingsForm.is_locked_biro !== selectedPeriode.is_locked_biro) {
      patch.is_locked_biro = settingsForm.is_locked_biro;
    }
    if (settingsForm.is_locked_ormawa !== selectedPeriode.is_locked_ormawa) {
      patch.is_locked_ormawa = settingsForm.is_locked_ormawa;
    }

    setIsSubmitting(true);
    try {
      await ubahPengaturanPeriodeServer(selectedPeriode.id, patch);
      await muatPeriode({ force: true, silent: true });
      setActiveModal(null);
      setPesanSukses(`Pengaturan periode ${selectedPeriode.tahun} berhasil diperbarui.`);
    } catch (error) {
      if (isAuthExpiredError(error)) {
        handleSessionExpired();
        return;
      }
      setFormError(getErrorMessage(error, 'Gagal menyimpan perubahan pengaturan periode.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleKonfirmasiAktivasi = async () => {
    if (!selectedPeriode || isSubmitting) return;
    setFormError('');
    setIsSubmitting(true);

    try {
      if (targetAktivasi === 'keduanya') {
        await aktifkanPeriodeGlobalServer(selectedPeriode.id);
      } else {
        await aktifkanPeriodeModulServer(selectedPeriode.id, targetAktivasi);
      }

      await muatPeriode({ force: true, silent: true });
      setActiveModal(null);
      setPesanSukses(
        `Periode aktif ${labelTargetAktivasi(targetAktivasi)} berhasil dipindahkan ke ${selectedPeriode.tahun}.`
      );
    } catch (error) {
      if (isAuthExpiredError(error)) {
        handleSessionExpired();
        return;
      }
      setFormError(getErrorMessage(error, 'Gagal mengaktifkan periode akademik.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleKonfirmasiHapus = async () => {
    if (!selectedPeriode || isSubmitting) return;
    setFormError('');
    setIsSubmitting(true);

    try {
      await hapusPeriodeServer(selectedPeriode.id);
      await muatPeriode({ force: true, silent: true });
      setActiveModal(null);
      setPesanSukses(`Periode akademik ${selectedPeriode.tahun} berhasil dihapus permanen.`);
    } catch (error) {
      if (isAuthExpiredError(error)) {
        handleSessionExpired();
        return;
      }
      setFormError(getErrorMessage(error, 'Gagal menghapus periode akademik.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const alasanTidakBisaHapus = (item: PeriodeAkademikWithUsage): string => {
    if (item.is_active_biro || item.is_active_ormawa || item.aktif) {
      return 'Periode sedang berstatus aktif. Pindahkan periode aktif terlebih dahulu.';
    }
    if (item.total_data > 0) {
      return `Masih dipakai oleh ${item.total_data} data. Sembunyikan dari modul atau kunci sebagai arsip.`;
    }
    return 'Hapus periode permanen';
  };

  const adaFilterAktif = Boolean(search.trim() || filterStatus);

  return (
    <div className="h-screen bg-[#EDF1F6] flex font-sans text-slate-800 relative overflow-hidden">
      <style>{`
        @keyframes sibeoCardEnter {
          0% {
            opacity: 0;
            transform: translateY(14px) scale(0.99);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        .animate-card-enter {
          opacity: 0;
          animation: sibeoCardEnter 0.45s cubic-bezier(0.22, 1, 0.36, 1) forwards;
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
              className="flex items-center gap-2.5 px-3 py-2 rounded-md text-slate-300 hover:bg-white/5 hover:text-white font-medium border border-transparent transition-colors"
            >
              <UserCheck className="w-4 h-4 shrink-0 text-slate-300" />
              <span className="truncate">Manajemen Akun</span>
            </Link>

            <Link
              to="/superadmin/periode-akademik"
              className="relative flex items-center gap-2.5 px-3 py-2 rounded-md bg-white/10 text-white font-semibold border border-white/10"
            >
              <span
                className="absolute left-0 top-1.5 bottom-1.5 w-0.5 bg-white rounded-r"
                aria-hidden="true"
              />
              <Calendar className="w-4 h-4 shrink-0 text-slate-200" />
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

      <main className="flex-1 min-w-0 h-full overflow-y-auto p-6 lg:p-8 flex flex-col">
        {/* HEADER CARD */}
        <header
          style={{ animationDelay: '0ms' }}
          className={`animate-card-enter relative z-40 ${cardBaseClass} px-5 py-4 mb-6 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 shrink-0`}
        >
          <div className="min-w-0 flex items-start gap-3">
            <span
              className="hidden sm:block w-1 h-11 rounded-none bg-[#0B1E36] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <nav
                aria-label="Breadcrumb"
                className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400"
              >
                <Link
                  to="/superadmin/dashboard"
                  className="hover:text-[#0B1E36] transition-colors"
                >
                  Super Admin
                </Link>
                <span className="text-slate-300">/</span>
                <span className="text-slate-700 font-semibold">Periode Akademik</span>
              </nav>
              <h1 className="text-lg sm:text-[21px] font-bold text-slate-900 tracking-[-0.02em] mt-0.5 leading-tight">
                Manajemen Periode Akademik
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Pengaturan tahun akademik terpusat, periode aktif per modul (Biro &amp; Ormawa), serta kunci arsip data.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="h-9 inline-flex items-center gap-2 bg-slate-50 border border-slate-300 rounded-none px-3">
              <Building2 className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap">
                Aktif Biro:
              </span>
              <span className="text-xs font-bold text-slate-900 tabular-nums">
                {periodeAktifBiro?.tahun || '—'}
              </span>
            </div>

            <div className="h-9 inline-flex items-center gap-2 bg-slate-50 border border-slate-300 rounded-none px-3">
              <Users className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap">
                Aktif Ormawa:
              </span>
              <span className="text-xs font-bold text-slate-900 tabular-nums">
                {periodeAktifOrmawa?.tahun || '—'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => void muatPeriode({ force: true, silent: true })}
              disabled={isLoading || isRefreshing}
              className="h-9 px-3.5 bg-white hover:bg-slate-50 disabled:bg-slate-100 text-slate-800 disabled:text-slate-400 border border-slate-300 hover:border-slate-400 text-xs font-semibold rounded-none transition-colors cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-2 whitespace-nowrap"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
              />
              <span>Muat Ulang</span>
            </button>

            <span className="hidden sm:block h-5 w-px bg-slate-200 mx-0.5" aria-hidden="true" />

            <button
              type="button"
              onClick={bukaModalTambah}
              className="h-9 px-4 bg-[#0B1E36] hover:bg-[#13335C] text-white text-xs font-semibold rounded-none shadow-[0_2px_6px_rgba(11,30,54,0.22)] transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Periode</span>
            </button>
          </div>
        </header>

        {/* ALERTS */}
        {pesanSukses && (
          <div className="mb-5 rounded-none border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 shadow-[0_1px_3px_rgba(15,23,42,0.06)] flex items-start justify-between gap-3 shrink-0">
            <div className="flex items-start gap-2.5 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
              <p className="leading-relaxed whitespace-pre-line">{pesanSukses}</p>
            </div>
            <button
              type="button"
              onClick={() => setPesanSukses('')}
              className="text-emerald-600 hover:text-emerald-900 cursor-pointer shrink-0"
              aria-label="Tutup pesan sukses"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {errorMuat && (
          <div className="mb-5 rounded-none border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 shadow-[0_1px_3px_rgba(15,23,42,0.06)] flex items-start justify-between gap-3 shrink-0">
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertTriangle className="w-4 h-4 text-rose-700 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="font-bold text-rose-900">Terjadi kendala</p>
                <p className="mt-0.5 leading-relaxed whitespace-pre-line">{errorMuat}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setErrorMuat('')}
              className="text-rose-600 hover:text-rose-900 cursor-pointer shrink-0"
              aria-label="Tutup pesan kesalahan"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* SEARCH & FILTER CARD */}
        <div
          style={{ animationDelay: '70ms' }}
          className={`animate-card-enter ${cardBaseClass} p-5 mb-6 shrink-0`}
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-6">
              <label
                htmlFor="cari-periode-akademik"
                className="block text-xs font-bold text-slate-800 mb-1.5"
              >
                Cari Tahun Akademik
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="cari-periode-akademik"
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Contoh: 2026/2027 atau 2025..."
                  className="w-full pl-10 pr-4 py-2.5 border border-slate-300 focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/15 rounded-none text-xs outline-none bg-slate-50/70 focus:bg-white transition-colors"
                />
              </div>
            </div>

            <div className="md:col-span-4">
              <label
                htmlFor="filter-status-periode"
                className="block text-xs font-bold text-slate-800 mb-1.5"
              >
                Filter Status
              </label>
              <div className="relative">
                <select
                  id="filter-status-periode"
                  value={filterStatus}
                  onChange={(e) => {
                    setFilterStatus(e.target.value as FilterStatusKey);
                    setCurrentPage(1);
                  }}
                  className={selectFieldClass}
                >
                  <option value="">Semua Periode</option>
                  <option value="aktif">Sedang Aktif</option>
                  <option value="terkunci">Terkunci (Arsip)</option>
                  <option value="tersembunyi">Tersembunyi</option>
                </select>
                <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="md:col-span-2">
              <button
                type="button"
                onClick={handleResetFilter}
                disabled={!adaFilterAktif}
                className="w-full h-[38px] px-4 bg-white hover:bg-slate-50 disabled:bg-slate-100 border border-slate-300 text-slate-700 disabled:text-slate-400 text-xs font-semibold rounded-none transition-colors cursor-pointer disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </div>

        {/* TABLE CARD */}
        <section
          style={{ animationDelay: '140ms' }}
          className={`animate-card-enter ${cardBaseClass} p-6 mb-16 shrink-0`}
        >
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 mb-5">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Daftar periode akademik</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Menampilkan periode master, aktivasi Biro/Ormawa, akses modul, kunci arsip, dan pemakaian data
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <span className="text-[11px] bg-amber-50 border border-amber-200 text-amber-800 font-semibold px-3 py-1.5 rounded-none">
                Terkunci: <span className="font-bold">{ringkasanStat.terkunci}</span>
              </span>
              <span className="text-xs bg-white border border-slate-300 text-slate-700 font-semibold px-4 py-1.5 rounded-none">
                Total Data:{' '}
                <span className="font-bold text-[#0B1E36]">
                  {dataTerfilter.length} Periode
                </span>
              </span>
            </div>
          </div>

          <div className="overflow-x-auto rounded-none border border-slate-300">
            <table className="w-full text-left text-xs whitespace-nowrap border-collapse">
              <thead className="bg-[#0B1E36] text-white font-semibold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="p-3.5 w-12 text-center border-r border-white/10">NO</th>
                  <th className="p-3.5 border-r border-white/10">TAHUN AKADEMIK</th>
                  <th className="p-3.5 border-r border-white/10">PERIODE AKTIF</th>
                  <th className="p-3.5 text-center border-r border-white/10">AKSES BIRO</th>
                  <th className="p-3.5 text-center border-r border-white/10">AKSES ORMAWA</th>
                  <th className="p-3.5 text-center border-r border-white/10">KUNCI ARSIP</th>
                  <th className="p-3.5 border-r border-white/10">DATA TERKAIT</th>
                  <th className="p-3.5 text-center">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {isLoading ? (
                  <tr>
                    <td colSpan={8} className="p-10 text-center text-xs text-slate-500">
                      Memuat daftar periode akademik dari server...
                    </td>
                  </tr>
                ) : dataHalaman.length > 0 ? (
                  dataHalaman.map(({ no, item }) => {
                    const rowBusy = busyRowId === item.id;
                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-slate-50/90 transition-colors"
                      >
                        <td className="p-3.5 text-center text-slate-600 font-medium border-r border-slate-200/80">
                          {no}
                        </td>

                        <td className="p-3.5 border-r border-slate-200/80">
                          <div className="inline-flex items-center gap-2">
                            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="font-mono font-bold text-slate-900">
                              {item.tahun}
                            </span>
                          </div>
                        </td>

                        <td className="p-3.5 border-r border-slate-200/80">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {item.is_active_biro ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-none text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <Check className="w-3 h-3" />
                                Biro Aktif
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={rowBusy}
                                onClick={() => bukaModalAktifkan(item, 'biro')}
                                className="px-2.5 py-0.5 rounded-none text-[10px] font-semibold bg-white hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border border-slate-300 hover:border-emerald-300 transition-colors cursor-pointer disabled:opacity-50"
                              >
                                Aktifkan Biro
                              </button>
                            )}

                            {item.is_active_ormawa ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-none text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                <Check className="w-3 h-3" />
                                Ormawa Aktif
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={rowBusy}
                                onClick={() => bukaModalAktifkan(item, 'ormawa')}
                                className="px-2.5 py-0.5 rounded-none text-[10px] font-semibold bg-white hover:bg-indigo-50 text-slate-700 hover:text-indigo-800 border border-slate-300 hover:border-indigo-300 transition-colors cursor-pointer disabled:opacity-50"
                              >
                                Aktifkan Ormawa
                              </button>
                            )}
                          </div>
                        </td>

                        <td className="p-3.5 text-center border-r border-slate-200/80">
                          <button
                            type="button"
                            disabled={rowBusy || item.is_active_biro}
                            onClick={() =>
                              void handleToggleCepat(
                                item,
                                'tersedia_biro',
                                !item.tersedia_biro,
                                item.tersedia_biro
                                  ? `Periode ${item.tahun} disembunyikan dari dropdown Biro. Data historis tetap aman.`
                                  : `Periode ${item.tahun} ditampilkan kembali di Modul Biro.`
                              )
                            }
                            title={
                              item.is_active_biro
                                ? 'Periode aktif Biro tidak dapat disembunyikan. Pindahkan periode aktif terlebih dahulu.'
                                : item.tersedia_biro
                                ? 'Klik untuk menyembunyikan dari dropdown Biro'
                                : 'Klik untuk menampilkan kembali di Biro'
                            }
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-none text-[10px] font-semibold border transition-colors ${
                              item.tersedia_biro
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-500 border-slate-300'
                            } ${
                              item.is_active_biro
                                ? 'cursor-not-allowed opacity-85'
                                : 'cursor-pointer hover:brightness-95'
                            } disabled:opacity-60`}
                          >
                            {item.tersedia_biro ? (
                              <Eye className="w-3 h-3" />
                            ) : (
                              <EyeOff className="w-3 h-3" />
                            )}
                            <span>{item.tersedia_biro ? 'Tampil' : 'Tersembunyi'}</span>
                          </button>
                        </td>

                        <td className="p-3.5 text-center border-r border-slate-200/80">
                          <button
                            type="button"
                            disabled={rowBusy || item.is_active_ormawa}
                            onClick={() =>
                              void handleToggleCepat(
                                item,
                                'tersedia_ormawa',
                                !item.tersedia_ormawa,
                                item.tersedia_ormawa
                                  ? `Periode ${item.tahun} disembunyikan dari dropdown Ormawa (BEM/BPM/MPM/UKM).`
                                  : `Periode ${item.tahun} ditampilkan kembali di Modul Ormawa.`
                              )
                            }
                            title={
                              item.is_active_ormawa
                                ? 'Periode aktif Ormawa tidak dapat disembunyikan. Pindahkan periode aktif terlebih dahulu.'
                                : item.tersedia_ormawa
                                ? 'Klik untuk menyembunyikan dari dropdown Ormawa'
                                : 'Klik untuk menampilkan kembali di Ormawa'
                            }
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-none text-[10px] font-semibold border transition-colors ${
                              item.tersedia_ormawa
                                ? 'bg-cyan-50 text-cyan-700 border-cyan-200'
                                : 'bg-slate-100 text-slate-500 border-slate-300'
                            } ${
                              item.is_active_ormawa
                                ? 'cursor-not-allowed opacity-85'
                                : 'cursor-pointer hover:brightness-95'
                            } disabled:opacity-60`}
                          >
                            {item.tersedia_ormawa ? (
                              <Eye className="w-3 h-3" />
                            ) : (
                              <EyeOff className="w-3 h-3" />
                            )}
                            <span>{item.tersedia_ormawa ? 'Tampil' : 'Tersembunyi'}</span>
                          </button>
                        </td>

                        <td className="p-3.5 text-center border-r border-slate-200/80">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={rowBusy}
                              onClick={() =>
                                void handleToggleCepat(
                                  item,
                                  'is_locked_biro',
                                  !item.is_locked_biro,
                                  item.is_locked_biro
                                    ? `Kunci arsip Biro untuk periode ${item.tahun} dibuka.`
                                    : `Periode ${item.tahun} dikunci sebagai arsip baca-saja untuk Biro.`
                                )
                              }
                              title={
                                item.is_locked_biro
                                  ? 'Buka kunci arsip Biro'
                                  : 'Kunci arsip Biro (baca-saja)'
                              }
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-none text-[10px] font-semibold border transition-colors cursor-pointer disabled:opacity-50 ${
                                item.is_locked_biro
                                  ? 'bg-amber-50 text-amber-800 border-amber-300'
                                  : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                              }`}
                            >
                              {item.is_locked_biro ? (
                                <Lock className="w-3 h-3" />
                              ) : (
                                <Unlock className="w-3 h-3" />
                              )}
                              <span>Biro</span>
                            </button>

                            <button
                              type="button"
                              disabled={rowBusy}
                              onClick={() =>
                                void handleToggleCepat(
                                  item,
                                  'is_locked_ormawa',
                                  !item.is_locked_ormawa,
                                  item.is_locked_ormawa
                                    ? `Kunci arsip Ormawa untuk periode ${item.tahun} dibuka.`
                                    : `Periode ${item.tahun} dikunci sebagai arsip baca-saja untuk Ormawa.`
                                )
                              }
                              title={
                                item.is_locked_ormawa
                                  ? 'Buka kunci arsip Ormawa'
                                  : 'Kunci arsip Ormawa (baca-saja)'
                              }
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-none text-[10px] font-semibold border transition-colors cursor-pointer disabled:opacity-50 ${
                                item.is_locked_ormawa
                                  ? 'bg-amber-50 text-amber-800 border-amber-300'
                                  : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                              }`}
                            >
                              {item.is_locked_ormawa ? (
                                <Lock className="w-3 h-3" />
                              ) : (
                                <Unlock className="w-3 h-3" />
                              )}
                              <span>Ormawa</span>
                            </button>
                          </div>
                        </td>

                        <td className="p-3.5 border-r border-slate-200/80">
                          <div className="inline-flex items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-none text-[10px] font-bold bg-slate-50 text-slate-800 border border-slate-300 tabular-nums">
                              {item.total_data} Total
                            </span>
                            <span
                              className="px-2 py-0.5 rounded-none text-[10px] font-medium bg-white text-slate-600 border border-slate-200 tabular-nums"
                              title="Biro (Beasiswa & Struktur) · Ormawa (Dokumen, Agenda, Anggota, Struktur) · Pengumuman"
                            >
                              B:{item.total_biro} · O:{item.total_ormawa} · P:{item.total_pengumuman}
                            </span>
                          </div>
                        </td>

                        <td className="p-3.5 text-center">
                          <div className="flex justify-center items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => bukaModalDetail(item)}
                              className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 rounded-none font-semibold text-xs transition-colors cursor-pointer"
                            >
                              Detail
                            </button>

                            <button
                              type="button"
                              onClick={() => bukaModalAtur(item)}
                              className="w-8 h-8 inline-flex items-center justify-center bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-none transition-colors cursor-pointer"
                              title="Atur akses modul & kunci arsip"
                              aria-label={`Atur periode ${item.tahun}`}
                            >
                              <SquarePen className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              disabled={!item.bisa_dihapus_permanen || rowBusy}
                              onClick={() => bukaModalHapus(item)}
                              title={alasanTidakBisaHapus(item)}
                              aria-label={`Hapus periode ${item.tahun}`}
                              className="w-8 h-8 inline-flex items-center justify-center bg-rose-50/70 hover:bg-rose-100/80 disabled:bg-slate-100 text-rose-600 disabled:text-slate-300 border border-rose-300 disabled:border-slate-200 rounded-none transition-colors cursor-pointer disabled:cursor-not-allowed"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={8} className="p-10 text-center">
                      <p className="text-xs font-semibold text-slate-600">
                        Tidak ada periode akademik yang cocok
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Ubah kata kunci pencarian, reset filter, atau tambahkan periode akademik baru.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col sm:flex-row justify-between items-center gap-3 mt-6 pt-4 border-t border-slate-200 text-xs text-slate-600">
            <span className="font-medium">
              {dataTerfilter.length > 0 ? (
                <>
                  Menampilkan{' '}
                  <span className="font-bold text-[#0B1E36]">
                    {startIndex + 1}–{Math.min(startIndex + ITEMS_PER_PAGE, dataTerfilter.length)}
                  </span>{' '}
                  dari <span className="font-bold text-[#0B1E36]">{dataTerfilter.length}</span>{' '}
                  periode · Total bisa dihapus permanen:{' '}
                  <span className="font-bold text-[#0B1E36]">{ringkasanStat.bisaHapus}</span>
                </>
              ) : (
                <>Menampilkan 0 data periode</>
              )}
            </span>

            <div className="inline-flex items-center border border-slate-300 rounded-none overflow-hidden bg-white">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="h-9 px-3.5 bg-white hover:bg-slate-50 disabled:bg-white text-[#0B1E36] disabled:text-slate-400 border-r border-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Sebelumnya</span>
              </button>

              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum, idx) => {
                const isActive = pageNum === safePage;
                const isLast = idx === totalPages - 1;
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setCurrentPage(pageNum)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-9 h-9 text-xs font-bold inline-flex items-center justify-center transition-colors cursor-pointer ${
                      !isLast ? 'border-r border-slate-300' : ''
                    } ${
                      isActive
                        ? 'bg-[#0B1E36] text-white'
                        : 'bg-white hover:bg-slate-50 text-[#0B1E36]'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="h-9 px-3.5 bg-white hover:bg-slate-50 disabled:bg-white text-[#0B1E36] disabled:text-slate-400 border-l border-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <span>Berikutnya</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>

        <footer className="mt-auto pt-4 border-t border-slate-300/70 text-xs text-slate-500 flex flex-col sm:flex-row justify-between items-center gap-2 shrink-0">
          <span>© 2026 SI-BEO · Satu Akses.</span>
          <span>Biro Kemahasiswaan · Universitas Katolik De La Salle Manado</span>
        </footer>
      </main>

      {/* MODAL TAMBAH PERIODE */}
      {activeModal === 'tambah' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-lg rounded-none shadow-2xl overflow-hidden border border-slate-300">
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50/90 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-none bg-[#0B1E36] text-white flex items-center justify-center shadow-sm shrink-0">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Tambah Periode Akademik</h3>
                  <p className="text-[11px] text-slate-500">
                    Tambahkan tahun akademik baru ke tabel master untuk Biro dan/atau Ormawa
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={tutupModal}
                disabled={isSubmitting}
                className="w-8 h-8 rounded-none hover:bg-slate-200/60 text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer disabled:opacity-50"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitTambah} className="p-6 space-y-4 text-xs">
              <div>
                <label
                  htmlFor="input-tahun-mulai"
                  className="block text-[11px] font-bold text-slate-700 mb-1.5"
                >
                  Tahun Mulai <span className="text-rose-500">*</span>
                </label>
                <div className="flex items-center gap-3">
                  <input
                    id="input-tahun-mulai"
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={tahunMulaiInput}
                    onChange={(e) => {
                      setTahunMulaiInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                      setFormError('');
                    }}
                    placeholder="Contoh: 2028"
                    className={`${inputFieldClass} font-mono font-bold`}
                    required
                  />
                  <div className="shrink-0 h-[38px] px-4 rounded-none bg-slate-50 border border-slate-300 flex items-center gap-2">
                    <span className="text-[10px] font-semibold text-slate-500 uppercase">
                      Format:
                    </span>
                    <span
                      className={`font-mono text-xs font-bold ${
                        tahunBaruSudahAda ? 'text-rose-600' : 'text-[#0B1E36]'
                      }`}
                    >
                      {previewTahunBaru || '—'}
                    </span>
                  </div>
                </div>
                {tahunBaruSudahAda ? (
                  <p className="text-[10px] font-semibold text-rose-600 mt-1">
                    Tahun akademik {previewTahunBaru} sudah ada di daftar master.
                  </p>
                ) : (
                  <p className="text-[10px] text-slate-500 mt-1">
                    Masukkan tahun mulai saja (contoh: ketik{' '}
                    <span className="font-mono font-semibold text-slate-700">2023</span> untuk membuat{' '}
                    <span className="font-mono font-semibold text-slate-700">2023/2024</span>).
                  </p>
                )}
              </div>

              <div>
                <p className="text-[11px] font-bold text-slate-700 mb-2">
                  Modul Tujuan <span className="text-rose-500">*</span>
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex items-start gap-2.5 p-3 rounded-none border border-slate-300 bg-slate-50/70 hover:bg-slate-100/70 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={tambahTersediaBiro}
                      disabled={aktifAwal === 'biro' || aktifAwal === 'keduanya'}
                      onChange={(e) => {
                        setTambahTersediaBiro(e.target.checked);
                        setFormError('');
                      }}
                      className="w-4 h-4 mt-0.5 rounded-none border-slate-300 accent-[#0B1E36] cursor-pointer disabled:cursor-not-allowed"
                    />
                    <span className="min-w-0">
                      <span className="block font-bold text-slate-800">Modul Biro</span>
                      <span className="block text-[10px] text-slate-500 mt-0.5">
                        Beasiswa &amp; struktur Biro Kemahasiswaan
                      </span>
                    </span>
                  </label>

                  <label className="flex items-start gap-2.5 p-3 rounded-none border border-slate-300 bg-slate-50/70 hover:bg-slate-100/70 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={tambahTersediaOrmawa}
                      disabled={aktifAwal === 'ormawa' || aktifAwal === 'keduanya'}
                      onChange={(e) => {
                        setTambahTersediaOrmawa(e.target.checked);
                        setFormError('');
                      }}
                      className="w-4 h-4 mt-0.5 rounded-none border-slate-300 accent-[#0B1E36] cursor-pointer disabled:cursor-not-allowed"
                    />
                    <span className="min-w-0">
                      <span className="block font-bold text-slate-800">Modul Ormawa</span>
                      <span className="block text-[10px] text-slate-500 mt-0.5">
                        Portal BEM, BPM, MPM, dan UKM
                      </span>
                    </span>
                  </label>
                </div>
              </div>

              <div>
                <label
                  htmlFor="select-aktif-awal"
                  className="block text-[11px] font-bold text-slate-700 mb-1.5"
                >
                  Status Aktif Setelah Ditambahkan
                </label>
                <div className="relative">
                  <select
                    id="select-aktif-awal"
                    value={aktifAwal}
                    onChange={(e) => handleUbahAktifAwal(e.target.value as OpsiAktifAwal)}
                    className={selectFieldClass}
                  >
                    <option value="none">Jangan langsung diaktifkan</option>
                    <option value="biro">Langsung aktifkan untuk Biro</option>
                    <option value="ormawa">Langsung aktifkan untuk Ormawa</option>
                    <option value="keduanya">Langsung aktifkan untuk Biro &amp; Ormawa</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div className="p-3 rounded-none bg-slate-50 border border-slate-300 text-[11px] text-slate-600 flex items-start gap-2 leading-relaxed">
                <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                <span>
                  Batch <span className="font-semibold text-slate-800">Ganjil / Genap / Tahunan</span>{' '}
                  tetap dikelola di level program beasiswa &amp; transaksi, tidak perlu dipecah menjadi baris periode terpisah.
                </span>
              </div>

              {formError && (
                <div className="p-3 rounded-none bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="flex justify-between items-center pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={tutupModal}
                  disabled={isSubmitting}
                  className="px-5 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !previewTahunBaru || tahunBaruSudahAda}
                  className="px-5 py-2.5 bg-[#0B1E36] hover:bg-[#13335C] text-white text-xs font-semibold rounded-none shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? 'Menyimpan...' : 'Simpan Periode'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DETAIL PEMAKAIAN PERIODE */}
      {activeModal === 'detail' && selectedPeriode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-lg rounded-none shadow-2xl overflow-hidden border border-slate-300 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start border-b border-slate-200 pb-3">
              <div>
                <p className="text-[10px] font-bold text-[#1B5299] uppercase tracking-wider">
                  RINGKASAN &amp; PEMAKAIAN DATA
                </p>
                <h3 className="text-base font-bold text-[#0B1E36] mt-0.5">
                  Detail Periode {selectedPeriode.tahun}
                </h3>
              </div>
              <button
                type="button"
                onClick={tutupModal}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-none border border-slate-300 bg-slate-50/70 space-y-1.5">
                <p className="text-[10px] font-bold text-slate-500 uppercase">Modul Biro</p>
                <div className="flex flex-wrap gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded-none text-[10px] font-semibold border ${
                      selectedPeriode.is_active_biro
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-white text-slate-600 border-slate-300'
                    }`}
                  >
                    {selectedPeriode.is_active_biro ? 'Aktif' : 'Non-aktif'}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-none text-[10px] font-semibold border ${
                      selectedPeriode.tersedia_biro
                        ? 'bg-white text-slate-800 border-slate-300'
                        : 'bg-slate-100 text-slate-500 border-slate-300'
                    }`}
                  >
                    {selectedPeriode.tersedia_biro ? 'Tampil' : 'Tersembunyi'}
                  </span>
                  {selectedPeriode.is_locked_biro && (
                    <span className="px-2 py-0.5 rounded-none text-[10px] font-semibold border bg-amber-50 text-amber-800 border-amber-300">
                      Terkunci
                    </span>
                  )}
                </div>
              </div>

              <div className="p-3 rounded-none border border-slate-300 bg-slate-50/70 space-y-1.5">
                <p className="text-[10px] font-bold text-slate-500 uppercase">Modul Ormawa</p>
                <div className="flex flex-wrap gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded-none text-[10px] font-semibold border ${
                      selectedPeriode.is_active_ormawa
                        ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                        : 'bg-white text-slate-600 border-slate-300'
                    }`}
                  >
                    {selectedPeriode.is_active_ormawa ? 'Aktif' : 'Non-aktif'}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-none text-[10px] font-semibold border ${
                      selectedPeriode.tersedia_ormawa
                        ? 'bg-white text-slate-800 border-slate-300'
                        : 'bg-slate-100 text-slate-500 border-slate-300'
                    }`}
                  >
                    {selectedPeriode.tersedia_ormawa ? 'Tampil' : 'Tersembunyi'}
                  </span>
                  {selectedPeriode.is_locked_ormawa && (
                    <span className="px-2 py-0.5 rounded-none text-[10px] font-semibold border bg-amber-50 text-amber-800 border-amber-300">
                      Terkunci
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                Jumlah Baris Data Terkait (Foreign Key RESTRICT)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                <div className="p-3 rounded-none border border-slate-300 bg-white">
                  <p className="text-[10px] font-semibold text-slate-500 uppercase">Biro</p>
                  <p className="text-base font-bold text-slate-900 tabular-nums mt-0.5">
                    {selectedPeriode.total_biro}
                  </p>
                </div>
                <div className="p-3 rounded-none border border-slate-300 bg-white">
                  <p className="text-[10px] font-semibold text-slate-500 uppercase">Ormawa</p>
                  <p className="text-base font-bold text-slate-900 tabular-nums mt-0.5">
                    {selectedPeriode.total_ormawa}
                  </p>
                </div>
                <div className="p-3 rounded-none border border-slate-300 bg-white">
                  <p className="text-[10px] font-semibold text-slate-500 uppercase">Pengumuman</p>
                  <p className="text-base font-bold text-slate-900 tabular-nums mt-0.5">
                    {selectedPeriode.total_pengumuman}
                  </p>
                </div>
                <div className="p-3 rounded-none border border-[#0B1E36]/30 bg-slate-50">
                  <p className="text-[10px] font-semibold text-[#0B1E36] uppercase">Total</p>
                  <p className="text-base font-bold text-[#0B1E36] tabular-nums mt-0.5">
                    {selectedPeriode.total_data}
                  </p>
                </div>
              </div>
              <p className="text-[10px] text-slate-500 mt-2 leading-relaxed">
                Mencakup <span className="font-semibold">Biro</span> (beasiswa calon, penerima, riwayat, struktur biro),{' '}
                <span className="font-semibold">Ormawa</span> (dokumen kegiatan, agenda, anggota, struktur organisasi), dan{' '}
                <span className="font-semibold">Pengumuman</span>.
              </p>
            </div>

            <div className="p-3 rounded-none border border-slate-300 bg-slate-50/70 text-[11px] text-slate-600 flex flex-col sm:flex-row sm:justify-between gap-1">
              <span>Dibuat: {formatTanggalWaktu(selectedPeriode.created_at)}</span>
              <span>Diperbarui: {formatTanggalWaktu(selectedPeriode.updated_at)}</span>
            </div>

            {!selectedPeriode.bisa_dihapus_permanen && (
              <div className="p-3 rounded-none border border-amber-200 bg-amber-50 text-[11px] text-amber-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>{alasanTidakBisaHapus(selectedPeriode)}</span>
              </div>
            )}

            <div className="flex flex-wrap justify-between items-center gap-2 pt-3 border-t border-slate-200">
              {(!selectedPeriode.is_active_biro || !selectedPeriode.is_active_ormawa) ? (
                <button
                  type="button"
                  onClick={() => bukaModalAktifkan(selectedPeriode, 'keduanya')}
                  className="px-4 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 rounded-none font-semibold text-xs cursor-pointer transition-colors"
                >
                  Aktifkan Biro &amp; Ormawa
                </button>
              ) : (
                <span />
              )}

              <button
                type="button"
                onClick={tutupModal}
                className="px-5 py-2 bg-[#0B1E36] hover:bg-[#13335C] text-white rounded-none font-semibold text-xs cursor-pointer transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ATUR MODUL & KUNCI ARSIP */}
      {activeModal === 'atur' && selectedPeriode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-lg rounded-none shadow-2xl overflow-hidden border border-slate-300">
            <div className="flex justify-between items-center px-6 py-4 bg-slate-50/90 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-none bg-[#0B1E36] text-white flex items-center justify-center shadow-sm shrink-0">
                  <SquarePen className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Atur Modul &amp; Kunci Arsip ({selectedPeriode.tahun})
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Atur tampil/sembunyi dan status baca-saja per modul tanpa menghapus data
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={tutupModal}
                disabled={isSubmitting}
                className="w-8 h-8 rounded-none hover:bg-slate-200/60 text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer disabled:opacity-50"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitAtur} className="p-6 space-y-4 text-xs">
              <div className="p-4 rounded-none border border-slate-300 bg-slate-50/60 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 inline-flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-slate-500" />
                    Modul Biro Kemahasiswaan
                  </span>
                  {selectedPeriode.is_active_biro && (
                    <span className="px-2 py-0.5 rounded-none text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Periode Aktif
                    </span>
                  )}
                </div>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsForm.tersedia_biro}
                    disabled={selectedPeriode.is_active_biro}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, tersedia_biro: e.target.checked })
                    }
                    className="w-4 h-4 mt-0.5 rounded-none border-slate-300 accent-[#0B1E36] cursor-pointer disabled:cursor-not-allowed"
                  />
                  <span>
                    <span className="block font-semibold text-slate-800">
                      Tampilkan di dropdown Biro
                    </span>
                    <span className="block text-[10px] text-slate-500">
                      {selectedPeriode.is_active_biro
                        ? 'Tidak dapat dimatikan selama masih menjadi periode aktif Biro.'
                        : 'Jika dimatikan, periode disembunyikan dari Portal Biro tanpa menghapus data historis.'}
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsForm.is_locked_biro}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, is_locked_biro: e.target.checked })
                    }
                    className="w-4 h-4 mt-0.5 rounded-none border-slate-300 accent-[#0B1E36] cursor-pointer"
                  />
                  <span>
                    <span className="block font-semibold text-slate-800">
                      Kunci Arsip Biro (Baca-Saja)
                    </span>
                    <span className="block text-[10px] text-slate-500">
                      Data tetap tampil dan bisa diekspor, namun tombol tambah/edit/hapus dinonaktifkan.
                    </span>
                  </span>
                </label>
              </div>

              <div className="p-4 rounded-none border border-slate-300 bg-slate-50/60 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 inline-flex items-center gap-2">
                    <Users className="w-4 h-4 text-slate-500" />
                    Modul Ormawa (BEM, BPM, MPM, UKM)
                  </span>
                  {selectedPeriode.is_active_ormawa && (
                    <span className="px-2 py-0.5 rounded-none text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                      Periode Aktif
                    </span>
                  )}
                </div>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsForm.tersedia_ormawa}
                    disabled={selectedPeriode.is_active_ormawa}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, tersedia_ormawa: e.target.checked })
                    }
                    className="w-4 h-4 mt-0.5 rounded-none border-slate-300 accent-[#0B1E36] cursor-pointer disabled:cursor-not-allowed"
                  />
                  <span>
                    <span className="block font-semibold text-slate-800">
                      Tampilkan di dropdown Ormawa
                    </span>
                    <span className="block text-[10px] text-slate-500">
                      {selectedPeriode.is_active_ormawa
                        ? 'Tidak dapat dimatikan selama masih menjadi periode aktif Ormawa.'
                        : 'Jika dimatikan, periode disembunyikan dari Portal Ormawa tanpa menghapus data lama.'}
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsForm.is_locked_ormawa}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, is_locked_ormawa: e.target.checked })
                    }
                    className="w-4 h-4 mt-0.5 rounded-none border-slate-300 accent-[#0B1E36] cursor-pointer"
                  />
                  <span>
                    <span className="block font-semibold text-slate-800">
                      Kunci Arsip Ormawa (Baca-Saja)
                    </span>
                    <span className="block text-[10px] text-slate-500">
                      Membatasi perubahan data anggota, dokumen, agenda, dan struktur organisasi.
                    </span>
                  </span>
                </label>
              </div>

              {((!settingsForm.tersedia_biro && selectedPeriode.total_biro > 0) ||
                (!settingsForm.tersedia_ormawa && selectedPeriode.total_ormawa > 0)) && (
                <div className="p-3 rounded-none bg-amber-50 border border-amber-300 text-amber-900 text-[11px] flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>
                    Periode ini memiliki data historis yang akan tetap tersimpan utuh di database dan hanya disembunyikan dari pilihan dropdown modul terkait.
                  </span>
                </div>
              )}

              {formError && (
                <div className="p-3 rounded-none bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="flex justify-between items-center pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={tutupModal}
                  disabled={isSubmitting}
                  className="px-5 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !hasSettingsChanges}
                  className="px-5 py-2.5 bg-[#0B1E36] hover:bg-[#13335C] text-white text-xs font-semibold rounded-none shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? 'Menyimpan...' : 'Simpan Pengaturan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI AKTIVASI */}
      {activeModal === 'aktifkan' && selectedPeriode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-none shadow-2xl p-6 border border-slate-300 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-none bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  Aktifkan {selectedPeriode.tahun} untuk {labelTargetAktivasi(targetAktivasi)}?
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                  {targetAktivasi === 'biro' && (
                    <>
                      Periode default Biro akan berpindah dari{' '}
                      <span className="font-bold text-slate-800">
                        {periodeAktifBiro?.tahun || '—'}
                      </span>{' '}
                      ke <span className="font-bold text-slate-800">{selectedPeriode.tahun}</span>{' '}
                      (sekaligus menyinkronkan flag global <code className="font-mono">aktif</code>).
                    </>
                  )}
                  {targetAktivasi === 'ormawa' && (
                    <>
                      Periode default Ormawa (BEM, BPM, MPM, UKM) akan berpindah dari{' '}
                      <span className="font-bold text-slate-800">
                        {periodeAktifOrmawa?.tahun || '—'}
                      </span>{' '}
                      ke <span className="font-bold text-slate-800">{selectedPeriode.tahun}</span>.
                    </>
                  )}
                  {targetAktivasi === 'keduanya' && (
                    <>
                      Periode default untuk <span className="font-bold text-slate-800">Biro &amp; Ormawa</span>{' '}
                      akan dipindahkan ke{' '}
                      <span className="font-bold text-slate-800">{selectedPeriode.tahun}</span>.
                    </>
                  )}
                </p>
              </div>
            </div>

            {((targetAktivasi === 'biro' && !selectedPeriode.tersedia_biro) ||
              (targetAktivasi === 'ormawa' && !selectedPeriode.tersedia_ormawa) ||
              (targetAktivasi === 'keduanya' &&
                (!selectedPeriode.tersedia_biro || !selectedPeriode.tersedia_ormawa))) && (
              <div className="p-3 rounded-none bg-slate-50 border border-slate-300 text-[11px] text-slate-700 flex items-start gap-2">
                <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                <span>
                  Periode yang sebelumnya tersembunyi akan otomatis ditampilkan kembali pada modul terkait.
                </span>
              </div>
            )}

            {formError && (
              <div className="p-3 rounded-none bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={tutupModal}
                className="py-2.5 border border-slate-300 text-slate-700 text-xs font-semibold rounded-none hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void handleKonfirmasiAktivasi()}
                className="py-2.5 bg-[#0B1E36] hover:bg-[#13335C] text-white text-xs font-semibold rounded-none shadow-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {isSubmitting ? 'Memproses...' : 'Ya, Aktifkan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS PERMANEN */}
      {activeModal === 'hapus' && selectedPeriode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <div className="animate-card-enter bg-white w-full max-w-md rounded-none shadow-2xl p-6 text-center border border-slate-300 space-y-4">
            <div className="my-2 flex justify-center">
              <div className="w-14 h-14 rounded-none bg-rose-50 border border-rose-300 flex items-center justify-center text-rose-600">
                <AlertTriangle className="w-7 h-7" />
              </div>
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900">
                Hapus permanen periode {selectedPeriode.tahun}?
              </h4>
              <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                Periode ini tidak sedang aktif dan tidak memiliki data terkait di Biro, Ormawa, maupun Pengumuman. Tindakan ini tidak dapat dibatalkan.
              </p>
            </div>

            {formError && (
              <div className="p-3 rounded-none bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium text-left flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={tutupModal}
                className="py-2.5 border border-slate-300 text-slate-700 text-xs font-semibold rounded-none hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void handleKonfirmasiHapus()}
                className="py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-none shadow-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {isSubmitting ? 'Menghapus...' : 'Ya, Hapus Permanen'}
              </button>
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

export default ManajemenPeriode;