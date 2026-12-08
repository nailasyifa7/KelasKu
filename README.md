# KelasKu — Aplikasi Pembelajaran Daring (Google Auth + Supabase)

**KelasKu** adalah platform pembelajaran daring interaktif dengan estetika ramah (*soft pink, lavender, dan mint*) yang menghubungkan **Pelajar** dan **Pengajar** secara nyata melalui **Supabase Authentication (Google OAuth)**, **PostgreSQL + Row Level Security (RLS)**, dan **Supabase Realtime**.

---

## 📁 Struktur Aplikasi Modular

- `index.html` — Pengarah awal (*entry router*) berdasarkan sesi dan peran di database.
- `login.html` — Halaman login & registrasi menggunakan Google OAuth (`js/login.js`).
- `student.html` — Halaman khusus akun dengan peran `student` (`js/student.js`).
- `teacher.html` — Halaman khusus akun dengan peran `teacher` (`js/teacher.js`).
- `supabase.js` — Konfigurasi terpusat Supabase Client untuk seluruh halaman.
- `js/auth.js` — Autentikasi Google, `onAuthStateChange`, verifikasi role langsung dari tabel `profiles`, dan proteksi halaman.
- `js/ui.js` — Utilitas UI bersama, Modal, Toast, Modul Reader multi-bab, dan Modal Profil.
- `supabase_schema.sql` — Skema 12 tabel inti + `material_progress`, indeks, trigger keamanan, RPC kuis tanpa bocor kunci jawaban, RLS, dan Realtime publication.
- `style.css` — Desain asli KelasKu (soft pink, lavender, dan mint).

---

## ⚙️ Langkah Konfigurasi Manual (Supabase & Google OAuth)

1. **Buat Proyek Supabase**:
   - Buka [Supabase Dashboard](https://supabase.com/dashboard) dan buat proyek baru.
2. **Jalankan Skema SQL**:
   - Buka **SQL Editor** di Supabase, tempel isi file `supabase_schema.sql`, lalu jalankan (**Run**).
3. **Konfigurasi Google OAuth**:
   - Di Google Cloud Console, buat **OAuth 2.0 Client ID** (Web application) dan tambahkan Authorized Redirect URI dari Supabase (`https://<PROJECT_REF>.supabase.co/auth/v1/callback`).
   - Di Supabase Dashboard → **Authentication → Providers → Google**, aktifkan Google dan masukkan **Client ID** & **Client Secret**.
   - Di Supabase Dashboard → **Authentication → URL Configuration**, atur **Site URL** (misal `http://localhost:3000/login.html`) dan tambahkan **Redirect URLs** (misal `http://localhost:3000/**`).
4. **Isi `supabase.js`**:
   - Buka `supabase.js`, lalu isi `SUPABASE_URL` dan `SUPABASE_ANON_KEY` (hanya *anon/publishable key*, **jangan pernah** menaruh `service_role` key).
5. **Tetapkan Pengajar Pertama**:
   - Login terlebih dahulu via `login.html` menggunakan akun Google (otomatis terdaftar sebagai `student`).
   - Jalankan query berikut di Supabase SQL Editor untuk akun pengajar pertama:
     ```sql
     update public.profiles
     set role = 'teacher'
     where email = 'email_pengajar_anda@gmail.com';
     ```
   - Setelah itu, pengajar tersebut dapat menetapkan role pengguna lain melalui tombol **🛡️ Peran Akun** di `teacher.html`.

---

## 💻 Cara Menjalankan Secara Lokal

Karena Google OAuth memerlukan URL `http://` atau `https://`, jalankan server pengembangan lokal menggunakan `server.py`:

```bash
python server.py
```

Lalu buka `http://localhost:3000/login.html` (atau `http://localhost:3000/`) di Google Chrome.
