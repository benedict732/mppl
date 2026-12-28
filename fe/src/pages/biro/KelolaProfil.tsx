import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, GraduationCap, Users } from 'lucide-react';
import { SidebarBiro } from './components/SidebarBiro';
import { endSession } from '../../utils/authStorage';
import {
  listScholarshipProfiles,
  listOrganizationProfiles,
  updateScholarshipProfile,
  updateOrganizationProfile,
  uploadOrganizationLogo,
} from '../../services/backend/profileService';
import type {
  ProfilBeasiswaItem,
  ProfilOrmawaItem,
  StatusPendaftaranBeasiswa,
} from '../../types/profil';

type JenisTab = 'beasiswa' | 'ormawa';

const cardClass =
  'rounded-lg border border-slate-300 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.06),0_3px_8px_-2px_rgba(15,23,42,0.05)]';
const inputClass =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-400 shadow-[0_1px_1px_rgba(15,23,42,0.03)] outline-none transition-colors hover:border-slate-400 focus:border-[#0B1E36] focus:ring-1 focus:ring-[#0B1E36]/20';
const textareaClass = `${inputClass} leading-relaxed resize-y`;
const selectClass =
  'w-full appearance-none rounded-md border border-slate-300 bg-white pl-3 pr-9 py-2 text-xs font-medium text-slate-900 shadow-[0_1px_1px_rgba(15,23,42,0.03)] outline-none transition-colors hover:border-slate-400 focus:border-[#0B1E36] focus:ring-1 focus:ring-[#0B1E36]/20 cursor-pointer';
const fileInputClass =
  'w-full h-[34px] rounded-md border border-slate-300 bg-white px-1.5 py-1 text-[11px] font-medium text-slate-600 shadow-[0_1px_1px_rgba(15,23,42,0.03)] outline-none transition-colors hover:border-slate-400 focus:border-[#0B1E36] focus:ring-1 focus:ring-[#0B1E36]/20 cursor-pointer file:mr-2.5 file:h-[24px] file:py-0 file:leading-[22px] file:rounded file:border file:border-slate-300 file:bg-slate-100 file:px-3 file:text-[11px] file:font-semibold file:text-slate-700 file:cursor-pointer hover:file:bg-slate-200';
const labelClass = 'mb-1.5 block text-[11px] font-semibold tracking-[0.01em] text-slate-700';

const normalisasiNamaBeasiswa = (nama: string): string => {
  const bersih = nama.trim();
  const lower = bersih.toLowerCase();
  if (lower === 'kip' || lower === 'kip kuliah' || lower === 'program indonesia pintar') {
    return 'KIP Kuliah';
  }
  if (lower === 'vdmi' || lower === 'van deventer-maas indonesia') {
    return 'Van Deventer-Maas Indonesia';
  }
  if (
    lower === 'beasiswa kebanksentralan' ||
    lower === 'kebanksentralan' ||
    lower === 'program bantuan kebanksentralan'
  ) {
    return 'Program Bantuan Kebanksentralan';
  }
  return bersih;
};

const normalisasiPenyelenggaraBeasiswa = (namaBeasiswa: string, penyelenggara: string): string => {
  const namaNorm = normalisasiNamaBeasiswa(namaBeasiswa);
  const bersih = penyelenggara.trim();
  if (namaNorm === 'KIP Kuliah') {
    if (!bersih || /kemendik/i.test(bersih)) {
      return 'Pemerintah Republik Indonesia';
    }
  }
  return bersih;
};

const normalisasiItemBeasiswa = (item: ProfilBeasiswaItem): ProfilBeasiswaItem => {
  const namaNorm = normalisasiNamaBeasiswa(item.nama);
  return {
    ...item,
    nama: namaNorm,
    penyelenggara: normalisasiPenyelenggaraBeasiswa(namaNorm, item.penyelenggara),
  };
};

const urutkanOrmawa = (items: ProfilOrmawaItem[]): ProfilOrmawaItem[] => {
  const prioritas = (item: ProfilOrmawaItem): number => {
    const nama = item.nama.trim().toUpperCase();
    const role = item.pemilikRole.trim().toUpperCase();
    if (nama.includes('MPM') || role === 'MPM') return 0;
    if (nama.includes('BPM') || role === 'BPM') return 1;
    if (nama.includes('BEM') || role === 'BEM') return 2;
    if (nama.includes('UKM') || role === 'UKM') return 3;
    return 4;
  };
  return [...items].sort((a, b) => prioritas(a) - prioritas(b));
};

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="block"><span className={labelClass}>{label}</span>{children}</label>
);

const KelolaProfil: React.FC = () => {
  const [tab, setTab] = useState<JenisTab>('beasiswa');
  const [beasiswa, setBeasiswa] = useState<ProfilBeasiswaItem[]>([]);
  const [ormawa, setOrmawa] = useState<ProfilOrmawaItem[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [formBeasiswa, setFormBeasiswa] = useState<ProfilBeasiswaItem | null>(null);
  const [formOrmawa, setFormOrmawa] = useState<ProfilOrmawaItem | null>(null);
  const [pesan, setPesan] = useState('');
  const [error, setError] = useState('');

  const daftarAktif = useMemo(
    () => (tab === 'beasiswa' ? beasiswa : ormawa),
    [tab, beasiswa, ormawa]
  );

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let aktif = true;
    const muatData = async () => {
      try {
        const [beasiswaData, ormawaData] = await Promise.all([
          listScholarshipProfiles(),
          listOrganizationProfiles(),
        ]);
        if (!aktif) return;
        const daftarBeasiswa = beasiswaData.map(normalisasiItemBeasiswa);
        const daftarOrmawa = urutkanOrmawa(ormawaData);
        setBeasiswa(daftarBeasiswa);
        setOrmawa(daftarOrmawa);
        setSelectedId(daftarBeasiswa[0]?.id ?? '');
        setFormBeasiswa(daftarBeasiswa[0] ?? null);
      } catch (err) {
        if (aktif) setError(err instanceof Error ? err.message : 'Gagal memuat profil dari server.');
      } finally {
        if (aktif) setLoading(false);
      }
    };
    void muatData();
    return () => { aktif = false; };
  }, []);

  useEffect(() => {
    const item = daftarAktif.find((profil) => profil.id === selectedId);
    if (tab === 'beasiswa') {
      const itemNorm = item?.jenis === 'beasiswa' ? normalisasiItemBeasiswa(item) : null;
      setFormBeasiswa(
        itemNorm
          ? { ...itemNorm, persyaratan: [...itemNorm.persyaratan] }
          : null
      );
    } else {
      setFormOrmawa(
        item?.jenis === 'ormawa'
          ? {
              ...item,
              misi: [...item.misi],
              mediaSosial: [...item.mediaSosial],
              struktur: { ...item.struktur, koordinator: [...item.struktur.koordinator] },
            }
          : null
      );
    }
    setPesan('');
    setError('');
  // Form hanya dimuat ulang saat kategori atau profil yang dipilih berubah.
  // Pembaruan data setelah simpan tidak boleh menghapus pesan sukses atau draft form.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, selectedId]);

  const pilihTab = (jenis: JenisTab) => {
    setTab(jenis);
    const daftar = jenis === 'beasiswa' ? beasiswa : ormawa;
    setSelectedId(daftar[0]?.id ?? '');
  };

  const handleLogout = () => {
    endSession();
    window.location.href = '/biro/login';
  };

  const handleUploadLogoOrmawa = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !formOrmawa) return;
    const namaLower = file.name.toLowerCase();
    const tipeValid = file.type === 'image/jpeg' || file.type === 'image/jpg';
    const ekstensiValid = namaLower.endsWith('.jpg') || namaLower.endsWith('.jpeg');
    if (!tipeValid && !ekstensiValid) {
      setError('Logo organisasi harus berupa gambar berformat JPG atau JPEG.');
      setPesan(''); event.target.value = ''; return;
    }
    try {
      const uploaded = await uploadOrganizationLogo(file, formOrmawa.pemilikRole);
      updateOrmawa('logoUrl', uploaded.url);
      setError('');
      setPesan('Logo berhasil diunggah. Simpan profil untuk menerapkan perubahan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Logo gagal diunggah.');
      setPesan('');
    } finally { event.target.value = ''; }
  };

  const simpanBeasiswa = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!formBeasiswa) return;
    try {
      const namaNorm = normalisasiNamaBeasiswa(formBeasiswa.nama);
      const penyelenggaraNorm = normalisasiPenyelenggaraBeasiswa(
        namaNorm,
        formBeasiswa.penyelenggara
      );
      const updated = await updateScholarshipProfile(formBeasiswa.id, {
        nama: namaNorm,
        penyelenggara: penyelenggaraNorm,
        tentang: formBeasiswa.tentang,
        persyaratan: formBeasiswa.persyaratan.map((item) => item.trim()).filter(Boolean),
        benefit: formBeasiswa.benefit,
        tautanResmi: formBeasiswa.tautanResmi,
        statusPendaftaran: formBeasiswa.statusPendaftaran,
      });
      const updatedNorm = normalisasiItemBeasiswa(updated);
      setBeasiswa((current) => current.map((item) => (item.id === updatedNorm.id ? updatedNorm : item)));
      setFormBeasiswa(updatedNorm);
      setPesan('Profil beasiswa berhasil diperbarui.');
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Profil beasiswa gagal diperbarui.');
      setPesan('');
    }
  };

  const simpanOrmawa = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!formOrmawa) return;
    try {
      const updated = await updateOrganizationProfile(formOrmawa.pemilikRole, {
        nama: formOrmawa.nama,
        logoUrl: formOrmawa.logoUrl,
        deskripsi: formOrmawa.deskripsi,
        visi: formOrmawa.visi,
        misi: formOrmawa.misi.map((item) => item.trim()).filter(Boolean),
        struktur: {
          ketua: formOrmawa.struktur.ketua,
          wakilKetua: formOrmawa.struktur.wakilKetua,
          sekretaris: formOrmawa.struktur.sekretaris,
          bendahara: formOrmawa.struktur.bendahara,
          koordinator: formOrmawa.struktur.koordinator.map((item) => item.trim()).filter(Boolean),
        },
        email: formOrmawa.email,
        nomorKontak: formOrmawa.nomorKontak,
        mediaSosial: formOrmawa.mediaSosial.map((item) => item.trim()).filter(Boolean),
      });
      setOrmawa((current) =>
        urutkanOrmawa(current.map((item) => (item.id === updated.id ? updated : item)))
      );
      setFormOrmawa(updated);
      setPesan('Profil Ormawa berhasil diperbarui.');
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Profil Ormawa gagal diperbarui.');
      setPesan('');
    }
  };

  const updateBeasiswa = <K extends keyof ProfilBeasiswaItem>(key: K, value: ProfilBeasiswaItem[K]) => {
    setFormBeasiswa((current) => (current ? { ...current, [key]: value } : current));
  };
  const updateOrmawa = <K extends keyof ProfilOrmawaItem>(key: K, value: ProfilOrmawaItem[K]) => {
    setFormOrmawa((current) => (current ? { ...current, [key]: value } : current));
  };

  const isProfilUkm = formOrmawa ? formOrmawa.pemilikRole.trim().toLowerCase() === 'ukm' : false;

  return (
    <div className="h-screen bg-[#EDF1F6] flex font-sans text-slate-800 relative overflow-hidden">
      <style>{`
        @keyframes sibeoCardEnter {
          0% {
            opacity: 0;
            transform: translateY(8px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes sibeoPanelSwap {
          0% {
            opacity: 0.45;
            transform: translateY(4px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-card-enter {
          opacity: 0;
          animation: sibeoCardEnter 0.28s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
        .animate-panel-switch {
          animation: sibeoPanelSwap 0.2s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
      `}</style>

      {/* SIDEBAR TETAP (STILL) */}
      <SidebarBiro currentMenu="kelola-profil" onLogout={handleLogout} />

      {/* AREA KONTEN UTAMA (HANYA BAGIAN INI YANG SCROLL VERTIKAL) */}
      <main className="min-w-0 flex-1 h-full overflow-y-auto p-6 lg:p-8 flex flex-col">
        <header
          style={{ animationDelay: '0ms' }}
          className={`animate-card-enter ${cardClass} px-5 py-4 mb-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shrink-0`}
        >
          <div className="min-w-0 flex items-start gap-3">
            <span
              className="hidden sm:block w-1 h-11 rounded-sm bg-[#0B1E36] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-400 tracking-[0.02em]">
                MANAJEMEN KONTEN / PROFIL
              </p>
              <h1 className="text-lg sm:text-[21px] font-bold text-slate-900 tracking-[-0.02em] mt-0.5 leading-tight">
                Kelola Profil
              </h1>
              <p className="mt-0.5 text-xs text-slate-500">
                Perbarui profil Beasiswa dan Ormawa yang ditampilkan kepada Visitor. Profil tidak dapat dihapus.
              </p>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Kategori profil"
            className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-md gap-1 self-start lg:self-auto shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'beasiswa'}
              onClick={() => pilihTab('beasiswa')}
              className={`cursor-pointer rounded px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-2 transition-all ${
                tab === 'beasiswa'
                  ? 'bg-[#0B1E36] text-white shadow-[0_1px_2px_rgba(11,30,54,0.22)]'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Profil Beasiswa</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'ormawa'}
              onClick={() => pilihTab('ormawa')}
              className={`cursor-pointer rounded px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-2 transition-all ${
                tab === 'ormawa'
                  ? 'bg-[#0B1E36] text-white shadow-[0_1px_2px_rgba(11,30,54,0.22)]'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Profil Ormawa</span>
            </button>
          </div>
        </header>

        {loading && (
          <div className="mb-5 rounded-md border border-slate-300 border-l-[3px] border-l-[#0B1E36] bg-white px-4 py-3 text-xs font-medium text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.04)] shrink-0">
            Memuat profil dari Supabase...
          </div>
        )}

        <div
          style={{ animationDelay: '70ms' }}
          className="animate-card-enter mb-12 grid grid-cols-1 items-start gap-5 xl:grid-cols-[276px_minmax(0,1fr)] shrink-0"
        >
          <section className={`${cardClass} overflow-hidden xl:sticky xl:top-0`}>
            <div className="px-4 py-3.5 bg-slate-50/70 border-b border-slate-200">
              <h2 className="text-xs font-bold text-slate-900 tracking-[-0.01em]">
                Daftar {tab === 'beasiswa' ? 'Program Beasiswa' : 'Organisasi'}
              </h2>
            </div>

            <div className="divide-y divide-slate-200/80">
              {daftarAktif.map((item) => {
                const aktif = selectedId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`w-full cursor-pointer border-l-[3px] px-4 py-3.5 text-left transition-colors ${
                      aktif
                        ? 'border-l-[#0B1E36] bg-[#0B1E36]/[0.045]'
                        : 'border-l-transparent bg-white hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`block text-xs leading-snug ${
                        aktif ? 'font-bold text-[#0B1E36]' : 'font-semibold text-slate-800'
                      }`}
                    >
                      {item.nama}
                    </span>
                    <span
                      className={`mt-1 block text-[10px] font-semibold uppercase tracking-[0.06em] ${
                        aktif ? 'text-[#0B1E36]/70' : 'text-slate-400'
                      }`}
                    >
                      {item.jenis === 'beasiswa' ? item.statusPendaftaran : item.pemilikRole.toUpperCase()}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="px-4 py-3 bg-slate-50/60 border-t border-slate-200">
              <p className="text-[11px] leading-relaxed text-slate-500">
                Pilih profil untuk mengubah informasi. Identitas profil dan riwayat pembuatannya tetap dipertahankan.
              </p>
            </div>
          </section>

          <section className={`${cardClass} overflow-hidden`}>
            {(pesan || error) && (
              <div className="px-6 pt-5 space-y-2.5">
                {pesan && (
                  <div className="rounded-md border border-emerald-200 border-l-[3px] border-l-emerald-600 bg-emerald-50/70 px-4 py-2.5 text-xs font-medium text-emerald-800">
                    {pesan}
                  </div>
                )}
                {error && (
                  <div className="rounded-md border border-rose-200 border-l-[3px] border-l-rose-600 bg-rose-50/70 px-4 py-2.5 text-xs font-medium text-rose-800">
                    {error}
                  </div>
                )}
              </div>
            )}

            <div key={`${tab}-${selectedId}`} className="animate-panel-switch">
              {tab === 'beasiswa' && formBeasiswa && (
                <form onSubmit={simpanBeasiswa}>
                  <div className="px-6 py-4 border-b border-slate-200 bg-white">
                    <h2 className="text-[15px] font-bold text-slate-900 tracking-[-0.015em]">
                      Informasi Profil Beasiswa
                    </h2>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Perubahan akan memperbarui profil program yang sama.
                    </p>
                  </div>

                  <div className="divide-y divide-slate-200/80">
                    <div className="px-6 py-5 grid gap-4 md:grid-cols-2">
                      <Field label="Nama Beasiswa">
                        <input
                          className={inputClass}
                          value={formBeasiswa.nama}
                          onChange={(e) => updateBeasiswa('nama', e.target.value)}
                          required
                        />
                      </Field>
                      <Field label="Penyelenggara">
                        <input
                          className={inputClass}
                          value={formBeasiswa.penyelenggara}
                          onChange={(e) => updateBeasiswa('penyelenggara', e.target.value)}
                          required
                        />
                      </Field>
                      <Field label="Status Pendaftaran">
                        <div className="relative">
                          <select
                            className={selectClass}
                            value={formBeasiswa.statusPendaftaran}
                            onChange={(e) =>
                              updateBeasiswa(
                                'statusPendaftaran',
                                e.target.value as StatusPendaftaranBeasiswa
                              )
                            }
                          >
                            <option>Belum Dibuka</option>
                            <option>Dibuka</option>
                            <option>Ditutup</option>
                          </select>
                          <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                      </Field>
                      <Field label="Tautan Resmi">
                        <input
                          type="url"
                          className={inputClass}
                          value={formBeasiswa.tautanResmi}
                          onChange={(e) => updateBeasiswa('tautanResmi', e.target.value)}
                          placeholder="https://..."
                        />
                      </Field>
                    </div>

                    <div className="px-6 py-5 space-y-4 bg-slate-50/35">
                      <Field label="Tentang Beasiswa">
                        <textarea
                          rows={4}
                          className={textareaClass}
                          value={formBeasiswa.tentang}
                          onChange={(e) => updateBeasiswa('tentang', e.target.value)}
                        />
                      </Field>
                      <div className="grid gap-4 lg:grid-cols-2">
                        <Field label="Persyaratan Umum (satu persyaratan per baris)">
                          <textarea
                            rows={5}
                            className={textareaClass}
                            value={formBeasiswa.persyaratan.join('\n')}
                            onChange={(e) => updateBeasiswa('persyaratan', e.target.value.split('\n'))}
                            placeholder={'Mahasiswa aktif...\nIPK minimal...'}
                          />
                        </Field>
                        <Field label="Benefit">
                          <textarea
                            rows={5}
                            className={textareaClass}
                            value={formBeasiswa.benefit}
                            onChange={(e) => updateBeasiswa('benefit', e.target.value)}
                          />
                        </Field>
                      </div>
                    </div>
                  </div>

                  <div className="px-6 py-4 bg-slate-50/80 border-t border-slate-200 flex justify-end">
                    <button
                      type="submit"
                      className="cursor-pointer rounded-md bg-[#0B1E36] hover:bg-[#13335C] px-5 py-2.5 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(11,30,54,0.22)] transition-colors"
                    >
                      Simpan Perubahan
                    </button>
                  </div>
                </form>
              )}

              {tab === 'ormawa' && formOrmawa && (
                <form onSubmit={simpanOrmawa}>
                  <div className="px-6 py-4 border-b border-slate-200 bg-white">
                    <h2 className="text-[15px] font-bold text-slate-900 tracking-[-0.015em]">
                      Informasi Profil Ormawa
                    </h2>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Profil {formOrmawa.nama} · Pemilik: {formOrmawa.pemilikRole.toUpperCase()}
                    </p>
                  </div>

                  <div className="divide-y divide-slate-200/80">
                    <div className="px-6 py-5 grid gap-4 md:grid-cols-2 items-start">
                      <Field label="Nama Organisasi">
                        <input
                          className={inputClass}
                          value={formOrmawa.nama}
                          onChange={(e) => updateOrmawa('nama', e.target.value)}
                          required
                        />
                      </Field>
                      <Field label="Logo Organisasi (JPG / JPEG)">
                        <input
                          type="file"
                          accept=".jpg,.jpeg,image/jpeg"
                          onChange={handleUploadLogoOrmawa}
                          className={fileInputClass}
                        />
                      </Field>
                    </div>

                    <div className="px-6 py-5 space-y-4 bg-slate-50/35">
                      <Field label="Deskripsi Singkat">
                        <textarea
                          rows={3}
                          className={textareaClass}
                          value={formOrmawa.deskripsi}
                          onChange={(e) => updateOrmawa('deskripsi', e.target.value)}
                        />
                      </Field>
                      <div className="grid gap-4 lg:grid-cols-2">
                        <Field label="Visi">
                          <textarea
                            rows={4}
                            className={textareaClass}
                            value={formOrmawa.visi}
                            onChange={(e) => updateOrmawa('visi', e.target.value)}
                          />
                        </Field>
                        <Field label="Misi (satu poin per baris)">
                          <textarea
                            rows={4}
                            className={textareaClass}
                            value={formOrmawa.misi.join('\n')}
                            onChange={(e) => updateOrmawa('misi', e.target.value.split('\n'))}
                          />
                        </Field>
                      </div>
                    </div>

                    <div className="px-6 py-5">
                      <h3 className="mb-4 pb-2 border-b border-slate-200 text-[11px] font-bold uppercase tracking-[0.07em] text-slate-600">
                        Struktur Organisasi
                      </h3>
                      {!isProfilUkm && (
                        <div className="grid gap-4 md:grid-cols-2">
                          <Field label="Ketua">
                            <input
                              className={inputClass}
                              value={formOrmawa.struktur.ketua}
                              onChange={(e) =>
                                updateOrmawa('struktur', {
                                  ...formOrmawa.struktur,
                                  ketua: e.target.value,
                                })
                              }
                            />
                          </Field>
                          <Field label="Wakil Ketua">
                            <input
                              className={inputClass}
                              value={formOrmawa.struktur.wakilKetua}
                              onChange={(e) =>
                                updateOrmawa('struktur', {
                                  ...formOrmawa.struktur,
                                  wakilKetua: e.target.value,
                                })
                              }
                            />
                          </Field>
                          <Field label="Sekretaris">
                            <input
                              className={inputClass}
                              value={formOrmawa.struktur.sekretaris}
                              onChange={(e) =>
                                updateOrmawa('struktur', {
                                  ...formOrmawa.struktur,
                                  sekretaris: e.target.value,
                                })
                              }
                            />
                          </Field>
                          <Field label="Bendahara">
                            <input
                              className={inputClass}
                              value={formOrmawa.struktur.bendahara}
                              onChange={(e) =>
                                updateOrmawa('struktur', {
                                  ...formOrmawa.struktur,
                                  bendahara: e.target.value,
                                })
                              }
                            />
                          </Field>
                        </div>
                      )}
                      <div className={!isProfilUkm ? 'mt-4' : ''}>
                        <Field label="Koordinator (satu nama/jabatan per baris)">
                          <textarea
                            rows={4}
                            className={textareaClass}
                            value={formOrmawa.struktur.koordinator.join('\n')}
                            onChange={(e) =>
                              updateOrmawa('struktur', {
                                ...formOrmawa.struktur,
                                koordinator: e.target.value.split('\n'),
                              })
                            }
                            placeholder={
                              isProfilUkm
                                ? 'UKM Olahraga - Nama Koordinator\nUKM Seni - Nama Koordinator'
                                : 'Koordinator Internal - Nama\nKoordinator Eksternal - Nama'
                            }
                          />
                        </Field>
                      </div>
                    </div>

                    <div className="px-6 py-5 space-y-4 bg-slate-50/35">
                      <div className="grid gap-4 md:grid-cols-2">
                        <Field label="Email">
                          <input
                            type="email"
                            className={inputClass}
                            value={formOrmawa.email}
                            onChange={(e) => updateOrmawa('email', e.target.value)}
                          />
                        </Field>
                        <Field label="Nomor Kontak">
                          <input
                            className={inputClass}
                            value={formOrmawa.nomorKontak}
                            onChange={(e) => updateOrmawa('nomorKontak', e.target.value)}
                          />
                        </Field>
                      </div>
                      <Field label="Media Sosial (satu tautan per baris)">
                        <textarea
                          rows={3}
                          className={textareaClass}
                          value={formOrmawa.mediaSosial.join('\n')}
                          onChange={(e) => updateOrmawa('mediaSosial', e.target.value.split('\n'))}
                          placeholder="https://instagram.com/..."
                        />
                      </Field>
                    </div>
                  </div>

                  <div className="px-6 py-4 bg-slate-50/80 border-t border-slate-200 flex justify-end">
                    <button
                      type="submit"
                      className="cursor-pointer rounded-md bg-[#0B1E36] hover:bg-[#13335C] px-5 py-2.5 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(11,30,54,0.22)] transition-colors"
                    >
                      Simpan Perubahan
                    </button>
                  </div>
                </form>
              )}

              {((tab === 'beasiswa' && !formBeasiswa) || (tab === 'ormawa' && !formOrmawa)) && (
                <p className="py-12 px-6 text-center text-xs text-slate-500">
                  Belum ada profil yang dapat ditampilkan.
                </p>
              )}
            </div>
          </section>
        </div>

        <footer className="mt-auto pt-5 border-t border-slate-300 text-[11px] text-slate-500 flex flex-col md:flex-row justify-between items-center gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <img
              src="/logo sibeo.jpeg"
              alt="Logo SI-BEO"
              className="w-8 h-8 object-contain rounded-md bg-white p-0.5 border border-slate-300"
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
    </div>
  );
};

export default KelolaProfil;