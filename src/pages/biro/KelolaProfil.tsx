import React, { useEffect, useMemo, useState } from 'react';
import { endSession } from '../../utils/authStorage';
import {
  ambilSemuaProfilBeasiswa,
  ambilSemuaProfilOrmawa,
  perbaruiProfilBeasiswa,
  perbaruiProfilOrmawa,
} from '../../utils/profilStorage';
import type { ProfilBeasiswaItem, ProfilOrmawaItem, StatusPendaftaranBeasiswa } from '../../types/profil';

type JenisTab = 'beasiswa' | 'ormawa';

const inputClass = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100';
const labelClass = 'mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500';

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="block"><span className={labelClass}>{label}</span>{children}</label>
);

const KelolaProfil: React.FC = () => {
  const [isBeasiswaOpen, setIsBeasiswaOpen] = useState(false);
  const [tab, setTab] = useState<JenisTab>('beasiswa');
  const [beasiswa, setBeasiswa] = useState<ProfilBeasiswaItem[]>([]);
  const [ormawa, setOrmawa] = useState<ProfilOrmawaItem[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [formBeasiswa, setFormBeasiswa] = useState<ProfilBeasiswaItem | null>(null);
  const [formOrmawa, setFormOrmawa] = useState<ProfilOrmawaItem | null>(null);
  const [pesan, setPesan] = useState('');
  const [error, setError] = useState('');
  const [logoutOpen, setLogoutOpen] = useState(false);

  const daftarAktif = useMemo(() => tab === 'beasiswa' ? beasiswa : ormawa, [tab, beasiswa, ormawa]);

  const muatData = () => {
    const daftarBeasiswa = ambilSemuaProfilBeasiswa();
    const daftarOrmawa = ambilSemuaProfilOrmawa();
    setBeasiswa(daftarBeasiswa);
    setOrmawa(daftarOrmawa);
    return { daftarBeasiswa, daftarOrmawa };
  };

  useEffect(() => {
    const data = muatData();
    setSelectedId(data.daftarBeasiswa[0]?.id ?? '');
    setFormBeasiswa(data.daftarBeasiswa[0] ?? null);
  }, []);

  useEffect(() => {
    const item = daftarAktif.find((profil) => profil.id === selectedId);
    if (tab === 'beasiswa') {
      setFormBeasiswa(item?.jenis === 'beasiswa' ? { ...item, persyaratan: [...item.persyaratan] } : null);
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

  const simpanBeasiswa = (event: React.FormEvent) => {
    event.preventDefault();
    if (!formBeasiswa) return;
    try {
      const updated = perbaruiProfilBeasiswa(formBeasiswa.id, {
        nama: formBeasiswa.nama,
        penyelenggara: formBeasiswa.penyelenggara,
        tentang: formBeasiswa.tentang,
        persyaratan: formBeasiswa.persyaratan.map((item) => item.trim()).filter(Boolean),
        benefit: formBeasiswa.benefit,
        tautanResmi: formBeasiswa.tautanResmi,
        statusPendaftaran: formBeasiswa.statusPendaftaran,
      });
      setBeasiswa((current) => current.map((item) => item.id === updated.id ? updated : item));
      setFormBeasiswa(updated);
      setPesan('Profil beasiswa berhasil diperbarui.');
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Profil beasiswa gagal diperbarui.');
      setPesan('');
    }
  };

  const simpanOrmawa = (event: React.FormEvent) => {
    event.preventDefault();
    if (!formOrmawa) return;
    try {
      const updated = perbaruiProfilOrmawa(formOrmawa.id, {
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
      setOrmawa((current) => current.map((item) => item.id === updated.id ? updated : item));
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
    <div className="h-screen bg-[#F4F7FC] flex font-sans text-slate-800 relative overflow-hidden">

      {/* SIDEBAR TETAP (STILL) TANPA SCROLLBAR */}
      <aside className="w-64 h-full bg-[#0B1E36] text-white flex flex-col justify-between p-4 shrink-0 overflow-hidden">
        <div>
          <div className="mb-7 flex items-center gap-3 px-2 pt-2">
            <img
              src="/logo.jpg"
              alt="Logo Kampus"
              className="h-9 w-9 shrink-0 rounded-lg bg-white p-0.5 object-contain shadow"
            />
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-blue-300">
                KEMAHASISWAAN
              </span>
              <span className="mt-0.5 block text-xs text-slate-400">Portal Manajemen</span>
            </div>
          </div>

          <nav className="space-y-1 text-xs">
            <a
              href="/biro/dashboard"
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-slate-300 transition hover:bg-white/5 hover:text-white"
            >
              <span>📊</span>
              <span>Dashboard</span>
            </a>

            {/* ACCORDION DATA BEASISWA */}
            <div>
              <button
                type="button"
                onClick={() => setIsBeasiswaOpen(!isBeasiswaOpen)}
                className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2.5 text-left text-slate-300 transition hover:bg-white/5"
              >
                <div className="flex items-center gap-3">
                  <span>🎓</span>
                  <span>Data Beasiswa</span>
                </div>
                <span className="text-[10px]">{isBeasiswaOpen ? '▲' : '▼'}</span>
              </button>

              {isBeasiswaOpen && (
                <div className="ml-6 mt-1 space-y-1 border-l border-blue-400/30 pl-3">
                  <a
                    href="/biro/beasiswa/penerima"
                    className="block py-1.5 px-2 text-xs text-slate-300 transition hover:text-white"
                  >
                    › Data Penerima
                  </a>
                  <a
                    href="/biro/beasiswa/calon"
                    className="block py-1.5 px-2 text-xs text-slate-300 transition hover:text-white"
                  >
                    › Data Calon Penerima
                  </a>
                </div>
              )}
            </div>

            <a
              href="/biro/ormawa"
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-slate-300 transition hover:bg-white/5 hover:text-white"
            >
              <span>👥</span>
              <span>Data Ormawa</span>
            </a>

            <a
              href="/biro/pengumuman"
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-slate-300 transition hover:bg-white/5 hover:text-white"
            >
              <span>📢</span>
              <span>Pengumuman</span>
            </a>

            <a
              href="/biro/agenda-kegiatan"
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-slate-300 transition hover:bg-white/5 hover:text-white"
            >
              <span>📅</span>
              <span>Kegiatan</span>
            </a>

            <a
              href="/biro/proposal"
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-slate-300 transition hover:bg-white/5 hover:text-white"
            >
              <span>📄</span>
              <span>Proposal &amp; Laporan</span>
            </a>

            <a
              href="/biro/manajemen-akun"
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-slate-300 transition hover:bg-white/5 hover:text-white"
            >
              <span>👤</span>
              <span>Manajemen Akun</span>
            </a>

            <a
              href="/biro/kelola-profil"
              className="flex items-center gap-3 rounded-lg bg-blue-600/30 px-3 py-2.5 font-semibold text-blue-200 transition"
            >
              <span>✏️</span>
              <span>Kelola Profil</span>
            </a>

            <a
              href="/biro/struktur"
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-slate-300 transition hover:bg-white/5 hover:text-white"
            >
              <span>🌿</span>
              <span>Struktur Kepengurusan</span>
            </a>
          </nav>
        </div>

        <div className="mt-6 border-t border-gray-700/50 pt-4">
          <button
            type="button"
            onClick={() => setLogoutOpen(true)}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-red-600 px-3 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-red-700"
          >
            <span>🚪</span>
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* AREA KONTEN UTAMA (HANYA BAGIAN INI YANG SCROLL VERTIKAL) */}
      <main className="min-w-0 flex-1 h-full overflow-y-auto p-5 md:p-8 flex flex-col">
        <div className="mb-6">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            MANAJEMEN KONTEN / PROFIL
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Kelola Profil</h1>
          <p className="mt-1 text-sm text-slate-500">
            Perbarui profil Beasiswa dan Ormawa yang ditampilkan kepada Visitor. Profil tidak dapat dihapus.
          </p>
        </div>

        <div className="mb-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => pilihTab('beasiswa')}
            className={`cursor-pointer rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
              tab === 'beasiswa'
                ? 'bg-blue-700 text-white shadow'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            🎓 Profil Beasiswa
          </button>
          <button
            type="button"
            onClick={() => pilihTab('ormawa')}
            className={`cursor-pointer rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
              tab === 'ormawa'
                ? 'bg-blue-700 text-white shadow'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            👥 Profil Ormawa
          </button>
        </div>

        <div className="mb-24 grid grid-cols-1 items-start gap-5 xl:grid-cols-[280px_minmax(0,1fr)]">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-sm font-bold text-slate-800">
              Daftar {tab === 'beasiswa' ? 'Program Beasiswa' : 'Organisasi'}
            </h2>
            <div className="space-y-2">
              {daftarAktif.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full cursor-pointer rounded-xl border p-3 text-left text-sm transition ${
                    selectedId === item.id
                      ? 'border-blue-500 bg-blue-50 text-blue-800'
                      : 'border-slate-100 bg-slate-50 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <span className="block font-semibold">{item.nama}</span>
                  <span className="mt-1 block text-[11px] text-slate-500">
                    {item.jenis === 'beasiswa' ? item.statusPendaftaran : item.pemilikRole.toUpperCase()}
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-4 text-[11px] leading-relaxed text-slate-400">
              Pilih profil untuk mengubah informasi. Identitas profil dan riwayat pembuatannya tetap dipertahankan.
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
            {pesan && (
              <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                {pesan}
              </div>
            )}
            {error && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            {tab === 'beasiswa' && formBeasiswa && (
              <form onSubmit={simpanBeasiswa} className="space-y-5">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Informasi Profil Beasiswa</h2>
                  <p className="text-xs text-slate-500">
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
                    <select
                      className={inputClass}
                      value={formBeasiswa.statusPendaftaran}
                      onChange={(e) =>
                        updateBeasiswa('statusPendaftaran', e.target.value as StatusPendaftaranBeasiswa)
                      }
                    >
                      <option>Belum Dibuka</option>
                      <option>Dibuka</option>
                      <option>Ditutup</option>
                    </select>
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
                <div className="flex justify-end border-t border-slate-100 pt-4">
                  <button
                    type="submit"
                    className="cursor-pointer rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800"
                  >
                    Simpan Perubahan
                  </button>
                </div>
              </form>
            )}

            {tab === 'ormawa' && formOrmawa && (
              <form onSubmit={simpanOrmawa} className="space-y-5">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Informasi Profil Ormawa</h2>
                  <p className="text-xs text-slate-500">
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
                  <Field label="URL Logo Organisasi">
                    <input
                      type="url"
                      className={inputClass}
                      value={formOrmawa.logoUrl}
                      onChange={(e) => updateOrmawa('logoUrl', e.target.value)}
                      placeholder="https://..."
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
                <div className="rounded-xl border border-slate-200 p-4">
                  <h3 className="mb-3 text-sm font-bold">Struktur Organisasi</h3>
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
                <div className="flex justify-end border-t border-slate-100 pt-4">
                  <button
                    type="submit"
                    className="cursor-pointer rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800"
                  >
                    Simpan Perubahan
                  </button>
                </div>
              </form>
            )}

            {((tab === 'beasiswa' && !formBeasiswa) || (tab === 'ormawa' && !formOrmawa)) && (
              <p className="py-10 text-center text-sm text-slate-500">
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

      {logoutOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-gray-100 bg-white p-6 text-center shadow-2xl">
            <div className="my-3 flex justify-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full border-4 border-red-50 bg-red-100 text-2xl font-black text-red-600">
                🚪
              </div>
            </div>
            <h4 className="mb-1 text-base font-bold text-gray-900">Konfirmasi Keluar</h4>
            <p className="mb-5 px-2 text-xs text-gray-500">
              Apakah Anda yakin ingin keluar dari sesi admin{' '}
              <strong className="text-gray-800">Biro Kemahasiswaan SI-BEO</strong>?
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setLogoutOpen(false)}
                className="cursor-pointer rounded-xl border border-gray-300 py-2.5 text-xs font-semibold text-gray-700 transition hover:bg-gray-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="cursor-pointer rounded-xl bg-red-600 py-2.5 text-xs font-semibold text-white shadow transition hover:bg-red-700"
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default KelolaProfil;