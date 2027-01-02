import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  FileText,
  Globe,
  Network,
  Save,
  Target,
  X,
} from 'lucide-react';
import { SidebarAdmin } from './components/SidebarAdmin';
import { getActiveSession } from '../../utils/authStorage';
import {
  listOrganizationProfiles,
  updateOrganizationProfile,
} from '../../services/backend/profileService';
import type { ProfilOrmawaItem } from '../../types/profil';

const panelClass =
  'bg-white rounded-[4px] border border-slate-300 shadow-[0_1px_2px_rgba(11,30,54,0.05)]';

const labelClass = 'mb-1.5 block text-[11px] font-bold text-slate-700';

const inputClass =
  'w-full h-9 rounded-[4px] border border-slate-300 bg-slate-50/70 px-3 text-xs font-medium text-slate-900 placeholder:text-slate-400 outline-none transition-colors focus:bg-white focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/10';

const textareaClass =
  'w-full rounded-[4px] border border-slate-300 bg-slate-50/70 px-3 py-2.5 text-xs font-medium text-slate-900 placeholder:text-slate-400 outline-none transition-colors focus:bg-white focus:border-[#0B1E36] focus:ring-2 focus:ring-[#0B1E36]/10 leading-relaxed';

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="block">
    <span className={labelClass}>{label}</span>
    {children}
  </label>
);

const SectionHeader = ({
  icon,
  title,
  subtitle,
  badge,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  badge?: string;
}) => (
  <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3.5">
    <div className="flex items-start gap-3 min-w-0">
      <div className="w-8 h-8 rounded-[4px] bg-[#0B1E36]/[0.06] border border-[#0B1E36]/20 text-[#0B1E36] flex items-center justify-center shrink-0 mt-0.5">
        {icon}
      </div>
      <div className="min-w-0">
        <h2 className="text-[13px] font-bold text-slate-900 leading-tight">{title}</h2>
        <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>
      </div>
    </div>
    {badge && (
      <span className="rounded-[2px] bg-[#0B1E36]/[0.06] border border-[#0B1E36]/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] text-[#0B1E36] shrink-0">
        {badge}
      </span>
    )}
  </div>
);

const ProfilOrganisasi: React.FC = () => {
  const role = getActiveSession()?.role;
  const [profil, setProfil] = useState<ProfilOrmawaItem | null>(null);
  const [pesan, setPesan] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let aktif = true;
    const muat = async () => {
      if (role !== 'bem' && role !== 'bpm' && role !== 'mpm' && role !== 'ukm') {
        setLoading(false);
        return;
      }
      try {
        const profiles = await listOrganizationProfiles();
        if (aktif) {
          setProfil(profiles.find((item) => item.pemilikRole === role) ?? null);
          setError('');
        }
      } catch (err) {
        if (aktif) {
          setError(err instanceof Error ? err.message : 'Gagal memuat profil organisasi.');
        }
      } finally {
        if (aktif) setLoading(false);
      }
    };
    void muat();
    return () => {
      aktif = false;
    };
  }, [role]);

  const update = <K extends keyof ProfilOrmawaItem>(key: K, value: ProfilOrmawaItem[K]) => {
    setProfil((current) => (current ? { ...current, [key]: value } : current));
    setPesan('');
    setError('');
  };

  const isUkm = role === 'ukm';

  const simpan = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!profil || saving) return;
    setSaving(true);
    try {
      const updated = await updateOrganizationProfile(profil.pemilikRole, {
        nama: profil.nama.trim(),
        logoUrl: profil.logoUrl.trim(),
        deskripsi: profil.deskripsi.trim(),
        visi: profil.visi.trim(),
        misi: profil.misi.map((item) => item.trim()).filter(Boolean),
        struktur: isUkm
          ? {
              ketua: '',
              wakilKetua: '',
              sekretaris: '',
              bendahara: '',
              koordinator: profil.struktur.koordinator.map((item) => item.trim()).filter(Boolean),
            }
          : {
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
    } finally {
      setSaving(false);
    }
  };

  if (role !== 'bem' && role !== 'bpm' && role !== 'mpm' && role !== 'ukm') {
    return (
      <div className="min-h-screen bg-[#EDF1F6] p-8 text-xs font-semibold text-rose-700">
        Sesi Ormawa tidak valid. Silakan masuk kembali.
      </div>
    );
  }

  return (
    <div className="h-screen bg-[#EDF1F6] flex font-sans text-slate-800 relative overflow-hidden">
      <style>{`
        @keyframes sibeoPanelEnter {
          0% {
            opacity: 0;
            transform: translateY(6px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-panel-enter {
          opacity: 0;
          animation: sibeoPanelEnter 0.24s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
      `}</style>

      <SidebarAdmin currentMenu="profil-organisasi" />

      <main className="min-w-0 flex-1 h-full overflow-y-auto p-6 lg:p-8 flex flex-col">
        {/* Header Panel */}
        <header
          style={{ animationDelay: '0ms' }}
          className={`animate-panel-enter ${panelClass} border-l-[4px] border-l-[#0B1E36] px-5 py-4 mb-4 shrink-0`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="font-bold uppercase tracking-[0.08em] text-slate-400">
                  PROFIL ORGANISASI / PENGELOLAAN
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="font-medium text-slate-500">SI-BEO Kemahasiswaan</span>
              </div>
              <h1 className="text-[19px] sm:text-[22px] font-bold text-[#0B1E36] tracking-[-0.02em] leading-snug mt-0.5">
                Profil Organisasi
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Perbarui informasi organisasi yang ditampilkan kepada Visitor. Kamu hanya dapat mengelola profil organisasi sendiri.
              </p>
            </div>

            {profil && (
              <span className="self-start sm:self-auto rounded-[2px] bg-[#0B1E36]/[0.06] border border-[#0B1E36]/20 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.06em] text-[#0B1E36] shrink-0">
                {profil.pemilikRole.toUpperCase()} 
              </span>
            )}
          </div>
        </header>

        {loading && (
          <div
            className={`animate-panel-enter ${panelClass} border-l-[3px] border-l-[#0B1E36] mb-4 px-4 py-3 text-xs font-medium text-slate-700 shrink-0`}
          >
            Memuat profil organisasi...
          </div>
        )}

        {!loading && !profil ? (
          <section
            style={{ animationDelay: '70ms' }}
            className="animate-panel-enter rounded-[4px] border border-amber-300 border-l-[3px] border-l-amber-500 bg-amber-50/80 p-5 text-xs font-medium text-amber-900 mb-10 shrink-0"
          >
            Profil organisasi untuk akun ini belum tersedia. Hubungi Biro Kemahasiswaan.
          </section>
        ) : (
          profil && (
            <form onSubmit={simpan} className="space-y-5 mb-10 shrink-0">
              {pesan && (
                <div className="animate-panel-enter rounded-[4px] border border-emerald-200 border-l-[3px] border-l-emerald-600 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{pesan}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPesan('')}
                    className="w-6 h-6 rounded-[3px] text-emerald-700 hover:bg-emerald-100 flex items-center justify-center cursor-pointer shrink-0"
                    aria-label="Tutup pesan sukses"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {error && (
                <div className="animate-panel-enter rounded-[4px] border border-rose-200 border-l-[3px] border-l-rose-600 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{error}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setError('')}
                    className="w-6 h-6 rounded-[3px] text-rose-700 hover:bg-rose-100 flex items-center justify-center cursor-pointer shrink-0"
                    aria-label="Tutup pesan error"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Informasi Utama */}
              <section
                style={{ animationDelay: '60ms' }}
                className={`animate-panel-enter ${panelClass} p-5 md:p-6`}
              >
                <SectionHeader
                  icon={<Building2 className="w-4 h-4" />}
                  title="Informasi Utama"
                  subtitle={`Profil ${profil.pemilikRole.toUpperCase()} · ID profil: ${profil.id}`}
                  badge="Profil"
                />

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
                  <div className="mt-4 flex items-center gap-3 rounded-[4px] border border-slate-200 bg-slate-50/75 p-3">
                    <img
                      src={profil.logoUrl}
                      alt="Pratinjau logo organisasi"
                      className="h-12 w-12 rounded-[4px] border border-slate-300 bg-white object-contain p-1 shrink-0"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                    <span className="text-xs font-medium text-slate-600">
                      Pratinjau logo organisasi
                    </span>
                  </div>
                )}

                <div className="mt-4">
                  <Field label="Deskripsi Singkat">
                    <textarea
                      rows={4}
                      className={textareaClass}
                      value={profil.deskripsi}
                      onChange={(e) => update('deskripsi', e.target.value)}
                      placeholder="Jelaskan gambaran umum dan peran organisasi..."
                    />
                  </Field>
                </div>
              </section>

              {/* Visi dan Misi */}
              <section
                style={{ animationDelay: '110ms' }}
                className={`animate-panel-enter ${panelClass} p-5 md:p-6`}
              >
                <SectionHeader
                  icon={<Target className="w-4 h-4" />}
                  title="Visi dan Misi"
                  subtitle="Arah gerak dan misi utama organisasi"
                />

                <div className="space-y-4">
                  <Field label="Visi">
                    <textarea
                      rows={3}
                      className={textareaClass}
                      value={profil.visi}
                      onChange={(e) => update('visi', e.target.value)}
                      placeholder="Tuliskan visi organisasi..."
                    />
                  </Field>
                  <Field label="Misi (satu poin per baris)">
                    <textarea
                      rows={5}
                      className={textareaClass}
                      value={profil.misi.join('\n')}
                      onChange={(e) => update('misi', e.target.value.split('\n'))}
                      placeholder={'Misi pertama...\nMisi kedua...'}
                    />
                  </Field>
                </div>
              </section>

              {/* Struktur Organisasi */}
              <section
                style={{ animationDelay: '160ms' }}
                className={`animate-panel-enter ${panelClass} p-5 md:p-6`}
              >
                <SectionHeader
                  icon={<Network className="w-4 h-4" />}
                  title="Struktur Organisasi"
                  subtitle={
                    isUkm
                      ? 'UKM tidak memiliki jabatan ketua/inti terpusat. Catat daftar unit dan koordinator UKM (satu unit/koordinator per baris).'
                      : 'Isi nama pengurus. Koordinator dapat ditambahkan sebanyak yang diperlukan, satu nama/jabatan per baris.'
                  }
                />

                {!isUkm && (
                  <div className="grid gap-4 md:grid-cols-2 mb-4">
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
                )}

                <Field
                  label={
                    isUkm
                      ? 'Daftar Unit & Koordinator UKM (satu unit/koordinator per baris)'
                      : 'Koordinator (satu nama/jabatan per baris)'
                  }
                >
                  <textarea
                    rows={5}
                    className={textareaClass}
                    value={profil.struktur.koordinator.join('\n')}
                    onChange={(e) =>
                      update('struktur', {
                        ...profil.struktur,
                        koordinator: e.target.value.split('\n'),
                      })
                    }
                    placeholder={
                      isUkm
                        ? 'UKM Olahraga - Nama Koordinator\nUKM Seni - Nama Koordinator'
                        : 'Koordinator Internal - Nama\nKoordinator Eksternal - Nama'
                    }
                  />
                </Field>
              </section>

              {/* Kontak dan Media Sosial */}
              <section
                style={{ animationDelay: '210ms' }}
                className={`animate-panel-enter ${panelClass} p-5 md:p-6`}
              >
                <SectionHeader
                  icon={<Globe className="w-4 h-4" />}
                  title="Kontak dan Media Sosial"
                  subtitle="Kanal komunikasi resmi organisasi"
                />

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
                      className={textareaClass}
                      value={profil.mediaSosial.join('\n')}
                      onChange={(e) => update('mediaSosial', e.target.value.split('\n'))}
                      placeholder={'https://instagram.com/...\nhttps://...'}
                    />
                  </Field>
                </div>
              </section>

              {/* Action Bar */}
              <div
                style={{ animationDelay: '260ms' }}
                className={`animate-panel-enter ${panelClass} flex flex-wrap items-center justify-between gap-3 px-5 py-4`}
              >
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>
                    Profil tidak dapat dihapus. Menyimpan perubahan akan memperbarui profil yang sama.
                  </span>
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 h-9 rounded-[4px] bg-[#0B1E36] hover:bg-[#173A68] border border-[#0B1E36] hover:border-[#173A68] disabled:opacity-60 px-5 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(11,30,54,0.2)] transition cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
                </button>
              </div>
            </form>
          )
        )}

        <footer className="mt-auto pt-5 border-t border-slate-300 text-[11px] text-slate-500 flex flex-col md:flex-row justify-between items-center gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <img
              src="/logo sibeo.jpeg"
              alt="Logo SI-BEO"
              className="w-8 h-8 object-contain rounded-[4px] bg-white p-0.5 border border-slate-300"
            />
            <div>
              <span className="font-extrabold text-xs text-[#0B1E36] tracking-tight block">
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

export default ProfilOrganisasi;