import { Request, Response } from 'express';
import * as storageService from '../services/storageService';
import { createScopedSupabase } from '../config/supabase';
import { getQuery } from '../utils/params';

export async function uploadFileHandler(req: Request, res: Response) {
  try {
    const file = req.file;
    const bucket = req.body.bucket as storageService.StorageBucket;
    const path = req.body.path as string;

    if (!file || !bucket || !path) {
      res.status(400).json({ message: 'File, bucket, dan path wajib diisi.' });
      return;
    }

    const client = createScopedSupabase(req.headers.authorization);
    const blob = new File([new Uint8Array(file.buffer)], file.originalname, {
      type: file.mimetype,
    });

    const storedPath = await storageService.uploadFile(bucket, path, blob, {
      upsert: req.body.upsert === 'true',
    }, client);

    const url =
      bucket === 'activity-documents'
        ? await storageService.getPrivateFileUrl(storedPath, 1800, client)
        : storageService.getPublicFileUrl(bucket, storedPath, client);

    res.status(201).json({ path: storedPath, url });
  } catch (err: any) {
    res.status(400).json({ message: err.message || 'Gagal mengunggah berkas.' });
  }
}

export async function getPublicUrl(req: Request, res: Response) {
  try {
    const bucket = getQuery(req.query.bucket) as 'announcement-media' | 'organization-media';
    const path = getQuery(req.query.path);
    if (!bucket || !path) {
      res.status(400).json({ message: 'Query bucket dan path wajib diisi.' });
      return;
    }
    const client = createScopedSupabase(req.headers.authorization);
    const url = storageService.getPublicFileUrl(bucket, path, client);
    res.json({ url });
  } catch (err: any) {
    res.status(400).json({ message: err.message });
  }
}

export async function getSignedUrl(req: Request, res: Response) {
  try {
    const path = getQuery(req.query.path);
    const expiresIn = Number(getQuery(req.query.expiresIn) ?? 300);
    if (!path) {
      res.status(400).json({ message: 'Query path wajib diisi.' });
      return;
    }
    const client = createScopedSupabase(req.headers.authorization);
    const url = await storageService.getPrivateFileUrl(path, expiresIn, client);
    res.json({ url });
  } catch (err: any) {
    res.status(400).json({ message: err.message });
  }
}

export async function removeFile(req: Request, res: Response) {
  try {
    const { bucket, path } = req.body;
    if (!bucket || !path) {
      res.status(400).json({ message: 'Bucket dan path wajib diisi.' });
      return;
    }
    const client = createScopedSupabase(req.headers.authorization);
    await storageService.deleteFile(bucket, path, client);
    res.json({ message: 'Berkas berhasil dihapus.' });
  } catch (err: any) {
    res.status(400).json({ message: err.message });
  }
}