import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  SemesterPeriode,
  StudentHistoryRecord,
  StudentLookupResult,
} from '../services/backend/scholarshipService';

const normalizeKey = (val: string) => val.trim().replace(/\s+/g, ' ').toLowerCase();
const normalizePeriode = (val: string) =>
  val.trim().replace(/\s*\/\s*/g, '/').replace(/\s+/g, ' ');

const parseStartYear = (periode: string): number | null => {
  const match = normalizePeriode(periode).match(/\b(?:19|20)\d{2}\b/);
  return match ? Number(match[0]) : null;
};

const semRank = (sem: SemesterPeriode) => (sem === 'Ganjil' ? 1 : sem === 'Genap' ? 2 : 0);

const compareBatch = (
  a: { periode: string; semesterPeriode: SemesterPeriode },
  b: { periode: string; semesterPeriode: SemesterPeriode },
) => {
  const ya = parseStartYear(a.periode);
  const yb = parseStartYear(b.periode);
  if (ya === null || yb === null) return 0;
  if (ya !== yb) return ya - yb;
  const ra = semRank(a.semesterPeriode);
  const rb = semRank(b.semesterPeriode);
  if (ra === 0 || rb === 0) return 0;
  return ra - rb;
};

export function useNimLookup(
  nim: string,
  lookupFn: (cleanNim: string) => Promise<StudentLookupResult>,
  enabled = true,
  delayMs = 400,
) {
  const [result, setResult] = useState<StudentLookupResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reqIdRef = useRef(0);
  const lookupFnRef = useRef(lookupFn);
  lookupFnRef.current = lookupFn;

  const runLookup = useCallback(
    async (rawNim: string) => {
      const clean = rawNim.trim().replace(/\s+/g, '');
      const currentReq = ++reqIdRef.current;

      if (!enabled || clean.length < 4) {
        setResult(null);
        setError(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const data = await lookupFnRef.current(clean);
        if (reqIdRef.current === currentReq) {
          setResult(data);
        }
      } catch (err) {
        if (reqIdRef.current === currentReq) {
          setResult(null);
          setError(err instanceof Error ? err.message : 'Gagal mengecek riwayat NIM.');
        }
      } finally {
        if (reqIdRef.current === currentReq) {
          setLoading(false);
        }
      }
    },
    [enabled],
  );

  useEffect(() => {
    const clean = nim.trim().replace(/\s+/g, '');
    if (!enabled || clean.length < 4) {
      reqIdRef.current += 1;
      setResult(null);
      setError(null);
      setLoading(false);
      return;
    }

    const timer = window.setTimeout(() => {
      void runLookup(clean);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [nim, enabled, delayMs, runLookup]);

  return {
    result,
    loading,
    error,
    lookupNow: () => void runLookup(nim),
  };
}

export function evaluateNimFormConflicts(
  lookup: StudentLookupResult | null,
  form: {
    nama: string;
    semester: number | string;
    beasiswa: string;
    periode: string;
    semesterPeriode: SemesterPeriode;
    targetStatus?: string;
  },
) {
  if (!lookup?.found || !lookup.profile) {
    return {
      exactDuplicate: null as StudentHistoryRecord | null,
      activeConflict: null as StudentLookupResult['activeScholarship'],
      nameMismatch: false,
      canonicalNama: '',
      semesterIssue: null as { prevSemester: number; prevLabel: string; minNext: number } | null,
    };
  }

  const targetBeasiswaKey = normalizeKey(form.beasiswa);
  const targetPeriodeKey = normalizePeriode(form.periode);

  const exactDuplicate =
    targetBeasiswaKey && targetPeriodeKey
      ? lookup.records.find(
          (r) =>
            r.sumber !== 'Riwayat Arsip' &&
            normalizeKey(r.beasiswa) === targetBeasiswaKey &&
            normalizePeriode(r.periode) === targetPeriodeKey &&
            r.semesterPeriode === form.semesterPeriode,
        ) ?? null
      : null;

  const activeMatch =
    form.targetStatus === 'Penerima' && targetPeriodeKey
      ? lookup.records.find(
          (r) =>
            r.sumber === 'Penerima' &&
            r.status === 'Penerima' &&
            normalizePeriode(r.periode) === targetPeriodeKey,
        ) ?? null
      : null;

  const activeConflict: StudentLookupResult['activeScholarship'] = activeMatch
    ? {
        id: activeMatch.id,
        beasiswa: activeMatch.beasiswa,
        periode: activeMatch.periode,
        semesterPeriode: activeMatch.semesterPeriode,
      }
    : form.targetStatus === 'Penerima' &&
        lookup.activeScholarship &&
        normalizePeriode(lookup.activeScholarship.periode) === targetPeriodeKey
      ? lookup.activeScholarship
      : null;

  const canonicalNama = lookup.profile.nama;
  const nameMismatch =
    form.nama.trim() !== '' && normalizeKey(form.nama) !== normalizeKey(canonicalNama);

  const parsedSem = Number(form.semester);
  let semesterIssue: { prevSemester: number; prevLabel: string; minNext: number } | null = null;
  if (Number.isInteger(parsedSem) && parsedSem > 0 && targetPeriodeKey) {
    const earlier = lookup.records
      .filter(
        (r) =>
          r.semester !== null &&
          compareBatch(
            { periode: targetPeriodeKey, semesterPeriode: form.semesterPeriode },
            { periode: r.periode, semesterPeriode: r.semesterPeriode },
          ) > 0,
      )
      .sort((a, b) => {
        const diff = compareBatch(
          { periode: b.periode, semesterPeriode: b.semesterPeriode },
          { periode: a.periode, semesterPeriode: a.semesterPeriode },
        );
        return diff !== 0 ? diff : (b.semester ?? 0) - (a.semester ?? 0);
      })[0];

    if (
      earlier &&
      earlier.semester !== null &&
      earlier.semester < 20 &&
      parsedSem <= earlier.semester
    ) {
      semesterIssue = {
        prevSemester: earlier.semester,
        prevLabel: `${earlier.periode} · ${earlier.semesterPeriode}`,
        minNext: Math.min(20, earlier.semester + 1),
      };
    }
  }

  return { exactDuplicate, activeConflict, nameMismatch, canonicalNama, semesterIssue };
}