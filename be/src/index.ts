import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { supabase } from './config/supabase';

import accountRoutes from './routes/accountRoutes';
import announcementRoutes from './routes/announcementRoutes';
import authRoutes from './routes/authRoutes';
import dashboardRoutes from './routes/dashboardRoutes';
import documentRoutes from './routes/documentRoutes';
import memberRoutes from './routes/memberRoutes';
import periodRoutes from './routes/periodRoutes';
import profileRoutes from './routes/profileRoutes';
import scholarshipRoutes from './routes/scholarshipRoutes';
import settingsRoutes from './routes/settingsRoutes';
import storageRoutes from './routes/storageRoutes';
import structureRoutes from './routes/structureRoutes';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'OK',
    message: 'Server BE SI-BEO aktif',
    supabaseConnected: Boolean(supabase),
  });
});

app.use('/api/accounts', accountRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/members', memberRoutes);
app.use('/api/periods', periodRoutes);
app.use('/api/profiles', profileRoutes);
app.use('/api/scholarships', scholarshipRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/storage', storageRoutes);
app.use('/api/structures', structureRoutes);

app.use('/api', (_req, res) => {
  res.status(404).json({ message: 'Endpoint API tidak ditemukan.' });
});

app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  const status = err?.status || err?.statusCode || (err?.type === 'entity.too.large' ? 413 : 400);
  res.status(status).json({
    message: err?.message || 'Terjadi kesalahan pada server backend.',
  });
});

app.listen(PORT, () => {
  console.log(`Server BE berjalan di http://localhost:${PORT}`);
});