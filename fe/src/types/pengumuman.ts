import type { ActiveRole } from '../utils/authStorage';
export type KategoriPengumuman = 'Beasiswa' | 'Kegiatan Ormawa' | 'Umum';
export type StatusPengumuman = 'DIPUBLIKASIKAN';
export type RoleOrmawa = Extract<ActiveRole, 'bem' | 'bpm' | 'mpm' | 'ukm'>;

export interface LampiranPengumuman {
  namaFile: string;
  /** URL/storage key; file fisik akan ditangani layanan upload backend. */
  url?: string;
  tipeMime?: string;
  ukuranByte?: number;
}

export interface PengumumanItem {
  id: string;
  judul: string;
  kategori: KategoriPengumuman;
  isi: string;
  tahunAkademik: string;

  penerbitRole: ActiveRole;
  penerbitNama: string;
  pemilikOrmawa?: RoleOrmawa;

  tanggalPublikasi: string;
  dibuatPada: string;
  diperbaruiPada: string;
  status: StatusPengumuman;

  /** Wajib untuk seluruh pengumuman baru. Opsional agar data lokal lama tetap terbaca. */
  gambarUrl?: string;
  lampiran?: LampiranPengumuman[];

  tanggalKegiatan?: string;
  tanggalSelesaiKegiatan?: string;
  waktuMulai?: string;
  waktuSelesai?: string;
  /** Kompatibilitas dengan pengumuman versi lama. */
  waktuKegiatan?: string;
  lokasi?: string;
  kontak?: string;

  namaBeasiswa?: string;
  namaOrmawa?: string;
  tanggalMulaiPendaftaran?: string;
  tanggalSelesaiPendaftaran?: string;
  /** Dipertahankan untuk kompatibilitas data lokal versi sebelumnya. */
  periodePendaftaran?: string;
  persyaratan?: string[];
  tautanInformasi?: string;
}

export interface BuatPengumumanInput {
  judul: string;
  kategori: KategoriPengumuman;
  isi: string;
  tahunAkademik: string;
  gambarUrl: string;
  tanggalPublikasi?: string;
  lampiran?: LampiranPengumuman[];
  tanggalKegiatan?: string;
  tanggalSelesaiKegiatan?: string;
  waktuMulai?: string;
  waktuSelesai?: string;
  lokasi?: string;
  kontak?: string;
  namaBeasiswa?: string;
  namaOrmawa?: string;
  tanggalMulaiPendaftaran?: string;
  tanggalSelesaiPendaftaran?: string;
  persyaratan?: string[];
  tautanInformasi?: string;
}

export type PerbaruiPengumumanInput = Partial<BuatPengumumanInput>;