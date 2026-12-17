# BKU Komite — SMK Ma'arif 1 Sendang Agung

Aplikasi web **Buku Kas Umum (BKU)** dan **Laporan Pertanggungjawaban (LPJ) Keuangan Komite** untuk **SMK Ma'arif 1 Sendang Agung**, dibangun menggunakan React, TypeScript, Next.js, Tailwind CSS, dan Supabase JS.

---

## 1. Konfigurasi Variabel Lingkungan

Aplikasi membaca dua variabel lingkungan wajib (tanpa menyimpan kunci di dalam kode sumber):

1. Salin berkas `.env.example` menjadi `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Isi nilai variabel berikut pada `.env.local` (atau pada panel Secrets / Environment Variables server):
   ```env
   VITE_SUPABASE_URL="https://nama-proyek-anda.supabase.co"
   VITE_SUPABASE_ANON_KEY="ISI_DENGAN_SUPABASE_ANON_KEY_ANDA"
   ```
3. Apabila salah satu variabel tersebut kosong, aplikasi otomatis menampilkan halaman **"Konfigurasi belum lengkap"**.

---

## 2. Cara Menjalankan Aplikasi

```bash
# 1. Pasang dependensi
npm install

# 2. Jalankan server pengembangan (port 3000)
npm run dev

# 3. Build untuk produksi
npm run build
npm run start
```

---

## 3. Langkah Pembuatan Akun Admin & Viewer di Supabase

Pendaftaran akun ditutup dari antarmuka aplikasi demi keamanan. Untuk membuat akun **Admin** (Bendahara/Pengurus) atau **Viewer** (Pemeriksa):

1. Buka **Supabase Dashboard** → menu **Authentication** → **Users**.
2. Klik **Add user** → **Create new user**, masukkan **Email** dan **Password**, centang **Auto Confirm User**, lalu klik **Create user**.
3. Salin **User UID** (`UUID`) dari akun yang baru dibuat.
4. Buka menu **SQL Editor** (atau **Table Editor** → tabel `user_roles`) di Supabase, lalu jalankan perintah SQL berikut:

```sql
-- Menambahkan peran Admin:
INSERT INTO public.user_roles (user_id, role)
VALUES ('01a4c055-af0d-43b3-b33d-baa3fd6c2bd9', 'admin')
ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role;

-- Atau menambahkan peran Viewer (hanya lihat & cetak):
INSERT INTO public.user_roles (user_id, role)
VALUES ('PASTE-UUID-VIEWER-DI-SINI', 'viewer')
ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role;
```

> Catatan: Pengguna yang sudah memiliki akun Auth tetapi belum terdaftar di `user_roles` akan melihat halaman *"Akun belum memiliki akses. Hubungi Bendahara Komite."*

---

## 4. Bucket Storage `"logo"` (Opsional untuk Logo Sekolah)

Bucket `"bukti"` sudah tersedia untuk foto nota pengeluaran. Jika Anda ingin mengunggah logo sekolah pada menu **Pengaturan** dan bucket `"logo"` belum dibuat di Supabase, jalankan SQL berikut di **Supabase SQL Editor**:

```sql
INSERT INTO storage.buckets (id, name, public)
VALUES ('logo', 'logo', false)
ON CONFLICT (id) DO NOTHING;

-- Baca untuk semua pengguna yang sudah login:
CREATE POLICY "Logo dibaca pengguna login"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'logo');

-- Tulis/ubah/hapus hanya untuk admin:
CREATE POLICY "Logo dikelola admin"
ON storage.objects FOR ALL
TO authenticated
USING (
  bucket_id = 'logo'
  AND EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_roles.user_id = auth.uid() AND user_roles.role = 'admin'
  )
)
WITH CHECK (
  bucket_id = 'logo'
  AND EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_roles.user_id = auth.uid() AND user_roles.role = 'admin'
  )
);
```

---

## 5. Struktur Folder

- `app/` — Root layout Bahasa Indonesia, stylesheet cetak A4 (`globals.css`), dan entry point aplikasi (`page.tsx`).
- `components/` — Seluruh modul antarmuka (`dashboard-view`, `pemasukan-view`, `pengeluaran-view`, `bku-view`, `lpj-view`, `kategori-anggaran-view`, `pengaturan-view`, `log-aktivitas-view`, `login-screen`, `config-missing-screen`, `app-navigation`, `ui-primitives`).
- `lib/` — Skema tipe TypeScript (`types.ts`), klien Supabase (`supabase.ts`), layanan CRUD & backup (`services.ts`), mesin perhitungan kas & BKU (`ledger.ts`), format Rupiah/tanggal/terbilang (`format.ts`), kompresi gambar browser (`image-compress.ts`), ekspor Excel/CSV (`export-lpj.ts`), dan penerjemah pesan error Bahasa Indonesia (`errors.ts`).
