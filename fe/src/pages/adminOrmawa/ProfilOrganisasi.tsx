import React, { useEffect, useState } from 'react';
import { SidebarAdmin } from './components/SidebarAdmin';
import { getActiveSession } from '../../utils/authStorage';
import { listOrganizationProfiles, updateOrganizationProfile } from '../../services/backend/profileService';
import type { ProfilOrmawaItem } from '../../types/profil';

const inputClass =
  'w-full rounded-xl border border-slate-300 bg-slate-50/90 px-3.5 py-2.5 text-xs font-medium text-gray-800 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] outline-none transition-colors focus:bg-white focus:border-[#1B5299] focus:ring-2 focus:ring-[#1B5299]/15';
const labelClass =
  'mb-1.5 block text-[11px] font-bold text-gray-700';

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="block">
    <span className={labelClass}>{label}</span>
    {children}
  </label>
);

const ProfilOrganisasi: React.FC = () => {
  const role = getActiveSession()?.role;
  const [profil, setProfil] = useState<ProfilOrmawaItem | null>(null);
  const [pesan, setPesan] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let aktif = true;
    const muat = async () => {
      if (role !== 'bem' && role !== 'bpm' && role !== 'mpm' && role !== 'ukm') { setLoading(false); return; }
      try {
        const profiles = await listOrganizationProfiles();
        if (aktif) setProfil(profiles.find((item) => item.pemilikRole === role) ?? null);
      } catch (err) {
        if (aktif) setError(err instanceof Error ? err.message : 'Gagal memuat profil organisasi.');
      } finally { if (aktif) setLoading(false); }
    };
    void muat();
    return () => { aktif = false; };
  }, [role]);

  const update = <K extends keyof ProfilOrmawaItem>(key: K, value: ProfilOrmawaItem[K]) => {
    setProfil((current) => (current ? { ...current, [key]: value } : current));
    setPesan('');
    setError('');
  };

  const simpan = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!profil) return;
    try {
      const updated = await updateOrganizationProfile(profil.pemilikRole, {
        nama: profil.nama.trim(),
        logoUrl: profil.logoUrl.trim(),
        deskripsi: profil.deskripsi.trim(),
        visi: profil.visi.trim(),
        misi: profil.misi.map((item) => item.trim()).filter(Boolean),
        struktur: {
          ketua: profil.struktur.ketua.trim(),
          wakilKetua: profil.struktur.wakilKetua.trim(),
          sekretaris: profil.struktur.sekretaris.trim(),
          bendahara: profil.struktur.bendahara.trim(),
          koordinator: profil.struktur.koordinator.map((item) => item.trim()).filter(Boolean),
        },
        email: profil.email.trim(),
        nomorKontak: profil.nomorKontak.trim(),
        mediaSosial: profil.mediaSosial.map((item) => item.trim()).filter(Boolean),
      });
      setProfil(updated);
      setPesan('Profil organisasi berhasil diperbarui. Perubahan akan digunakan pada halaman Visitor.');
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Profil organisasi gagal diperbarui.');
      setPesan('');
    }
  };

  if (role !== 'bem' && role !== 'bpm' && role !== 'mpm' && role !== 'ukm') {
    return (
      <div className="min-h-screen p-8 text-xs font-medium text-red-700">
        Sesi Ormawa tidak valid. Silakan masuk kembali.
      </div>
    );
  }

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

      <SidebarAdmin currentMenu="profil-organisasi" />

      <main className="min-w-0 flex-1 h-full overflow-y-auto p-6 md:p-8 flex flex-col">
        {loading && <div className="mb-4 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-xs text-blue-700">Memuat profil organisasi...</div>}
        <div
          style={{ animationDelay: '0ms' }}
          className="animate-card-enter mb-6 shrink-0"
        >
          <p className="text-[10px] text-gray-400 uppercase font-semibold tracking-wider">
            PROFIL ORGANISASI / PENGELOLAAN
          </p>
          <h1 className="text-2xl font-bold text-gray-900 mt-0.5">
            Profil Organisasi
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Perbarui informasi organisasi yang ditampilkan kepada Visitor. Kamu hanya dapat mengelola profil organisasi sendiri.
          </p>
        </div>

        {!profil ? (
          <section
            style={{ animationDelay: '80ms' }}
            className="animate-card-enter rounded-2xl border border-amber-200 bg-amber-50 p-5 text-xs font-medium text-amber-800 mb-20 shrink-0"
          >
            Profil organisasi untuk akun ini belum tersedia. Hubungi Biro Kemahasiswaan.
          </section>
        ) : (
          <form onSubmit={simpan} className="space-y-6 mb-20 shrink-0">
            {pesan && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700">
                {pesan}
              </div>
            )}
            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
                {error}
              </div>
            )}

            <section
              style={{ animationDelay: '80ms' }}
              className="animate-card-enter rounded-2xl border border-gray-200/80 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)]"
            >
              <div className="mb-4 flex flex-wrap items-start justify-between gap-2 border-b border-gray-100 pb-3.5">
                <div>
                  <h2 className="text-sm font-bold text-gray-900">Informasi Utama</h2>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    Profil {profil.pemilikRole.toUpperCase()} · ID profil: {profil.id}
                  </p>
                </div>
                <span className="rounded-full bg-blue-50 border border-blue-100 px-3 py-1 text-[10px] font-semibold text-[#1B5299]">
                  Profil permanen
                </span>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Nama Organisasi">
                  <input
                    className={inputClass}
                    value={profil.nama}
                    onChange={(e) => update('nama', e.target.value)}
                    required
                  />
                </Field>
                <Field label="URL Logo Organisasi">
                  <input
                    type="url"
                    className={inputClass}
                    value={profil.logoUrl}
                    onChange={(e) => update('logoUrl', e.target.value)}
                    placeholder="https://..."
                  />
                </Field>
              </div>

              {profil.logoUrl && (
                <div className="mt-4 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <img
                    src={profil.logoUrl}
                    alt="Pratinjau logo organisasi"
                    className="h-14 w-14 rounded-xl border border-slate-200 bg-white object-contain p-1 shrink-0"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                  <span className="text-xs text-gray-500">Pratinjau logo organisasi</span>
                </div>
              )}

              <div className="mt-4">
                <Field label="Deskripsi Singkat">
                  <textarea
                    rows={4}
                    className={inputClass}
                    value={profil.deskripsi}
                    onChange={(e) => update('deskripsi', e.target.value)}
                    placeholder="Jelaskan gambaran umum dan peran organisasi..."
                  />
                </Field>
              </div>
            </section>

            <section
              style={{ animationDelay: '140ms' }}
              className="animate-card-enter rounded-2xl border border-gray-200/80 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)]"
            >
              <div className="mb-4 border-b border-gray-100 pb-3.5">
                <h2 className="text-sm font-bold text-gray-900">Visi dan Misi</h2>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Arah gerak dan misi utama organisasi
                </p>
              </div>

              <div className="space-y-4">
                <Field label="Visi">
                  <textarea
                    rows={3}
                    className={inputClass}
                    value={profil.visi}
                    onChange={(e) => update('visi', e.target.value)}
                    placeholder="Tuliskan visi organisasi..."
                  />
                </Field>
                <Field label="Misi (satu poin per baris)">
                  <textarea
                    rows={5}
                    className={inputClass}
                    value={profil.misi.join('\n')}
                    onChange={(e) => update('misi', e.target.value.split('\n'))}
                    placeholder={'Misi pertama...\nMisi kedua...'}
                  />
                </Field>
              </div>
            </section>

            <section
              style={{ animationDelay: '200ms' }}
              className="animate-card-enter rounded-2xl border border-gray-200/80 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)]"
            >
              <div className="mb-4 border-b border-gray-100 pb-3.5">
                <h2 className="text-sm font-bold text-gray-900">Struktur Organisasi</h2>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Isi nama pengurus. Koordinator dapat ditambahkan sebanyak yang diperlukan, satu nama/jabatan per baris.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Ketua">
                  <input
                    className={inputClass}
                    value={profil.struktur.ketua}
                    onChange={(e) =>
                      update('struktur', { ...profil.struktur, ketua: e.target.value })
                    }
                  />
                </Field>
                <Field label="Wakil Ketua">
                  <input
                    className={inputClass}
                    value={profil.struktur.wakilKetua}
                    onChange={(e) =>
                      update('struktur', { ...profil.struktur, wakilKetua: e.target.value })
                    }
                  />
                </Field>
                <Field label="Sekretaris">
                  <input
                    className={inputClass}
                    value={profil.struktur.sekretaris}
                    onChange={(e) =>
                      update('struktur', { ...profil.struktur, sekretaris: e.target.value })
                    }
                  />
                </Field>
                <Field label="Bendahara">
                  <input
                    className={inputClass}
                    value={profil.struktur.bendahara}
                    onChange={(e) =>
                      update('struktur', { ...profil.struktur, bendahara: e.target.value })
                    }
                  />
                </Field>
              </div>

              <div className="mt-4">
                <Field label="Koordinator (satu nama/jabatan per baris)">
                  <textarea
                    rows={5}
                    className={inputClass}
                    value={profil.struktur.koordinator.join('\n')}
                    onChange={(e) =>
                      update('struktur', {
                        ...profil.struktur,
                        koordinator: e.target.value.split('\n'),
                      })
                    }
                    placeholder={'Koordinator Internal - Nama\nKoordinator Eksternal - Nama'}
                  />
                </Field>
              </div>
            </section>

            <section
              style={{ animationDelay: '260ms' }}
              className="animate-card-enter rounded-2xl border border-gray-200/80 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)]"
            >
              <div className="mb-4 border-b border-gray-100 pb-3.5">
                <h2 className="text-sm font-bold text-gray-900">Kontak dan Media Sosial</h2>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Kanal komunikasi resmi organisasi
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Email Organisasi">
                  <input
                    type="email"
                    className={inputClass}
                    value={profil.email}
                    onChange={(e) => update('email', e.target.value)}
                    placeholder="organisasi@email.com"
                  />
                </Field>
                <Field label="Nomor Kontak">
                  <input
                    className={inputClass}
                    value={profil.nomorKontak}
                    onChange={(e) => update('nomorKontak', e.target.value)}
                    placeholder="Nomor narahubung"
                  />
                </Field>
              </div>

              <div className="mt-4">
                <Field label="Media Sosial (satu tautan per baris)">
                  <textarea
                    rows={4}
                    className={inputClass}
                    value={profil.mediaSosial.join('\n')}
                    onChange={(e) => update('mediaSosial', e.target.value.split('\n'))}
                    placeholder={'https://instagram.com/...\nhttps://...'}
                  />
                </Field>
              </div>
            </section>

            <div
              style={{ animationDelay: '320ms' }}
              className="animate-card-enter flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200/80 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.03)]"
            >
              <p className="text-xs text-gray-500">
                Profil tidak dapat dihapus. Menyimpan perubahan akan memperbarui profil yang sama.
              </p>
              <button
                type="submit"
                className="rounded-xl bg-[#1B5299] hover:bg-[#144078] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition cursor-pointer"
              >
                Simpan Perubahan
              </button>
            </div>
          </form>
        )}

        <footer className="mt-auto pt-6 border-t border-gray-200 text-[11px] text-gray-500 flex flex-col md:flex-row justify-between items-center gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <img
              src="/logo sibeo.jpeg"
              alt="Logo SI-BEO"
              className="w-8 h-8 object-contain rounded-xl bg-white p-0.5 shadow border border-gray-100"
            />
            <div>
              <span className="font-extrabold text-xs text-gray-900 tracking-tight block">
                SI-BEO
              </span>
              <span className="text-[10px] text-gray-400">
                Sistem Informasi Beasiswa &amp; Ormawa
              </span>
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

export default ProfilOrganisasi;