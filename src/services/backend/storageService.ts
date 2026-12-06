import { supabase, requireSupabaseConfig } from '../../lib/supabase';

export type StorageBucket = 'announcement-media' | 'organization-media' | 'activity-documents';

export async function uploadFile(
  bucket: StorageBucket,
  path: string,
  file: File,
  options?: { upsert?: boolean },
): Promise<string> {
  requireSupabaseConfig();
  const { data, error } = await supabase.storage.from(bucket).upload(path, file, {
    upsert: options?.upsert ?? false,
    contentType: file.type || undefined,
  });
  if (error) throw new Error(error.message);
  return data.path;
}

export function getPublicFileUrl(bucket: 'announcement-media' | 'organization-media', path: string): string {
  requireSupabaseConfig();
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

export async function getPrivateFileUrl(path: string, expiresInSeconds = 300): Promise<string> {
  requireSupabaseConfig();
  const { data, error } = await supabase.storage.from('activity-documents').createSignedUrl(path, expiresInSeconds);
  if (error) throw new Error(error.message);
  return data.signedUrl;
}

export async function deleteFile(bucket: StorageBucket, path: string): Promise<void> {
  requireSupabaseConfig();
  const { error } = await supabase.storage.from(bucket).remove([path]);
  if (error) throw new Error(error.message);
}
