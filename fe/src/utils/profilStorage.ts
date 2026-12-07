import { getActiveSession } from './authStorage';
import type {
  PerbaruiProfilBeasiswaInput,
  PerbaruiProfilOrmawaInput,
  ProfilBeasiswaItem,
  ProfilOrmawaItem,
  RoleOrmawaProfil,
} from '../types/profil';

/** Adapter penyimpanan profil. Kontrak fungsi dipisahkan agar kelak mudah diganti API/backend. */
const BEASISWA_KEY = 'sibeo_profil_beasiswa_v1';
const ORMAWA_KEY = 'sibeo_profil_ormawa_v1';
const now = () => new Date().toISOString();

const profilBeasiswaAwal: ProfilBeasiswaItem[] = [
  { id: 'beasiswa-kip-kuliah', jenis: 'beasiswa', nama: 'KIP Kuliah', penyelenggara: 'Kemendikbudristek', tentang: 'Program bantuan biaya pendidikan dan biaya hidup bagi mahasiswa yang memenuhi ketentuan program.', persyaratan: [], benefit: 'Bantuan biaya pendidikan dan biaya hidup sesuai ketentuan program.', tautanResmi: 'https://kip-kuliah.kemdikbud.go.id/', statusPendaftaran: 'Dibuka', dibuatPada: now(), diperbaruiPada: now() },
  { id: 'beasiswa-vdmi', jenis: 'beasiswa', nama: 'Van Deventer-Maas Indonesia (VDMI)', penyelenggara: 'Yayasan Van Deventer-Maas Indonesia', tentang: 'Program dukungan pendidikan bagi mahasiswa yang memenuhi persyaratan penyelenggara.', persyaratan: [], benefit: 'Dukungan dana pendidikan dan pengembangan kapasitas sesuai ketentuan program.', tautanResmi: 'https://www.vandeventermaas.or.id/', statusPendaftaran: 'Ditutup', dibuatPada: now(), diperbaruiPada: now() },
  { id: 'beasiswa-kebanksentralan', jenis: 'beasiswa', nama: 'Beasiswa Kebanksentralan', penyelenggara: 'Bank Indonesia', tentang: 'Program beasiswa Bank Indonesia untuk mahasiswa perguruan tinggi mitra.', persyaratan: [], benefit: 'Bantuan beasiswa dan program pengembangan komunitas sesuai ketentuan Bank Indonesia.', tautanResmi: 'https://www.bi.go.id/', statusPendaftaran: 'Dibuka', dibuatPada: now(), diperbaruiPada: now() },
];

const profilOrmawaAwal: ProfilOrmawaItem[] = [
  { id: 'ormawa-bem', jenis: 'ormawa', pemilikRole: 'bem', nama: 'Badan Eksekutif Mahasiswa (BEM)', logoUrl: '', deskripsi: 'Lembaga eksekutif mahasiswa yang menjalankan program dan kegiatan kemahasiswaan.', visi: 'Mewujudkan organisasi mahasiswa yang adaptif, transparan, dan berdampak nyata.', misi: [], struktur: { ketua: '', wakilKetua: '', sekretaris: '', bendahara: '', koordinator: [] }, email: '', nomorKontak: '', mediaSosial: [], dibuatPada: now(), diperbaruiPada: now() },
  { id: 'ormawa-bpm', jenis: 'ormawa', pemilikRole: 'bpm', nama: 'Badan Perwakilan Mahasiswa (BPM)', logoUrl: '', deskripsi: 'Lembaga perwakilan mahasiswa yang menampung aspirasi dan menjalankan fungsi pengawasan.', visi: 'Menjadi perwakilan mahasiswa yang responsif dan solutif.', misi: [], struktur: { ketua: '', wakilKetua: '', sekretaris: '', bendahara: '', koordinator: [] }, email: '', nomorKontak: '', mediaSosial: [], dibuatPada: now(), diperbaruiPada: now() },
  { id: 'ormawa-mpm', jenis: 'ormawa', pemilikRole: 'mpm', nama: 'Majelis Permusyawaratan Mahasiswa (MPM)', logoUrl: '', deskripsi: 'Lembaga permusyawaratan mahasiswa yang menjalankan fungsi legislasi dan pengawasan organisasi.', visi: 'Menjadi lembaga legislatif mahasiswa yang independen dan berintegritas.', misi: [], struktur: { ketua: '', wakilKetua: '', sekretaris: '', bendahara: '', koordinator: [] }, email: '', nomorKontak: '', mediaSosial: [], dibuatPada: now(), diperbaruiPada: now() },
];

function teks(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function daftarTeks(value: unknown, fallback: string[] = []): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [...fallback];
}

function urlHttpValid(value: string): boolean {
  if (!value.trim()) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function normalisasiBeasiswa(value: unknown, seed: ProfilBeasiswaItem): ProfilBeasiswaItem {
  if (!value || typeof value !== 'object') return seed;
  const item = value as Partial<ProfilBeasiswaItem>;
  const statusValid = ['Belum Dibuka', 'Dibuka', 'Ditutup'].includes(String(item.statusPendaftaran));
  return {
    ...seed,
    ...item,
    id: seed.id,
    jenis: 'beasiswa',
    nama: teks(item.nama, seed.nama),
    penyelenggara: teks(item.penyelenggara, seed.penyelenggara),
    tentang: teks(item.tentang, seed.tentang),
    persyaratan: daftarTeks(item.persyaratan, seed.persyaratan),
    benefit: teks(item.benefit, seed.benefit),
    tautanResmi: teks(item.tautanResmi, seed.tautanResmi),
    statusPendaftaran: statusValid ? item.statusPendaftaran! : seed.statusPendaftaran,
    dibuatPada: teks(item.dibuatPada, seed.dibuatPada),
    diperbaruiPada: teks(item.diperbaruiPada, seed.diperbaruiPada),
  };
}

function normalisasiOrmawa(value: unknown, seed: ProfilOrmawaItem): ProfilOrmawaItem {
  if (!value || typeof value !== 'object') return seed;
  const item = value as Partial<ProfilOrmawaItem>;
  const struktur = item.struktur && typeof item.struktur === 'object' ? item.struktur : seed.struktur;
  return {
    ...seed,
    ...item,
    id: seed.id,
    jenis: 'ormawa',
    pemilikRole: seed.pemilikRole,
    nama: teks(item.nama, seed.nama),
    logoUrl: teks(item.logoUrl, seed.logoUrl),
    deskripsi: teks(item.deskripsi, seed.deskripsi),
    visi: teks(item.visi, seed.visi),
    misi: daftarTeks(item.misi, seed.misi),
    struktur: {
      ketua: teks(struktur.ketua, seed.struktur.ketua),
      wakilKetua: teks(struktur.wakilKetua, seed.struktur.wakilKetua),
      sekretaris: teks(struktur.sekretaris, seed.struktur.sekretaris),
      bendahara: teks(struktur.bendahara, seed.struktur.bendahara),
      koordinator: daftarTeks(struktur.koordinator, seed.struktur.koordinator),
    },
    email: teks(item.email, seed.email),
    nomorKontak: teks(item.nomorKontak, seed.nomorKontak),
    mediaSosial: daftarTeks(item.mediaSosial, seed.mediaSosial),
    dibuatPada: teks(item.dibuatPada, seed.dibuatPada),
    diperbaruiPada: teks(item.diperbaruiPada, seed.diperbaruiPada),
  };
}

function bacaProfil<T extends { id: string }>(key: string, seeds: T[], normalisasi: (value: unknown, seed: T) => T): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(seeds));
      return seeds;
    }
    const parsed: unknown = JSON.parse(raw);
    const tersimpan = Array.isArray(parsed) ? parsed : [];
    const byId = new Map<string, unknown>();
    tersimpan.forEach((item) => {
      if (item && typeof item === 'object' && typeof (item as { id?: unknown }).id === 'string') {
        byId.set((item as { id: string }).id, item);
      }
    });
    // Profil bawaan bersifat permanen: data yang hilang dipulihkan dari seed.
    const hasil = seeds.map((seed) => normalisasi(byId.get(seed.id), seed));
    // Pertahankan profil tambahan yang mungkin ditambahkan melalui migrasi/backend di masa depan.
    const idBawaan = new Set(seeds.map((item) => item.id));
    tersimpan.forEach((item) => {
      if (item && typeof item === 'object' && typeof (item as { id?: unknown }).id === 'string' && !idBawaan.has((item as { id: string }).id)) {
        hasil.push(item as T);
      }
    });
    const berubah = JSON.stringify(hasil) !== JSON.stringify(tersimpan);
    if (berubah) localStorage.setItem(key, JSON.stringify(hasil));
    return hasil;
  } catch (error) {
    console.error('Gagal membaca data profil:', error);
    return seeds;
  }
}

function simpan<T>(key: string, data: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (error) {
    console.error('Gagal menyimpan data profil:', error);
    throw new Error('Profil gagal disimpan. Periksa kapasitas penyimpanan browser.');
  }
}

function sesiWajib() {
  const sesi = getActiveSession();
  if (!sesi) throw new Error('Sesi tidak valid. Silakan masuk kembali.');
  return sesi;
}

export function ambilSemuaProfilBeasiswa(): ProfilBeasiswaItem[] {
  return bacaProfil(BEASISWA_KEY, profilBeasiswaAwal, normalisasiBeasiswa);
}

export function ambilProfilBeasiswa(id: string): ProfilBeasiswaItem | undefined {
  return ambilSemuaProfilBeasiswa().find((item) => item.id === id);
}

export function perbaruiProfilBeasiswa(id: string, input: PerbaruiProfilBeasiswaInput): ProfilBeasiswaItem {
  if (sesiWajib().role !== 'biro') throw new Error('Hanya Biro yang dapat mengelola profil beasiswa.');
  const items = ambilSemuaProfilBeasiswa();
  const index = items.findIndex((item) => item.id === id);
  if (index < 0) throw new Error('Profil beasiswa tidak ditemukan.');
  const updated = { ...items[index], ...input, id: items[index].id, jenis: 'beasiswa' as const, dibuatPada: items[index].dibuatPada, diperbaruiPada: now() };
  if (typeof updated.nama !== 'string' || !updated.nama.trim() || typeof updated.penyelenggara !== 'string' || !updated.penyelenggara.trim()) {
    throw new Error('Nama beasiswa dan penyelenggara wajib diisi.');
  }
  if (typeof updated.tentang !== 'string' || typeof updated.benefit !== 'string') throw new Error('Informasi beasiswa tidak valid.');
  if (!['Belum Dibuka', 'Dibuka', 'Ditutup'].includes(updated.statusPendaftaran)) throw new Error('Status pendaftaran beasiswa tidak valid.');
  if (typeof updated.tautanResmi !== 'string' || !urlHttpValid(updated.tautanResmi)) throw new Error('Tautan resmi harus menggunakan URL HTTP atau HTTPS yang valid.');
  if (!Array.isArray(updated.persyaratan) || updated.persyaratan.some((item) => typeof item !== 'string')) throw new Error('Daftar persyaratan tidak valid.');
  items[index] = updated;
  simpan(BEASISWA_KEY, items);
  return updated;
}

export function ambilSemuaProfilOrmawa(): ProfilOrmawaItem[] {
  return bacaProfil(ORMAWA_KEY, profilOrmawaAwal, normalisasiOrmawa);
}

export function ambilProfilOrmawa(role: RoleOrmawaProfil): ProfilOrmawaItem | undefined {
  return ambilSemuaProfilOrmawa().find((item) => item.pemilikRole === role);
}

export function perbaruiProfilOrmawa(id: string, input: PerbaruiProfilOrmawaInput): ProfilOrmawaItem {
  const sesi = sesiWajib();
  const items = ambilSemuaProfilOrmawa();
  const index = items.findIndex((item) => item.id === id);
  if (index < 0) throw new Error('Profil Ormawa tidak ditemukan.');
  const existing = items[index];
  if (sesi.role !== 'biro' && sesi.role !== existing.pemilikRole) {
    throw new Error('Anda hanya dapat mengelola profil Ormawa milik organisasi sendiri.');
  }
  const updated: ProfilOrmawaItem = { ...existing, ...input, id: existing.id, jenis: 'ormawa', pemilikRole: existing.pemilikRole, dibuatPada: existing.dibuatPada, diperbaruiPada: now(), struktur: { ...existing.struktur, ...input.struktur } };
  if (typeof updated.nama !== 'string' || !updated.nama.trim()) throw new Error('Nama organisasi wajib diisi.');
  if (typeof updated.logoUrl !== 'string' || (updated.logoUrl.trim() && !urlHttpValid(updated.logoUrl))) throw new Error('URL logo harus menggunakan HTTP atau HTTPS.');
  if (typeof updated.deskripsi !== 'string' || typeof updated.visi !== 'string' || typeof updated.email !== 'string' || typeof updated.nomorKontak !== 'string') {
    throw new Error('Informasi profil organisasi tidak valid.');
  }
  if (updated.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(updated.email)) throw new Error('Format email organisasi tidak valid.');
  if (!Array.isArray(updated.misi) || updated.misi.some((item) => typeof item !== 'string')) throw new Error('Daftar misi organisasi tidak valid.');
  if (!Array.isArray(updated.mediaSosial) || updated.mediaSosial.some((url) => typeof url !== 'string' || !urlHttpValid(url))) {
    throw new Error('Setiap tautan media sosial harus menggunakan URL HTTP atau HTTPS yang valid.');
  }
  if (!updated.struktur || typeof updated.struktur !== 'object' ||
      ![updated.struktur.ketua, updated.struktur.wakilKetua, updated.struktur.sekretaris, updated.struktur.bendahara].every((item) => typeof item === 'string') ||
      !Array.isArray(updated.struktur.koordinator) || updated.struktur.koordinator.some((item) => typeof item !== 'string')) {
    throw new Error('Data struktur organisasi tidak valid.');
  }
  items[index] = updated;
  simpan(ORMAWA_KEY, items);
  return updated;
}

/** Tidak disediakan fungsi hapus: setiap profil merupakan identitas permanen. */
