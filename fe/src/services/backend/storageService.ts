import { apiRequest } from './apiClient';

export type StorageBucket = 'announcement-media' | 'organization-media' | 'activity-documents';

export async function uploadFile(
  bucket: StorageBucket,
  path: string,
  file: File,
  options?: { upsert?: boolean },
): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('bucket', bucket);
  formData.append('path', path);
  if (options?.upsert) formData.append('upsert', 'true');

  const res = await apiRequest<{ path: string }>('/storage/upload', {
    method: 'POST',
    body: formData,
  });
  return res.path;
}

export async function getPublicFileUrl(
  bucket: 'announcement-media' | 'organization-media',
  path: string,
): Promise<string> {
  const res = await apiRequest<{ url: string }>(
    `/storage/public-url?bucket=${encodeURIComponent(bucket)}&path=${encodeURIComponent(path)}`,
  );
  return res.url;
}

export async function getPrivateFileUrl(path: string, expiresInSeconds = 300): Promise<string> {
  const res = await apiRequest<{ url: string }>(
    `/storage/signed-url?path=${encodeURIComponent(path)}&expiresIn=${expiresInSeconds}`,
  );
  return res.url;
}

export const deleteFile = (bucket: StorageBucket, path: string) =>
  apiRequest<void>('/storage/file', {
    method: 'DELETE',
    body: JSON.stringify({ bucket, path }),
  });