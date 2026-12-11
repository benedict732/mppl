# Panduan Konfigurasi dan Pengujian Lupa Password SI-BEO

Perbaikan kode pada fitur lupa password sudah diterapkan pada frontend dan backend. Agar email pemulihan benar-benar dapat diterima dan tautannya kembali ke aplikasi yang benar, konfigurasi Supabase berikut tetap wajib dilakukan.

## 1. Konfigurasi environment

Frontend (`fe/.env.local`):

```env
VITE_SUPABASE_URL=https://PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=SUPABASE_ANON_KEY
VITE_API_URL=http://localhost:5000/api
```

Backend (`be/.env`):

```env
SUPABASE_URL=https://PROJECT_REF.supabase.co
SUPABASE_ANON_KEY=SUPABASE_ANON_KEY
FRONTEND_URL=http://localhost:5173
PORT=5000
```

Untuk deployment, ganti `FRONTEND_URL` dengan origin frontend produksi, misalnya `https://sibeo.example.ac.id`. Jangan gunakan service-role key pada frontend. Jangan commit atau bagikan file `.env`.

## 2. Konfigurasi URL di Supabase

Buka Supabase Dashboard → Authentication → URL Configuration.

- **Site URL**: isi origin frontend, misalnya `http://localhost:5173`.
- **Redirect URLs**: tambahkan `http://localhost:5173/reset-password`.
- Untuk produksi, tambahkan juga URL persis `https://domain-frontend-anda/reset-password`.
- Pastikan URL yang digunakan browser sama dengan salah satu URL yang diizinkan.

Supabase hanya akan mengarahkan email pemulihan ke URL yang diizinkan. Jika URL tidak terdaftar, permintaan dapat gagal atau tautan tidak kembali ke halaman reset SI-BEO.

## 3. Konfigurasi email

Buka Authentication → Providers → Email dan pastikan provider Email aktif.

Untuk pengujian awal, periksa apakah email benar-benar terkirim. Periksa juga folder Spam/Junk. Pengiriman email bawaan Supabase memiliki batasan dan rate limit; untuk penggunaan nyata/produksi, konfigurasi SMTP khusus pada Authentication → SMTP Settings sangat disarankan.

Jika menggunakan template email kustom, pastikan tautan reset tetap menggunakan URL konfirmasi Supabase (`{{ .ConfirmationURL }}`), bukan tautan statis yang dibuat sendiri.

## 4. Alur pengujian

1. Jalankan backend dari folder `be` dan frontend dari folder `fe`.
2. Buka `/biro/lupa-password` atau `/ormawa/lupa-password`.
3. Masukkan email akun yang terdaftar dan kirim tautan pemulihan.
4. Buka email terbaru dari Supabase. Gunakan tautan sekali pakai yang paling baru; jangan menggunakan tautan lama setelah meminta pengiriman ulang.
5. Pastikan browser diarahkan ke `/reset-password`.
6. Masukkan kata sandi baru minimal 8 karakter, dengan huruf kapital, angka, dan karakter khusus, lalu konfirmasi.
7. Setelah berhasil, sesi pemulihan dibersihkan dan aplikasi mengarahkan pengguna ke halaman login sesuai role.
8. Login menggunakan kata sandi baru.

## 5. Jika masih gagal

- **Email tidak masuk**: periksa Spam/Junk, status provider Email, konfigurasi SMTP, serta rate limit email Supabase.
- **Invalid redirect URL**: pastikan URL `/reset-password` terdaftar di Redirect URLs dan origin browser cocok.
- **Tautan kedaluwarsa/tidak valid**: minta tautan baru dan gunakan email paling baru. Tautan pemulihan bersifat sekali pakai dan memiliki masa berlaku.
- **Berhasil membuka halaman tetapi gagal menyimpan kata sandi**: periksa log backend (`be`) dan pastikan `SUPABASE_URL` serta `SUPABASE_ANON_KEY` backend menunjuk ke proyek Supabase yang sama dengan frontend.
- **Kembali ke login tetapi kata sandi lama masih berlaku**: periksa respons endpoint `PATCH /api/auth/password` dan log backend; jangan menganggap perubahan berhasil sebelum muncul pesan berhasil di halaman.

Kode tidak mengubah desain halaman lupa password atau halaman reset password.
