import type { ActiveRole } from '../utils/authStorage';

export type RoleOrmawaProfil = Extract<ActiveRole, 'bem' | 'bpm' | 'mpm' | 'ukm'>;
export type StatusPendaftaranBeasiswa = 'Belum Dibuka' | 'Dibuka' | 'Ditutup';

interface ProfilDasar {
  id: string;
  dibuatPada: string;
  diperbaruiPada: string;
}

export interface ProfilBeasiswaItem extends ProfilDasar {
  jenis: 'beasiswa';
  nama: string;
  penyelenggara: string;
  tentang: string;
  persyaratan: string[];
  benefit: string;
  tautanResmi: string;
  statusPendaftaran: StatusPendaftaranBeasiswa;
}

export interface StrukturOrmawaProfil {
  ketua: string;
  wakilKetua: string;
  sekretaris: string;
  bendahara: string;
  koordinator: string[];
}

export interface ProfilOrmawaItem extends ProfilDasar {
  jenis: 'ormawa';
  pemilikRole: RoleOrmawaProfil;
  nama: string;
  logoUrl: string;
  deskripsi: string;
  visi: string;
  misi: string[];
  struktur: StrukturOrmawaProfil;
  email: string;
  nomorKontak: string;
  mediaSosial: string[];
}

export type ProfilItem = ProfilBeasiswaItem | ProfilOrmawaItem;
export type PerbaruiProfilBeasiswaInput = Partial<Omit<ProfilBeasiswaItem, 'id' | 'jenis' | 'dibuatPada' | 'diperbaruiPada'>>;
export type PerbaruiProfilOrmawaInput = Partial<Omit<ProfilOrmawaItem, 'id' | 'jenis' | 'pemilikRole' | 'dibuatPada' | 'diperbaruiPada'>>;
