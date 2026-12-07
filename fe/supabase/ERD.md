# SI-BEO Database ERD

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : has
  PROFILES ||--o{ ANNOUNCEMENTS : creates
  PROFILES ||--o{ DOCUMENTS : submits
  PROFILES ||--o{ DOCUMENT_REVIEWS : reviews
  PROFILES ||--o{ ORGANIZATION_STRUCTURES : updates
  PROFILES ||--o{ BUREAU_STRUCTURES : updates

  ANNOUNCEMENTS ||--o{ ANNOUNCEMENT_ATTACHMENTS : has
  ORMAWA_PROFILES ||--o{ ORMAWA_MEMBERS : owns

  DOCUMENTS ||--o{ DOCUMENT_VERSIONS : versioned_as
  DOCUMENTS ||--o{ DOCUMENT_REVIEWS : reviewed_by
  DOCUMENTS ||--o| ACTIVITY_AGENDAS : proposal_generates
  ACTIVITY_AGENDAS ||--o| DOCUMENTS : report_for

  SCHOLARSHIP_APPLICANTS ||--o| SCHOLARSHIP_RECIPIENTS : accepted_as
  SCHOLARSHIP_APPLICANTS ||--o{ SCHOLARSHIP_HISTORY : archived_as
  SCHOLARSHIP_RECIPIENTS ||--o{ SCHOLARSHIP_HISTORY : archived_as

  ACADEMIC_PERIODS {
    uuid id PK
    text tahun UK
    boolean aktif
  }
  PROFILES {
    uuid id PK,FK
    text email
    text role
    text status
  }
  ANNOUNCEMENTS {
    uuid id PK
    text kategori
    text penerbit_role
    uuid created_by FK
  }
  DOCUMENTS {
    uuid id PK
    text jenis
    text pengirim
    text status_mpm
    text status_biro
    uuid created_by FK
    uuid agenda_id FK
  }
  DOCUMENT_VERSIONS {
    uuid id PK
    uuid document_id FK
    int versi
  }
  DOCUMENT_REVIEWS {
    uuid id PK
    uuid document_id FK
    uuid reviewer_id FK
  }
  ACTIVITY_AGENDAS {
    uuid id PK
    uuid proposal_document_id FK
    uuid report_document_id FK
    text status_kegiatan
  }
```

Notes:
- `activity_agendas.proposal_document_id` is unique, so one approved proposal creates at most one agenda.
- `activity_agendas.report_document_id` is unique, so one agenda has at most one report.
- `activity_documents.agenda_id` links a report to its agenda; proposal-to-agenda linkage is stored on the agenda row.
- Account role and approval status are stored in `profiles`, while password hashes and sessions are managed by Supabase Auth.
