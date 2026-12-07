import { supabase } from '../config/supabase';

type SupabaseClient = typeof supabase;

export type StorageBucket = 'announcement-media' | 'organization-media' | 'activity-documents';

export async function uploadFile(
  bucket: StorageBucket,
  path: string,
  file: File,
  options?: { upsert?: boolean },
  client: SupabaseClient = supabase,
): Promise<string> {
  const { data, error } = await client.storage.from(bucket).upload(path, file, {
    upsert: options?.upsert ?? false,
    contentType: file.type || undefined,
  });
  if (error) throw new Error(error.message);
  return data.path;
}

export function getPublicFileUrl(
  bucket: 'announcement-media' | 'organization-media',
  path: string,
  client: SupabaseClient = supabase,
): string {
  return client.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

export async function getPrivateFileUrl(
  path: string,
  expiresInSeconds = 300,
  client: SupabaseClient = supabase,
): Promise<string> {
  const { data, error } = await client.storage.from('activity-documents').createSignedUrl(path, expiresInSeconds);
  if (error) throw new Error(error.message);
  return data.signedUrl;
}

export async function deleteFile(
  bucket: StorageBucket,
  path: string,
  client: SupabaseClient = supabase,
): Promise<void> {
  const { error } = await client.storage.from(bucket).remove([path]);
  if (error) throw new Error(error.message);
}
