import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, GraduationCap, Users } from 'lucide-react';
import { SidebarBiro } from './components/SidebarBiro';
import { endSession } from '../../utils/authStorage';
import { listScholarshipProfiles, listOrganizationProfiles, updateScholarshipProfile, updateOrganizationProfile, uploadOrganizationLogo } from '../../services/backend/profileService';
import type { ProfilBeasiswaItem, ProfilOrmawaItem, StatusPendaftaranBeasiswa } from '../../types/profil';

type JenisTab = 'beasiswa' | 'ormawa';

const inputClass =
  'w-full rounded-xl border border-slate-300 bg-slate-50/90 px-3.5 py-2.5 text-xs font-medium text-gray-800 placeholder:text-gray-400 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none transition-colors focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15';
const selectClass =
  'w-full appearance-none rounded-xl border border-slate-300 bg-slate-50/90 pl-3.5 pr-9 py-2.5 text-xs font-medium text-gray-800 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none transition-colors focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15 cursor-pointer';
const labelClass = 'mb-1.5 block text-[11px] font-bold text-gray-700';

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
    if (nama.includes('BEM') || role === 'BEM') return 1;
    return 2;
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

  const daftarAktif = useMemo(() => tab === 'beasiswa' ? beasiswa : ormawa, [tab, beasiswa, ormawa]);

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let aktif = true;
    const muatData = async () => {
      try {
        const [beasiswaData, ormawaData] = await Promise.all([listScholarshipProfiles(), listOrganizationProfiles()]);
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
      setFormOrmawa(item?.jenis === 'ormawa' ? { ...item, misi: [...item.misi], mediaSosial: [...item.mediaSosial], struktur: { ...item.struktur, koordinator: [...item.struktur.koordinator] } } : null);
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
      setBeasiswa((current) => current.map((item) => item.id === updatedNorm.id ? updatedNorm : item));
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
        urutkanOrmawa(current.map((item) => item.id === updated.id ? updated : item))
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
    setFormBeasiswa((current) => current ? { ...current, [key]: value } : current);
  };
  const updateOrmawa = <K extends keyof ProfilOrmawaItem>(key: K, value: ProfilOrmawaItem[K]) => {
    setFormOrmawa((current) => current ? { ...current, [key]: value } : current);
  };

  return (
    <div className="h-screen bg-[#F4F7FC] flex font-sans text-gray-800 relative overflow-hidden">
      <style>{`
        @keyframes sibeoCardEnter {
          0% {
            opacity: 0;
            transform: translateY(18px) scale(0.985);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        .animate-card-enter {
          opacity: 0;
          animation: sibeoCardEnter 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
      `}</style>

      {/* SIDEBAR TETAP (STILL) */}
      <SidebarBiro currentMenu="kelola-profil" onLogout={handleLogout} />

      {/* AREA KONTEN UTAMA (HANYA BAGIAN INI YANG SCROLL VERTIKAL) */}
      <main className="min-w-0 flex-1 h-full overflow-y-auto p-6 md:p-8 flex flex-col">
        <div
          style={{ animationDelay: '0ms' }}
          className="animate-card-enter mb-6"
        >
          <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
            MANAJEMEN KONTEN / PROFIL
          </p>
          <h1 className="mt-0.5 text-2xl font-bold text-gray-900">Kelola Profil</h1>
          <p className="mt-0.5 text-xs text-gray-500">
            Perbarui profil Beasiswa dan Ormawa yang ditampilkan kepada Visitor. Profil tidak dapat dihapus.
          </p>
        </div>

        {loading && <div className="mb-4 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-xs text-blue-700">Memuat profil dari Supabase...</div>}

        <div
          style={{ animationDelay: '80ms' }}
          className="animate-card-enter mb-5 flex flex-wrap gap-2.5"
        >
          <button
            type="button"
            onClick={() => pilihTab('beasiswa')}
            className={`cursor-pointer rounded-xl px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
              tab === 'beasiswa'
                ? 'bg-[#1B5299] text-white shadow-sm'
                : 'border border-gray-200/80 bg-white text-gray-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)]'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>Profil Beasiswa</span>
          </button>
          <button
            type="button"
            onClick={() => pilihTab('ormawa')}
            className={`cursor-pointer rounded-xl px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
              tab === 'ormawa'
                ? 'bg-[#1B5299] text-white shadow-sm'
                : 'border border-gray-200/80 bg-white text-gray-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)]'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Profil Ormawa</span>
          </button>
        </div>

        <div
          style={{ animationDelay: '160ms' }}
          className="animate-card-enter mb-24 grid grid-cols-1 items-start gap-6 xl:grid-cols-[290px_minmax(0,1fr)]"
        >
          <section className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
            <h2 className="mb-3 text-sm font-bold text-gray-900">
              Daftar {tab === 'beasiswa' ? 'Program Beasiswa' : 'Organisasi'}
            </h2>
            <div className="space-y-2">
              {daftarAktif.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full cursor-pointer rounded-xl border p-3.5 text-left text-xs transition-colors ${
                    selectedId === item.id
                      ? 'border-[#1B5299] bg-blue-50/70 text-[#1B5299]'
                      : 'border-slate-200/80 bg-slate-50/70 text-gray-800'
                  }`}
                >
                  <span className="block font-bold">{item.nama}</span>
                  <span className="mt-1 block text-[11px] font-medium text-gray-500">
                    {item.jenis === 'beasiswa' ? item.statusPendaftaran : item.pemilikRole.toUpperCase()}
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-4 text-[11px] leading-relaxed text-gray-400">
              Pilih profil untuk mengubah informasi. Identitas profil dan riwayat pembuatannya tetap dipertahankan.
            </p>
          </section>

          <section className="rounded-2xl border border-gray-200/80 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
            {pesan && (
              <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-700">
                {pesan}
              </div>
            )}
            {error && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            {tab === 'beasiswa' && formBeasiswa && (
              <form onSubmit={simpanBeasiswa} className="space-y-5">
                <div className="border-b border-gray-100 pb-4">
                  <h2 className="text-base font-bold text-gray-900">Informasi Profil Beasiswa</h2>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    Perubahan akan memperbarui profil program yang sama.
                  </p>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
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
                          updateBeasiswa('statusPendaftaran', e.target.value as StatusPendaftaranBeasiswa)
                        }
                      >
                        <option>Belum Dibuka</option>
                        <option>Dibuka</option>
                        <option>Ditutup</option>
                      </select>
                      <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                <Field label="Tentang Beasiswa">
                  <textarea
                    rows={5}
                    className={inputClass}
                    value={formBeasiswa.tentang}
                    onChange={(e) => updateBeasiswa('tentang', e.target.value)}
                  />
                </Field>
                <Field label="Persyaratan Umum (satu persyaratan per baris)">
                  <textarea
                    rows={5}
                    className={inputClass}
                    value={formBeasiswa.persyaratan.join('\n')}
                    onChange={(e) => updateBeasiswa('persyaratan', e.target.value.split('\n'))}
                    placeholder={'Mahasiswa aktif...\nIPK minimal...'}
                  />
                </Field>
                <Field label="Benefit">
                  <textarea
                    rows={4}
                    className={inputClass}
                    value={formBeasiswa.benefit}
                    onChange={(e) => updateBeasiswa('benefit', e.target.value)}
                  />
                </Field>
                <div className="flex justify-end border-t border-gray-200/80 pt-4">
                  <button
                    type="submit"
                    className="cursor-pointer rounded-xl bg-[#1B5299] px-5 py-2.5 text-xs font-semibold text-white shadow-sm"
                  >
                    Simpan Perubahan
                  </button>
                </div>
              </form>
            )}

            {tab === 'ormawa' && formOrmawa && (
              <form onSubmit={simpanOrmawa} className="space-y-5">
                <div className="border-b border-gray-100 pb-4">
                  <h2 className="text-base font-bold text-gray-900">Informasi Profil Ormawa</h2>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    Profil {formOrmawa.nama} · Pemilik: {formOrmawa.pemilikRole.toUpperCase()}
                  </p>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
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
                      className={`${inputClass} file:mr-3 file:rounded-lg file:border file:border-slate-300 file:bg-white file:px-2.5 file:py-1 file:text-[11px] file:font-semibold file:text-gray-800`}
                    />
                  </Field>
                </div>
                <Field label="Deskripsi Singkat">
                  <textarea
                    rows={3}
                    className={inputClass}
                    value={formOrmawa.deskripsi}
                    onChange={(e) => updateOrmawa('deskripsi', e.target.value)}
                  />
                </Field>
                <Field label="Visi">
                  <textarea
                    rows={3}
                    className={inputClass}
                    value={formOrmawa.visi}
                    onChange={(e) => updateOrmawa('visi', e.target.value)}
                  />
                </Field>
                <Field label="Misi (satu poin per baris)">
                  <textarea
                    rows={4}
                    className={inputClass}
                    value={formOrmawa.misi.join('\n')}
                    onChange={(e) => updateOrmawa('misi', e.target.value.split('\n'))}
                  />
                </Field>
                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                  <h3 className="mb-3 text-xs font-bold text-gray-900">Struktur Organisasi</h3>
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Ketua">
                      <input
                        className={inputClass}
                        value={formOrmawa.struktur.ketua}
                        onChange={(e) =>
                          updateOrmawa('struktur', { ...formOrmawa.struktur, ketua: e.target.value })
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
                  <div className="mt-4">
                    <Field label="Koordinator (satu nama/jabatan per baris)">
                      <textarea
                        rows={4}
                        className={inputClass}
                        value={formOrmawa.struktur.koordinator.join('\n')}
                        onChange={(e) =>
                          updateOrmawa('struktur', {
                            ...formOrmawa.struktur,
                            koordinator: e.target.value.split('\n'),
                          })
                        }
                        placeholder={'Koordinator Internal - Nama\nKoordinator Eksternal - Nama'}
                      />
                    </Field>
                  </div>
                </div>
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
                    className={inputClass}
                    value={formOrmawa.mediaSosial.join('\n')}
                    onChange={(e) => updateOrmawa('mediaSosial', e.target.value.split('\n'))}
                    placeholder="https://instagram.com/..."
                  />
                </Field>
                <div className="flex justify-end border-t border-gray-200/80 pt-4">
                  <button
                    type="submit"
                    className="cursor-pointer rounded-xl bg-[#1B5299] px-5 py-2.5 text-xs font-semibold text-white shadow-sm"
                  >
                    Simpan Perubahan
                  </button>
                </div>
              </form>
            )}

            {((tab === 'beasiswa' && !formBeasiswa) || (tab === 'ormawa' && !formOrmawa)) && (
              <p className="py-10 text-center text-xs text-gray-500">
                Belum ada profil yang dapat ditampilkan.
              </p>
            )}
          </section>
        </div>

        <footer className="mt-auto pt-6 border-t border-gray-200 text-[11px] text-gray-500 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/logo sibeo.jpeg"
              alt="Logo SI-BEO"
              className="w-8 h-8 object-contain rounded-xl bg-white p-0.5 shadow border border-gray-100"
            />
            <div>
              <span className="font-extrabold text-xs text-gray-900 tracking-tight block">SI-BEO</span>
              <span className="text-[10px] text-gray-400">Sistem Informasi Beasiswa &amp; Ormawa</span>
            </div>
          </div>
          <div className="text-center md:text-right text-xs text-gray-400">
            <p>© 2026 SI-BEO · Satu Akses, Beragam Peluang.</p>
          </div>
        </footer>
      </main>
    </div>
  );
};

export default KelolaProfil;