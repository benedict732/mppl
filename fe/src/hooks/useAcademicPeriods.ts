import { useEffect, useState } from 'react';
import {
  ambilDaftarTahunPeriode,
  EVENT_PERIODE_UPDATED,
  sinkronPeriodeDariBackend,
} from '../utils/periodeStorage';

/** Shared academic-period options, refreshed whenever the backend period list changes. */
export function useAcademicPeriods(): string[] {
  const [periods, setPeriods] = useState<string[]>(() => ambilDaftarTahunPeriode());

  useEffect(() => {
    const refresh = () => setPeriods(ambilDaftarTahunPeriode());
    window.addEventListener(EVENT_PERIODE_UPDATED, refresh);
    void sinkronPeriodeDariBackend(true).then(refresh);
    return () => window.removeEventListener(EVENT_PERIODE_UPDATED, refresh);
  }, []);

  return periods;
}
