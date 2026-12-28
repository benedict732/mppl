import { supabase } from '../config/supabase';
import type { BuatPengumumanInput, KategoriPengumuman, PengumumanItem, PerbaruiPengumumanInput } from '../types/pengumuman';
import { deleteFile, getPublicFileUrl, uploadFile } from './storageService';

type SupabaseClient = typeof supabase;
type DbAnnouncement = Record<string, any>;

const mapAnnouncement = (row: DbAnnouncement, client: SupabaseClient = supabase): PengumumanItem => ({
  id: row.id,
  judul: row.judul,
  kategori: row.kategori as KategoriPengumuman,
  isi: row.isi,
  tahunAkademik: row.tahun_akademik,
  penerbitRole: row.penerbit_role,
  penerbitNama: row.penerbit_nama,
  pemilikOrmawa: row.pemilik_ormawa ?? undefined,
  tanggalPublikasi: row.tanggal_publikasi,
  dibuatPada: row.created_at,
  diperbaruiPada: row.updated_at,
  status: row.status,
  gambarUrl: row.gambar_path ? getPublicFileUrl('announcement-media', row.gambar_path, client) : undefined,
  lampiran: (row.announcement_attachments ?? []).map((a: DbAnnouncement) => ({
    namaFile: a.nama_file,
    url: a.storage_path,
    tipeMime: a.mime_type ?? undefined,
    ukuranByte: a.ukuran_byte ?? undefined,
  })),
  tanggalKegiatan: row.tanggal_kegiatan ?? undefined,
  tanggalSelesaiKegiatan: row.tanggal_selesai_kegiatan ?? undefined,
  waktuMulai: row.waktu_mulai ? String(row.waktu_mulai).slice(0, 5) : undefined,
  waktuSelesai: row.waktu_selesai ? String(row.waktu_selesai).slice(0, 5) : undefined,
  lokasi: row.lokasi ?? undefined,
  kontak: row.kontak ?? undefined,
  namaBeasiswa: row.nama_beasiswa ?? undefined,
  namaOrmawa: row.nama_ormawa ?? undefined,
  tanggalMulaiPendaftaran: row.tanggal_mulai_pendaftaran ?? undefined,
  tanggalSelesaiPendaftaran: row.tanggal_selesai_pendaftaran ?? undefined,
  persyaratan: row.persyaratan ?? [],
  tautanInformasi: row.tautan_informasi ?? undefined,
});

export async function listPublicAnnouncements(client: SupabaseClient = supabase): Promise<PengumumanItem[]> {
  const { data, error } = await client.from('announcements')
    .select('*, announcement_attachments(*)')
    .eq('status', 'DIPUBLIKASIKAN')
    .order('tanggal_publikasi', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((row: DbAnnouncement) => mapAnnouncement(row, client));
}

export async function getPublicAnnouncement(id: string, client: SupabaseClient = supabase): Promise<PengumumanItem | null> {
  const { data, error } = await client.from('announcements')
    .select('*, announcement_attachments(*)').eq('id', id)
    .eq('status', 'DIPUBLIKASIKAN').maybeSingle();
  if (error) throw new Error(error.message);
  return data ? mapAnnouncement(data, client) : null;
}

export async function listManagedAnnouncements(client: SupabaseClient = supabase): Promise<PengumumanItem[]> {
  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError || !authData.user) throw new Error('Sesi login tidak ditemukan.');
  const { data: profile, error: profileError } = await client.from('profiles').select('role').eq('id', authData.user.id).single();
  if (profileError || !profile) throw new Error('Profil akun tidak ditemukan.');
  let query = client.from('announcements').select('*, announcement_attachments(*)').order('created_at', { ascending: false });
  if (['bem', 'bpm', 'mpm', 'ukm'].includes(profile.role)) query = query.eq('pemilik_ormawa', profile.role);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []).map((row: DbAnnouncement) => mapAnnouncement(row, client));
}

export async function uploadAnnouncementImage(
  file: File,
  ownerRole: 'biro' | 'bem' | 'bpm' | 'mpm'| 'ukm',
  client: SupabaseClient = supabase,
): Promise<{ path: string; url: string }> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `${ownerRole}/${crypto.randomUUID()}-${safeName}`;
  const storedPath = await uploadFile('announcement-media', path, file, undefined, client);
  return { path: storedPath, url: getPublicFileUrl('announcement-media', storedPath, client) };
}

const validateAnnouncement = (input: BuatPengumumanInput): void => {
  if (!input.judul.trim()) throw new Error('Judul pengumuman wajib diisi.');
  if (!input.isi.trim()) throw new Error('Isi pengumuman wajib diisi.');
  if (!/^\d{4}\/\d{4}$/.test(input.tahunAkademik)) throw new Error('Tahun akademik wajib dipilih.');
  if (!['Beasiswa', 'Kegiatan Ormawa', 'Umum'].includes(input.kategori)) {
    throw new Error('Kategori pengumuman tidak valid.');
  }
  if (input.kategori === 'Beasiswa') {
    if (!input.namaBeasiswa?.trim()) throw new Error('Nama beasiswa wajib dipilih.');
    if (!input.tanggalMulaiPendaftaran || !input.tanggalSelesaiPendaftaran) throw new Error('Tanggal mulai dan tanggal berakhir pendaftaran wajib diisi.');
    if (input.tanggalSelesaiPendaftaran < input.tanggalMulaiPendaftaran) throw new Error('Tanggal berakhir pendaftaran tidak boleh sebelum tanggal mulai.');
    if (!input.persyaratan?.some((item) => item.trim())) throw new Error('Persyaratan beasiswa wajib diisi.');
  } else if (input.kategori === 'Kegiatan Ormawa') {
    if (!input.namaOrmawa?.trim()) throw new Error('Nama Ormawa wajib ditentukan.');
    if (!input.tanggalKegiatan || !input.tanggalSelesaiKegiatan) {
      throw new Error('Tanggal mulai dan tanggal berakhir kegiatan wajib diisi.');
    }
    if (input.tanggalSelesaiKegiatan < input.tanggalKegiatan) {
      throw new Error('Tanggal berakhir kegiatan tidak boleh sebelum tanggal mulai.');
    }
    if (!input.waktuMulai || !input.waktuSelesai) throw new Error('Waktu kegiatan tidak valid.');
    if (input.tanggalSelesaiKegiatan === input.tanggalKegiatan && input.waktuSelesai <= input.waktuMulai) {
      throw new Error('Waktu kegiatan tidak valid.');
    }
    if (!input.lokasi?.trim()) throw new Error('Lokasi kegiatan wajib diisi.');
  } else if (input.kategori === 'Umum') {
    const tglMulai = input.tanggalKegiatan?.trim() || '';
    const tglSelesai = input.tanggalSelesaiKegiatan?.trim() || '';
    const wktMulai = input.waktuMulai?.trim() || '';
    const wktSelesai = input.waktuSelesai?.trim() || '';
    if (tglSelesai && !tglMulai) {
      throw new Error('Tanggal mulai wajib diisi jika tanggal berakhir diisi.');
    }
    if (tglMulai && tglSelesai && tglSelesai < tglMulai) {
      throw new Error('Tanggal berakhir tidak boleh sebelum tanggal mulai.');
    }
    if (wktSelesai && !wktMulai) {
      throw new Error('Waktu mulai wajib diisi jika waktu selesai diisi.');
    }
    const lintasHari = Boolean(tglMulai && tglSelesai && tglSelesai > tglMulai);
    if (wktMulai && wktSelesai && !lintasHari && wktSelesai <= wktMulai) {
      throw new Error('Waktu kegiatan tidak valid.');
    }
  }
  if (!input.gambarUrl?.trim()) throw new Error('Foto pengumuman wajib diunggah.');
  if (input.tautanInformasi?.trim()) {
    try { const url = new URL(input.tautanInformasi); if (!['http:', 'https:'].includes(url.protocol)) throw new Error(); }
    catch { throw new Error('Tautan informasi harus berupa URL http atau https yang valid.'); }
  }
};

export async function createAnnouncement(
  input: BuatPengumumanInput,
  options: { gambarPath: string },
  client: SupabaseClient = supabase,
): Promise<PengumumanItem> {
  validateAnnouncement(input);
  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError || !userData.user) throw new Error('Sesi login tidak ditemukan.');
  const { data: profile, error: profileError } = await client.from('profiles').select('role').eq('id', userData.user.id).single();
  if (profileError || !profile) throw new Error('Profil akun tidak ditemukan.');
  const role = profile.role as 'biro' | 'bem' | 'bpm' | 'mpm' | 'ukm';
  if (role !== 'biro' && input.kategori !== 'Kegiatan Ormawa') throw new Error('Akun Ormawa hanya dapat menerbitkan pengumuman Kegiatan Ormawa.');
  let publisherName = 'Biro Kemahasiswaan';
  if (role !== 'biro') {
    const { data: organization } = await client.from('ormawa_profiles').select('nama').eq('role', role).maybeSingle();
    publisherName = organization?.nama ?? role.toUpperCase();
  }
  const payload = {
    judul: input.judul,
    kategori: input.kategori,
    isi: input.isi,
    tahun_akademik: input.tahunAkademik,
    penerbit_role: role,
    penerbit_nama: publisherName,
    pemilik_ormawa: role === 'biro' ? null : role,
    tanggal_publikasi: input.tanggalPublikasi ?? new Date().toISOString(),
    gambar_path: options.gambarPath,
    tanggal_kegiatan: input.tanggalKegiatan?.trim() || null,
    tanggal_selesai_kegiatan: input.tanggalSelesaiKegiatan?.trim() || null,
    waktu_mulai: input.waktuMulai?.trim() || null,
    waktu_selesai: input.waktuSelesai?.trim() || null,
    lokasi: input.lokasi?.trim() || null,
    kontak: input.kontak?.trim() || null,
    nama_beasiswa: input.namaBeasiswa?.trim() || null,
    nama_ormawa: input.namaOrmawa?.trim() || null,
    tanggal_mulai_pendaftaran: input.tanggalMulaiPendaftaran?.trim() || null,
    tanggal_selesai_pendaftaran: input.tanggalSelesaiPendaftaran?.trim() || null,
    persyaratan: input.persyaratan ?? [],
    tautan_informasi: input.tautanInformasi?.trim() || null,
    created_by: userData.user.id,
  };
  const { data, error } = await client.from('announcements').insert(payload).select('*, announcement_attachments(*)').single();
  if (error) throw new Error(error.message);
  return mapAnnouncement(data, client);
}

export async function updateAnnouncement(
  id: string,
  changes: PerbaruiPengumumanInput & { gambarPath?: string },
  client: SupabaseClient = supabase,
): Promise<PengumumanItem> {
  const { data: current, error: currentError } = await client.from('announcements').select('*').eq('id', id).single();
  if (currentError || !current) throw new Error(currentError?.message ?? 'Pengumuman tidak ditemukan.');
  const { data: authData } = await client.auth.getUser();
  const { data: profile } = authData.user ? await client.from('profiles').select('role').eq('id', authData.user.id).single() : { data: null };
  if (profile?.role !== 'biro' && changes.kategori && changes.kategori !== 'Kegiatan Ormawa') {
    throw new Error('Akun Ormawa hanya dapat menerbitkan pengumuman Kegiatan Ormawa.');
  }
  const kategoriTujuan = (changes.kategori ?? current.kategori) as KategoriPengumuman;
  const switchingToUmum = kategoriTujuan === 'Umum' && current.kategori !== 'Umum';
  const merged: BuatPengumumanInput = {
    judul: changes.judul ?? current.judul,
    kategori: kategoriTujuan,
    isi: changes.isi ?? current.isi,
    tahunAkademik: changes.tahunAkademik ?? current.tahun_akademik,
    gambarUrl: 'stored-image',
    namaBeasiswa: changes.namaBeasiswa ?? current.nama_beasiswa ?? undefined,
    namaOrmawa: changes.namaOrmawa ?? current.nama_ormawa ?? undefined,
    tanggalMulaiPendaftaran: changes.tanggalMulaiPendaftaran ?? current.tanggal_mulai_pendaftaran ?? undefined,
    tanggalSelesaiPendaftaran: changes.tanggalSelesaiPendaftaran ?? current.tanggal_selesai_pendaftaran ?? undefined,
    persyaratan: changes.persyaratan ?? current.persyaratan ?? [],
    tanggalKegiatan: switchingToUmum
      ? changes.tanggalKegiatan
      : (changes.tanggalKegiatan ?? current.tanggal_kegiatan ?? undefined),
    tanggalSelesaiKegiatan: switchingToUmum
      ? changes.tanggalSelesaiKegiatan
      : (changes.tanggalSelesaiKegiatan ??
        current.tanggal_selesai_kegiatan ??
        (kategoriTujuan === 'Kegiatan Ormawa' ? current.tanggal_kegiatan ?? undefined : undefined)),
    waktuMulai: switchingToUmum
      ? changes.waktuMulai
      : (changes.waktuMulai ?? (current.waktu_mulai ? String(current.waktu_mulai).slice(0, 5) : undefined)),
    waktuSelesai: switchingToUmum
      ? changes.waktuSelesai
      : (changes.waktuSelesai ?? (current.waktu_selesai ? String(current.waktu_selesai).slice(0, 5) : undefined)),
    lokasi: switchingToUmum
      ? changes.lokasi
      : (changes.lokasi ?? current.lokasi ?? undefined),
    tautanInformasi: changes.tautanInformasi ?? current.tautan_informasi ?? undefined,
  };
  validateAnnouncement(merged);
  const mapping: Record<string, string> = {
    judul: 'judul', kategori: 'kategori', isi: 'isi', tahunAkademik: 'tahun_akademik',
    tanggalPublikasi: 'tanggal_publikasi', gambarPath: 'gambar_path',
    tanggalKegiatan: 'tanggal_kegiatan', tanggalSelesaiKegiatan: 'tanggal_selesai_kegiatan',
    waktuMulai: 'waktu_mulai', waktuSelesai: 'waktu_selesai', lokasi: 'lokasi', kontak: 'kontak',
    namaBeasiswa: 'nama_beasiswa', namaOrmawa: 'nama_ormawa', tanggalMulaiPendaftaran: 'tanggal_mulai_pendaftaran',
    tanggalSelesaiPendaftaran: 'tanggal_selesai_pendaftaran', persyaratan: 'persyaratan', tautanInformasi: 'tautan_informasi',
  };
  const nullableStringKeys = new Set([
    'tanggalKegiatan',
    'tanggalSelesaiKegiatan',
    'waktuMulai',
    'waktuSelesai',
    'lokasi',
    'kontak',
    'namaBeasiswa',
    'namaOrmawa',
    'tanggalMulaiPendaftaran',
    'tanggalSelesaiPendaftaran',
    'tautanInformasi',
  ]);
  const payload: Record<string, unknown> = {};
  Object.entries(changes).forEach(([key, value]) => {
    if (mapping[key] && value !== undefined) {
      if (nullableStringKeys.has(key) && typeof value === 'string') {
        payload[mapping[key]] = value.trim() || null;
      } else {
        payload[mapping[key]] = value;
      }
    }
  });
  if (changes.kategori && changes.kategori !== current.kategori) {
    if (changes.kategori === 'Umum') {
      payload.nama_beasiswa = null;
      payload.tanggal_mulai_pendaftaran = null;
      payload.tanggal_selesai_pendaftaran = null;
      payload.persyaratan = [];
      payload.nama_ormawa = null;
      if (changes.tanggalKegiatan === undefined) payload.tanggal_kegiatan = null;
      if (changes.tanggalSelesaiKegiatan === undefined) payload.tanggal_selesai_kegiatan = null;
      if (changes.waktuMulai === undefined) payload.waktu_mulai = null;
      if (changes.waktuSelesai === undefined) payload.waktu_selesai = null;
      if (changes.lokasi === undefined) payload.lokasi = null;
      if (changes.kontak === undefined) payload.kontak = null;
    } else if (changes.kategori === 'Beasiswa') {
      payload.nama_ormawa = null;
      payload.tanggal_kegiatan = null;
      payload.tanggal_selesai_kegiatan = null;
      payload.waktu_mulai = null;
      payload.waktu_selesai = null;
      payload.lokasi = null;
      payload.kontak = null;
    } else if (changes.kategori === 'Kegiatan Ormawa') {
      payload.nama_beasiswa = null;
      payload.tanggal_mulai_pendaftaran = null;
      payload.tanggal_selesai_pendaftaran = null;
      payload.persyaratan = [];
    }
  }
  const { data, error } = await client.from('announcements').update(payload).eq('id', id).select('*, announcement_attachments(*)').single();
  if (error) throw new Error(error.message);
  return mapAnnouncement(data, client);
}

export async function deleteAnnouncement(id: string, client: SupabaseClient = supabase): Promise<void> {
  const { data: existing, error: readError } = await client.from('announcements').select('gambar_path').eq('id', id).maybeSingle();
  if (readError) throw new Error(readError.message);
  const { error } = await client.from('announcements').delete().eq('id', id);
  if (error) throw new Error(error.message);
  if (existing?.gambar_path) {
    try { await deleteFile('announcement-media', existing.gambar_path, client); }
    catch (cleanupError) { console.warn('Pengumuman terhapus, tetapi file gambar belum berhasil dibersihkan:', cleanupError); }
  }
}