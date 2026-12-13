# Perubahan Login Multi-Akun per Tab — SI-BEO

## Tujuan

Setiap tab browser memiliki sesi autentikasi sendiri. Akun yang login di satu tab tidak menimpa atau mengeluarkan akun yang login di tab lain.

## Perubahan kode

1. `fe/src/lib/supabase.ts`
   - Supabase Auth menyimpan sesi pada `sessionStorage`.
   - `storageKey` dibuat unik untuk setiap tab dan dipertahankan selama refresh tab tersebut.
   - `storageKey` berbeda berarti kanal `BroadcastChannel` Supabase juga berbeda, sehingga event login/logout tidak disinkronkan antar-tab yang memiliki identitas tab berbeda.
2. `fe/src/services/backend/apiClient.ts`
   - Access token backend disimpan di `sessionStorage`, bukan `localStorage`.
3. `fe/src/utils/authStorage.ts`
   - Role dan penanda sesi aktif disimpan di `sessionStorage`.
   - Artefak autentikasi lama pada `localStorage` dibersihkan saat versi baru dimuat. Data aplikasi lain tidak disentuh.
4. `fe/src/services/backend/authService.ts`
   - Logout tetap membersihkan sesi lokal tab ini walaupun request logout backend gagal.
5. `fe/src/App.tsx`
   - Guard memvalidasi sesi tab aktif saat tab kembali mendapat fokus; tidak lagi mengandalkan event `storage` lintas-tab untuk status login.

## Dampak saat pertama kali menggunakan versi baru

Pengguna mungkin diminta login kembali satu kali setelah deployment. Ini disengaja karena token versi lama disimpan secara global di `localStorage`, sehingga tidak aman untuk diwariskan ke salah satu tab tertentu.

## Cara menguji

1. Buka aplikasi di Tab A dan login menggunakan akun pertama (misalnya Biro).
2. Buka tab baru secara normal (Ctrl+L lalu masukkan URL aplikasi, atau buka tab kosong baru dan masukkan URL). Jangan gunakan fitur **Duplicate Tab** untuk pengujian isolasi.
3. Di Tab B, login menggunakan akun kedua (misalnya BEM).
4. Kembali ke Tab A dan muat ulang halaman. Tab A harus tetap login sebagai Biro.
5. Kembali ke Tab B dan muat ulang halaman. Tab B harus tetap login sebagai BEM.
6. Logout dari Tab B. Tab A harus tetap login sebagai Biro.
7. Logout dari Tab A. Pastikan kedua tab kini meminta login masing-masing.
8. Uji pula kombinasi Biro, BEM/BPM/MPM, dan Superadmin.

## Catatan tentang Duplicate Tab

Browser dapat menyalin `sessionStorage` saat fitur **Duplicate Tab** digunakan. Karena itu, untuk menguji dua akun yang benar-benar independen, buat tab baru secara normal, bukan dengan menduplikasi tab yang sudah login. Jika produk harus mendukung isolasi penuh bahkan pada Duplicate Tab, diperlukan mekanisme identitas tab tambahan dan pengujian browser khusus.

## Validasi yang dilakukan pada source

- Frontend TypeScript `tsc -b`: lulus.
- Backend TypeScript `tsc --noEmit`: lulus.
- Build Vite penuh: belum dapat diselesaikan pada lingkungan pemeriksaan karena native binding Rolldown untuk Linux tidak tersedia pada `node_modules` di arsip. Jalankan `npm install`/`npm ci` di komputer pengembangan, kemudian `npm run build` di folder `fe`.

## File yang diubah

- `fe/src/lib/supabase.ts`
- `fe/src/services/backend/apiClient.ts`
- `fe/src/utils/authStorage.ts`
- `fe/src/services/backend/authService.ts`
- `fe/src/App.tsx`
