# SI-BEO Backend (Supabase)

Backend target for the current `CodingMPPL (New).zip` frontend.

## Components

- PostgreSQL: normalized records for user profiles, account approvals, periods, scholarships, organizations, members, announcements, documents, document versions/reviews, agendas, applicants, recipients, and history.
- Supabase Auth: email/password authentication. Registration creates an account in `pending` status; only an active profile can enter the application.
- Row Level Security (RLS): role-based data access for `superadmin`, `biro`, `bem`, `bpm`, and `mpm`.
- Supabase Storage: public announcement/organization media and private activity documents.
- Database workflow functions: proposal approval creates an agenda, report submission is atomic, Biro/MPM reviews are validated, and approved reports lock the agenda.
- Edge Function: account deletion is performed with the service-role key on the server, never in the browser.

## 1. Create a Supabase project

1. Create a project at https://supabase.com/dashboard.
2. Open **Project Settings → API**.
3. Copy the Project URL and publishable/anon key.
4. In the project root, copy `.env.example` to `.env.local` and fill the values:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
```

Do not put the `service_role` key in any `VITE_` variable or frontend file.

Install the client dependency:

```bash
npm install
```

## 2. Create the database

### Install and run Supabase CLI on Windows

The Supabase JavaScript client (`@supabase/supabase-js`) does **not** install the Supabase CLI. If PowerShell reports that `supabase` is not recognized, run the CLI through `npx` instead:

```powershell
npx supabase@latest --version
npx supabase@latest login
npx supabase@latest link --project-ref YOUR_PROJECT_REF
npx supabase@latest db push
```

If prompted, allow `npx` to download the CLI package. You can also install the CLI as a project development dependency with `npm install --save-dev supabase`, then use `npx supabase` for subsequent commands.

If the CLI is not required, you can skip it and execute the migration directly in the Supabase Dashboard SQL Editor as described below.

Or open **SQL Editor** in the Supabase Dashboard and run the complete file:

`supabase/migrations/202612060001_initial_schema.sql`

Then optionally run `supabase/seed.sql` for the default academic periods and the three organization profile shells.

The migration creates these main tables:

| Table | Purpose |
|---|---|
| `profiles` | User identity, role, account approval status |
| `app_settings` | Registration open/close settings |
| `academic_periods` | Academic year configuration |
| `scholarship_profiles` | Permanent scholarship profiles |
| `ormawa_profiles` | BEM/BPM/MPM public profiles |
| `announcements` / `announcement_attachments` | Public announcements and attachments |
| `ormawa_members` | Organization member records |
| `organization_structures` / `bureau_structures` | Period-specific organization/Biro structures |
| `scholarship_applicants` | Scholarship candidate records |
| `scholarship_recipients` | Scholarship recipient records |
| `scholarship_history` | Archived scholarship status history |
| `activity_documents` | Proposal and activity report records |
| `document_versions` / `document_reviews` | Version and review history |
| `activity_agendas` | Agenda generated from approved proposals |

## 3. Bootstrap the first Super Admin

Super Admin must not be publicly self-registered.

1. Open **Authentication → Users → Add user** in Supabase Dashboard.
2. Create the trusted Super Admin email/password and confirm the email.
3. Copy that user's UUID.
4. Run this SQL in SQL Editor, replacing the UUID:

```sql
update public.profiles
set role = 'superadmin', status = 'aktif'
where id = 'YOUR_AUTH_USER_UUID';
```

5. Log in at `/superadmin/login` with that email/password.

The `superadmin` role cannot be selected through public sign-up metadata; the auth trigger only accepts `biro`, `bem`, `bpm`, or `mpm` and all new accounts start as `pending`.

## 4. Deploy the secure account deletion function

The Super Admin account management screen calls an Edge Function to delete Auth users. Deploy it with:

```powershell
npx supabase@latest functions deploy admin-delete-user
```

Supabase provides `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to deployed functions. Never copy the service-role key to the React application.

## 5. Configure Auth

In **Authentication → URL Configuration**:

- Site URL: `http://localhost:5173` for local development.
- Add the production frontend URL to Redirect URLs before deployment.
- Configure SMTP/email confirmation before real user onboarding.

New Biro/Ormawa sign-ups are stored as `pending`. Super Admin must approve the account by changing its status to `aktif` in the account management page. Deactivation changes status to `nonaktif`.

## 6. Storage buckets

The migration creates:

- `announcement-media` — public images and announcement attachments (10 MB limit).
- `organization-media` — public organization logos (5 MB limit).
- `activity-documents` — private PDF proposal/report files (25 MB limit).

Private activity documents must be accessed through signed URLs. The browser must never expose a service-role key.

## 7. Frontend integration status

The current patch introduces the Supabase client, auth integration for login/registration, account management service, and domain service modules for documents, announcements, profiles, members, scholarships, academic periods, and file storage.

The existing synchronous `localStorage` adapters still exist in several older screens. Those screens must be migrated to the asynchronous services before the app can be considered fully cloud-backed. This is intentional: a synchronous browser storage API cannot safely be replaced with network requests by changing only the storage implementation. The visual layout has not been redesigned.

## 8. Important workflow rules enforced in PostgreSQL

- Proposal decisions by Biro: `Disetujui`, `Revisi`, `Ditolak`.
- Report decisions by Biro: `Disetujui`, `Revisi` only.
- Proposal approved by Biro automatically creates one agenda.
- A report can only be submitted for a completed agenda owned by the submitting organization, and an agenda can have only one report.
- An approved report locks both the report and its agenda.
- MPM only reviews proposals from BEM/BPM submitted through the MPM route.
- Public visitors can read published announcements and public profiles, not internal account/document data.

## 9. Local development

```bash
npm install
npm run dev
npm run build
```

If `.env.local` is not configured, login/registration displays a backend configuration error rather than silently accepting the old demo passwords. This prevents the production authentication flow from falling back to hardcoded credentials.

## Integrasi Profil Beasiswa dan Profil Ormawa

Tahap ini menghubungkan halaman Kelola Profil Biro, Profil Organisasi Ormawa, daftar profil Visitor, dan halaman detail profil ke tabel `scholarship_profiles` serta `ormawa_profiles` di Supabase.

Sebelum menjalankan aplikasi versi ini, jalankan satu kali SQL pada `supabase/migrations/202612060003_profile_module.sql` melalui Supabase SQL Editor. Migrasi ini menambahkan data awal permanen untuk tiga profil beasiswa dan tiga profil Ormawa, serta memberikan hak akses tabel yang diperlukan. Kebijakan RLS yang sudah ada tetap menjadi pengendali hak akses.

Data profil lama yang tersimpan hanya di `localStorage` tidak otomatis dipindahkan. Migrasi SQL menyediakan data awal; jika sebelumnya ada perubahan khusus pada profil di browser, salin perubahan tersebut melalui halaman Kelola Profil setelah migrasi dijalankan.
