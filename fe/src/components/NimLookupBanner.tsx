import { useState } from 'react';
import type {
  SemesterPeriode,
  StudentLookupResult,
} from '../services/backend/scholarshipService';
import { evaluateNimFormConflicts } from '../hooks/useNimLookup';

interface NimLookupBannerProps {
  lookup: StudentLookupResult | null;
  loading: boolean;
  error: string | null;
  form: {
    nama: string;
    semester: number | string;
    beasiswa: string;
    periode: string;
    semesterPeriode: SemesterPeriode;
    targetStatus?: string;
  };
  allowNameChange: boolean;
  onToggleAllowNameChange: (checked: boolean) => void;
  allowSameSemester: boolean;
  onToggleAllowSameSemester: (checked: boolean) => void;
  onApplyProfile: (profile: {
    nama: string;
    fakultas: string;
    prodi: string;
    suggestedSemester: number | null;
  }) => void;
}

export function NimLookupBanner({
  lookup,
  loading,
  error,
  form,
  allowNameChange,
  onToggleAllowNameChange,
  allowSameSemester,
  onToggleAllowSameSemester,
  onApplyProfile,
}: NimLookupBannerProps) {
  const [showAll, setShowAll] = useState(false);

  if (loading) {
    return (
      <p className="mt-2 text-xs text-slate-500">
        Memeriksa riwayat NIM di database...
      </p>
    );
  }

  if (error) {
    return (
      <div className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
        {error}
      </div>
    );
  }

  if (!lookup?.found || !lookup.profile) return null;

  const { exactDuplicate, activeConflict, nameMismatch, canonicalNama, semesterIssue } =
    evaluateNimFormConflicts(lookup, form);
  const visibleRecords = showAll ? lookup.records : lookup.records.slice(0, 3);

  return (
    <div className="mt-2 space-y-2 rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs text-slate-700">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-sky-900">
            Riwayat NIM ditemukan: {lookup.profile.nama}
          </p>
          <p className="text-sky-800">
            {lookup.profile.fakultas} · {lookup.profile.prodi}
            {lookup.profile.latestSemester !== null && (
              <>
                {' '}
                · Terakhir tercatat Semester {lookup.profile.latestSemester} (
                {lookup.profile.latestPeriode} · {lookup.profile.latestSemesterPeriode})
              </>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onApplyProfile({
              nama: lookup.profile!.nama,
              fakultas: lookup.profile!.fakultas,
              prodi: lookup.profile!.prodi,
              suggestedSemester: lookup.profile!.suggestedSemester,
            })
          }
          className="rounded-md bg-sky-600 px-2.5 py-1 font-medium text-white hover:bg-sky-700"
        >
          Isi Otomatis Biodata
        </button>
      </div>

      {exactDuplicate && (
        <div className="rounded-md border border-rose-300 bg-rose-50 px-2.5 py-2 text-rose-800">
          <strong>Duplikat batch:</strong> NIM ini sudah tercatat di{' '}
          <strong>{exactDuplicate.beasiswa}</strong> ({exactDuplicate.periode} ·{' '}
          {exactDuplicate.semesterPeriode}) dengan status{' '}
          <strong>{exactDuplicate.status}</strong>. Pilih periode, semester periode, atau
          program beasiswa lain.
        </div>
      )}

      {!exactDuplicate && activeConflict && (
        <div className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-2 text-amber-900">
          <strong>Konflik beasiswa aktif:</strong> Masih aktif sebagai{' '}
          <strong>Penerima</strong> {activeConflict.beasiswa} ({activeConflict.periode} ·{' '}
          {activeConflict.semesterPeriode}). Tandai Selesai/Diberhentikan dulu di Data
          Penerima.
        </div>
      )}

      {nameMismatch && (
        <div className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-2 text-amber-900">
          <p>
            Ejaan nama berbeda dari data lama (<strong>{canonicalNama}</strong>). Gunakan
            nama lama agar riwayat tidak terpecah.
          </p>
          <label className="mt-1.5 flex items-center gap-2 font-medium">
            <input
              type="checkbox"
              checked={allowNameChange}
              onChange={(e) => onToggleAllowNameChange(e.target.checked)}
            />
            Konfirmasi perubahan ejaan nama (koreksi data resmi)
          </label>
        </div>
      )}

      {semesterIssue && (
        <div className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-2 text-amber-900">
          <p>
            Pada batch sebelumnya ({semesterIssue.prevLabel}), mahasiswa tercatat di{' '}
            <strong>Semester {semesterIssue.prevSemester}</strong>. Pastikan semester
            dinaikkan (minimal <strong>Semester {semesterIssue.minNext}</strong>).
          </p>
          <label className="mt-1.5 flex items-center gap-2 font-medium">
            <input
              type="checkbox"
              checked={allowSameSemester}
              onChange={(e) => onToggleAllowSameSemester(e.target.checked)}
            />
            Konfirmasi semester tetap/sama (mis. cuti atau mengulang semester)
          </label>
        </div>
      )}

      <div className="border-t border-sky-200 pt-2">
        <ul className="space-y-1">
          {visibleRecords.map((rec) => (
            <li key={`${rec.sumber}-${rec.id}`} className="flex flex-wrap justify-between gap-2">
              <span>
                {rec.beasiswa} · {rec.periode} ({rec.semesterPeriode})
                {rec.semester !== null ? ` · Sem ${rec.semester}` : ''}
              </span>
              <span className="font-medium text-slate-700">
                {rec.status} ({rec.sumber})
              </span>
            </li>
          ))}
        </ul>
        {lookup.records.length > 3 && (
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="mt-1.5 font-medium text-sky-700 underline"
          >
            {showAll ? 'Tampilkan lebih sedikit' : `Lihat semua (${lookup.records.length}) riwayat`}
          </button>
        )}
      </div>
    </div>
  );
}