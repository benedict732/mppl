import { supabase } from '../config/supabase';
import { uploadFile, getPublicFileUrl } from './storageService';
import type {
  PerbaruiProfilBeasiswaInput,
  PerbaruiProfilOrmawaInput,
  ProfilBeasiswaItem,
  ProfilOrmawaItem,
  RoleOrmawaProfil,
  StatusPendaftaranBeasiswa,
} from '../types/profil';

type SupabaseClient = typeof supabase;

type ScholarshipRow = {
  id: string; legacy_id: string | null; nama: string; penyelenggara: string; tentang: string;
  persyaratan: unknown; benefit: string; tautan_resmi: string; status_pendaftaran: string;
  created_at: string; updated_at: string;
};
type OrmawaRow = {
  id: string; role: RoleOrmawaProfil; nama: string; logo_path: string | null; deskripsi: string;
  visi: string; misi: unknown; struktur: unknown; email: string; nomor_kontak: string;
  media_sosial: unknown; created_at: string; updated_at: string;
};

const strings = (value: unknown): string[] => Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string') : [];
const statusValid = (value: string): StatusPendaftaranBeasiswa =>
  value === 'Dibuka' || value === 'Ditutup' ? value : 'Belum Dibuka';

function mapScholarship(row: ScholarshipRow): ProfilBeasiswaItem {
  return {
    id: row.id, jenis: 'beasiswa', nama: row.nama, penyelenggara: row.penyelenggara,
    tentang: row.tentang ?? '', persyaratan: strings(row.persyaratan), benefit: row.benefit ?? '',
    tautanResmi: row.tautan_resmi, statusPendaftaran: statusValid(row.status_pendaftaran),
    dibuatPada: row.created_at, diperbaruiPada: row.updated_at,
  };
}

function mapOrganization(row: OrmawaRow, client: SupabaseClient = supabase): ProfilOrmawaItem {
  const structure = row.struktur && typeof row.struktur === 'object' ? row.struktur as Record<string, unknown> : {};
  const logo = row.logo_path ?? '';
  const logoUrl = logo.startsWith('http') ? logo : logo ? getPublicFileUrl('organization-media', logo, client) : '';
  return {
    id: row.id, jenis: 'ormawa', pemilikRole: row.role, nama: row.nama, logoUrl,
    deskripsi: row.deskripsi ?? '', visi: row.visi ?? '', misi: strings(row.misi),
    struktur: {
      ketua: typeof structure.ketua === 'string' ? structure.ketua : '',
      wakilKetua: typeof structure.wakilKetua === 'string' ? structure.wakilKetua : '',
      sekretaris: typeof structure.sekretaris === 'string' ? structure.sekretaris : '',
      bendahara: typeof structure.bendahara === 'string' ? structure.bendahara : '',
      koordinator: strings(structure.koordinator),
    },
    email: row.email ?? '', nomorKontak: row.nomor_kontak ?? '', mediaSosial: strings(row.media_sosial),
    dibuatPada: row.created_at, diperbaruiPada: row.updated_at,
  };
}

export async function listScholarshipProfiles(client: SupabaseClient = supabase): Promise<ProfilBeasiswaItem[]> {
  const { data, error } = await client.from('scholarship_profiles').select('*').order('nama');
  if (error) throw new Error(error.message);
  return ((data ?? []) as ScholarshipRow[]).map((row) => mapScholarship(row));
}

export async function updateScholarshipProfile(
  id: string,
  changes: PerbaruiProfilBeasiswaInput,
  client: SupabaseClient = supabase,
): Promise<ProfilBeasiswaItem> {
  const payload: Record<string, unknown> = {
    nama: changes.nama, penyelenggara: changes.penyelenggara, tentang: changes.tentang,
    persyaratan: changes.persyaratan, benefit: changes.benefit,
    tautan_resmi: changes.tautanResmi, status_pendaftaran: changes.statusPendaftaran,
  };
  Object.keys(payload).forEach((key) => { if (payload[key] === undefined) delete payload[key]; });
  const { data, error } = await client.from('scholarship_profiles').update(payload).eq('id', id).select('*').single();
  if (error) throw new Error(error.message);
  return mapScholarship(data as ScholarshipRow);
}

export async function listOrganizationProfiles(client: SupabaseClient = supabase): Promise<ProfilOrmawaItem[]> {
  const { data, error } = await client.from('ormawa_profiles').select('*').order('role');
  if (error) throw new Error(error.message);
  return ((data ?? []) as OrmawaRow[]).map((row) => mapOrganization(row, client));
}

function storagePathFromLogo(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const marker = '/storage/v1/object/public/organization-media/';
  const index = value.indexOf(marker);
  return index >= 0 ? decodeURIComponent(value.slice(index + marker.length)) : value;
}

export async function updateOrganizationProfile(
  role: RoleOrmawaProfil,
  changes: PerbaruiProfilOrmawaInput,
  client: SupabaseClient = supabase,
): Promise<ProfilOrmawaItem> {
  const payload: Record<string, unknown> = {
    nama: changes.nama, logo_path: storagePathFromLogo(changes.logoUrl), deskripsi: changes.deskripsi,
    visi: changes.visi, misi: changes.misi, struktur: changes.struktur, email: changes.email,
    nomor_kontak: changes.nomorKontak, media_sosial: changes.mediaSosial,
  };
  Object.keys(payload).forEach((key) => { if (payload[key] === undefined) delete payload[key]; });
  const { data, error } = await client.from('ormawa_profiles').update(payload).eq('role', role).select('*').single();
  if (error) throw new Error(error.message);
  return mapOrganization(data as OrmawaRow, client);
}

export async function uploadOrganizationLogo(
  file: File,
  role: RoleOrmawaProfil,
  client: SupabaseClient = supabase,
): Promise<{ path: string; url: string }> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `${role}/${crypto.randomUUID()}-${safeName}`;
  const storedPath = await uploadFile('organization-media', path, file, undefined, client);
  return { path: storedPath, url: getPublicFileUrl('organization-media', storedPath, client) };
}
