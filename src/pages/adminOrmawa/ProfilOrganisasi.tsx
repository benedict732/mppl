import React, { useEffect, useState } from 'react';
import { SidebarAdmin } from './components/SidebarAdmin';
import { getActiveSession } from '../../utils/authStorage';
import { ambilProfilOrmawa, perbaruiProfilOrmawa } from '../../utils/profilStorage';
import type { ProfilOrmawaItem, RoleOrmawaProfil } from '../../types/profil';

const inputClass = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100';
const labelClass = 'mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500';

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="block"><span className={labelClass}>{label}</span>{children}</label>
);

const ProfilOrganisasi: React.FC = () => {
  const role = getActiveSession()?.role;
  const [profil, setProfil] = useState<ProfilOrmawaItem | null>(null);
  const [pesan, setPesan] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (role === 'bem' || role === 'bpm' || role === 'mpm') {
      setProfil(ambilProfilOrmawa(role as RoleOrmawaProfil) ?? null);
    }
  }, [role]);

  const update = <K extends keyof ProfilOrmawaItem>(key: K, value: ProfilOrmawaItem[K]) => {
    setProfil((current) => current ? { ...current, [key]: value } : current);
    setPesan('');
    setError('');
  };

  const simpan = (event: React.FormEvent) => {
    event.preventDefault();
    if (!profil) return;
    try {
      const updated = perbaruiProfilOrmawa(profil.id, {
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

  if (role !== 'bem' && role !== 'bpm' && role !== 'mpm') {
    return <div className="min-h-screen p-8 text-sm text-red-700">Sesi Ormawa tidak valid. Silakan masuk kembali.</div>;
  }

  return (
    <div className="min-h-screen bg-[#F4F7FC] font-sans text-slate-800">
      <div className="flex min-h-screen">
        <SidebarAdmin currentMenu="profil-organisasi" />
        <main className="min-w-0 flex-1 p-5 md:p-8">
          <div className="mb-6">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">PROFIL ORGANISASI / PENGELOLAAN</p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">Profil Organisasi</h1>
            <p className="mt-1 text-sm text-slate-500">Perbarui informasi organisasi yang ditampilkan kepada Visitor. Kamu hanya dapat mengelola profil organisasi sendiri.</p>
          </div>

          {!profil ? (
            <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">Profil organisasi untuk akun ini belum tersedia. Hubungi Biro Kemahasiswaan.</section>
          ) : (
            <form onSubmit={simpan} className="space-y-5">
              {pesan && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{pesan}</div>}
              {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
                  <div><h2 className="text-lg font-bold text-slate-900">Informasi Utama</h2><p className="text-xs text-slate-500">Profil {profil.pemilikRole.toUpperCase()} · ID profil: {profil.id}</p></div>
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">Profil permanen</span>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="Nama Organisasi"><input className={inputClass} value={profil.nama} onChange={(e) => update('nama', e.target.value)} required /></Field>
                  <Field label="URL Logo Organisasi"><input type="url" className={inputClass} value={profil.logoUrl} onChange={(e) => update('logoUrl', e.target.value)} placeholder="https://..." /></Field>
                </div>
                {profil.logoUrl && <div className="mt-4 flex items-center gap-3 rounded-xl bg-slate-50 p-3"><img src={profil.logoUrl} alt="Pratinjau logo organisasi" className="h-16 w-16 rounded-xl border border-slate-200 bg-white object-contain p-1" onError={(e) => { e.currentTarget.style.display = 'none'; }} /><span className="text-xs text-slate-500">Pratinjau logo organisasi</span></div>}
                <div className="mt-4"><Field label="Deskripsi Singkat"><textarea rows={4} className={inputClass} value={profil.deskripsi} onChange={(e) => update('deskripsi', e.target.value)} placeholder="Jelaskan gambaran umum dan peran organisasi..." /></Field></div>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                <h2 className="mb-4 text-lg font-bold text-slate-900">Visi dan Misi</h2>
                <div className="space-y-4">
                  <Field label="Visi"><textarea rows={3} className={inputClass} value={profil.visi} onChange={(e) => update('visi', e.target.value)} placeholder="Tuliskan visi organisasi..." /></Field>
                  <Field label="Misi (satu poin per baris)"><textarea rows={5} className={inputClass} value={profil.misi.join('\n')} onChange={(e) => update('misi', e.target.value.split('\n'))} placeholder="Misi pertama...\nMisi kedua..." /></Field>
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                <h2 className="mb-1 text-lg font-bold text-slate-900">Struktur Organisasi</h2>
                <p className="mb-4 text-xs text-slate-500">Isi nama pengurus. Koordinator dapat ditambahkan sebanyak yang diperlukan, satu nama/jabatan per baris.</p>
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="Ketua"><input className={inputClass} value={profil.struktur.ketua} onChange={(e) => update('struktur', { ...profil.struktur, ketua: e.target.value })} /></Field>
                  <Field label="Wakil Ketua"><input className={inputClass} value={profil.struktur.wakilKetua} onChange={(e) => update('struktur', { ...profil.struktur, wakilKetua: e.target.value })} /></Field>
                  <Field label="Sekretaris"><input className={inputClass} value={profil.struktur.sekretaris} onChange={(e) => update('struktur', { ...profil.struktur, sekretaris: e.target.value })} /></Field>
                  <Field label="Bendahara"><input className={inputClass} value={profil.struktur.bendahara} onChange={(e) => update('struktur', { ...profil.struktur, bendahara: e.target.value })} /></Field>
                </div>
                <div className="mt-4"><Field label="Koordinator (satu nama/jabatan per baris)"><textarea rows={5} className={inputClass} value={profil.struktur.koordinator.join('\n')} onChange={(e) => update('struktur', { ...profil.struktur, koordinator: e.target.value.split('\n') })} placeholder="Koordinator Internal - Nama\nKoordinator Eksternal - Nama" /></Field></div>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                <h2 className="mb-4 text-lg font-bold text-slate-900">Kontak dan Media Sosial</h2>
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="Email Organisasi"><input type="email" className={inputClass} value={profil.email} onChange={(e) => update('email', e.target.value)} placeholder="organisasi@email.com" /></Field>
                  <Field label="Nomor Kontak"><input className={inputClass} value={profil.nomorKontak} onChange={(e) => update('nomorKontak', e.target.value)} placeholder="Nomor narahubung" /></Field>
                </div>
                <div className="mt-4"><Field label="Media Sosial (satu tautan per baris)"><textarea rows={4} className={inputClass} value={profil.mediaSosial.join('\n')} onChange={(e) => update('mediaSosial', e.target.value.split('\n'))} placeholder="https://instagram.com/...\nhttps://..." /></Field></div>
              </section>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs text-slate-500">Profil tidak dapat dihapus. Menyimpan perubahan akan memperbarui profil yang sama.</p>
                <button type="submit" className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800">Simpan Perubahan</button>
              </div>
            </form>
          )}
        </main>
      </div>
    </div>
  );
};

export default ProfilOrganisasi;
