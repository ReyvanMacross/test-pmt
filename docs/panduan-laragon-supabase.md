# Menyiapkan PostgreSQL dan Supabase

Aplikasi memakai satu PostgreSQL untuk setiap instance Next.js. Laragon, Supabase, dan database VPS adalah target terpisah; perubahan di satu target tidak otomatis tersalin ke target lain.

## Alur data aplikasi

```text
Browser -> Next.js Server Actions / API -> PostgreSQL
                                └-------> Supabase Storage untuk berkas publik
```

PostgreSQL menyimpan akun aplikasi, tenant, konten, metadata berkas, dan aktivitas. Gambar, video, dan dokumen yang baru diunggah disimpan di bucket Supabase Storage `portal-assets`. URL dan metadata berkas dicatat di PostgreSQL. Aplikasi memakai autentikasi bcrypt/JWT miliknya sendiri, bukan Supabase Auth.

`NEXT_PUBLIC_SUPABASE_URL` boleh tampil di browser karena hanya alamat proyek. `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, dan `SESSION_SECRET` hanya boleh disimpan di environment server. Jangan masukkan ke source code, screenshot, atau chat.

## Migrasi skema

Migrasi berurutan ada di [`supabase/migrations`](../supabase/migrations). File `202609300000_initial_schema.sql` adalah skema awal dan membuat tabel dasar, RLS, template, serta menu. File berikutnya menambahkan hero slider, akses website, visibilitas modul, metadata pimpinan, kolom berita, tipe instansi, dan pembatas percobaan login.

### Database kosong

Jalankan file migrasi dari nama paling kecil ke paling besar, satu per satu. Di server Ubuntu, dari root aplikasi:

```bash
for f in supabase/migrations/*.sql; do
  echo "Menjalankan $f"
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$f" || break
done
```

Jika menjalankan dari SQL Editor Supabase, tempel dan jalankan isi setiap file dalam urutan nama file yang sama. Hentikan saat ada error dan periksa pesan error sebelum meneruskan.

### Database yang sudah berisi data

Jangan jalankan `202609300000_initial_schema.sql` di atas database aktif. Cadangkan database terlebih dahulu, bandingkan tabel yang sudah ada dengan file migrasi, lalu jalankan hanya migration yang belum diterapkan. Migrasi yang pernah dijalankan manual tetap perlu dicatat dalam checklist deployment; repo belum memiliki migration ledger otomatis.

Skema lama `data db/supabase_schema.sql` menggunakan `profiles`/Supabase Auth dan tidak sesuai dengan tabel `users` yang dipakai aplikasi. Jangan jalankan file tersebut. Seed admin development juga hanya untuk lokal; jangan gunakan di server publik.

## Environment

Template ada di [`data db`](../data%20db): `.env.laragon.example` dan `.env.supabase.example`. Salin yang sesuai ke `.env.local` di root aplikasi, isi nilainya sendiri, lalu restart Next.js.

Variabel inti:

```dotenv
DATABASE_URL=postgresql://USER:PASSWORD@HOST:PORT/DATABASE
DB_SSL=true
DB_POOL_MAX=2
SESSION_SECRET=GANTI_DENGAN_SECRET_ACAK_MINIMAL_32_KARAKTER
NEXT_PUBLIC_SUPABASE_URL=https://PROJECT_REF.supabase.co
SUPABASE_SERVICE_ROLE_KEY=ISI_DI_ENV_SERVER_SAJA
SUPABASE_STORAGE_BUCKET=portal-assets
```

Untuk Laragon lokal, pakai `DB_SSL=false`. Untuk Supabase/VPS remote, pakai connection string yang disalin dari dashboard dan TLS aktif. Jangan menebak host pooler, port, atau username. Jika password memuat karakter URL khusus, encode bagian password di `DATABASE_URL`.

Buat secret sesi acak di komputer sendiri, jangan kirimkan hasilnya ke chat:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Produksi wajib mengatur `SESSION_SECRET`; aplikasi menolak secret yang hilang, placeholder, secret development lama, atau kurang dari 32 karakter. Login juga membatasi delapan kegagalan untuk akun dalam jendela 15 menit. Mengganti nilai `SESSION_SECRET` akan mengakhiri seluruh sesi login yang masih aktif.

## Pemeriksaan sebelum deploy

```bash
npm run db:check
npm run lint
npm run build
```

`db:check` harus menemukan semua 18 tabel yang dibutuhkan. Jalankan dengan environment yang memang ingin diperiksa; perintah ini hanya membaca metadata database, tidak memigrasikan atau mengubah data.

Pastikan bucket `portal-assets` tersedia dan hanya berisi materi yang boleh dipublikasikan. Batas aplikasi saat ini: PDF dan galeri foto 2 MB; gambar konten/header, berita, inovasi, dan lampiran pengumuman sampai 5 MB; video sampai 100 MB. Supabase Storage juga harus mengizinkan ukuran dan MIME yang sesuai. Video memakai signed upload; service-role key tetap berada di server.

## Backup dan pemindahan data

Sebelum migrasi atau deployment, buat backup PostgreSQL. Backup file Storage secara terpisah atau pastikan objek lama tetap ada di bucket yang sama. Mengganti `DATABASE_URL` hanya mengganti database tujuan, bukan menyalin data atau berkas.

Jangan restore dump Laragon ke database yang telah berisi data tanpa memeriksa benturan ID, sequence, foreign key, dan backup. Uji restore ke database baru terlebih dahulu.
