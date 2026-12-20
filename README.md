# Portal Multi-Tenant Diskominfo Kota Bandung

Aplikasi berbasis Next.js untuk mengelola portal digital perangkat daerah (OPD) di lingkungan Pemerintah Kota Bandung. Proyek ini dirancang sebagai platform multi-tenant, di mana satu admin panel dapat mengelola banyak website atau portal milik berbagai perangkat daerah, instansi, dan unit kerja dalam satu ekosistem yang terpusat.

Tujuan utama aplikasi ini adalah mempermudah pengelolaan website pemerintahan secara terstruktur: mulai dari pendaftaran website, konfigurasi template, pengelolaan konten publik, pembagian hak akses pengguna, hingga pemantauan aktivitas dan log administratif. Data utama aplikasi disimpan di PostgreSQL melalui paket `pg`.

## Fitur utama

### 1. Manajemen multi-tenant website
- Mengelola banyak website secara terpisah dalam satu sistem.
- Setiap website dapat memiliki identitas, konfigurasi, template, dan konten yang berbeda.
- Mendukung alur pendaftaran, edit konfigurasi, dan pengelolaan website yang sedang aktif maupun yang disimpan sementara ke sampah.

### 2. Portal publik berbasis subdomain
- Setiap website dapat dipetakan ke subdomain atau identitas publik tersendiri.
- Struktur halaman publik dirancang untuk menampilkan informasi instansi secara terorganisir dan rapi.
- Memberikan pengalaman portal yang dapat dibedakan antar perangkat daerah meskipun dikelola dari satu kode dan satu panel admin.

### 3. Pengelolaan konten perangkat daerah
Website yang dikelola dapat mencakup berbagai modul utama, seperti:
- Beranda dan hero banner
- Profil instansi dan visi misi
- Struktur organisasi dan profil pimpinan
- Program, kegiatan, dan layanan publik
- Kontak dan informasi kantor
- PPID dan daftar informasi publik
- Berita, agenda, dokumen resmi, dan galeri
- Informasi publik yang sering dibutuhkan masyarakat

### 4. Template dan tata letak website
- Tersedia mekanisme pengelolaan template untuk mempercepat pembuatan dan konsistensi tampilan antar website.
- Memungkinkan kebutuhan visual yang berbeda antarinstitusi tanpa harus membangun ulang struktur dari nol.

### 5. Pengelolaan pengguna dan otorisasi
- Akses admin dibatasi berdasarkan peran dan hak kelola.
- Mendukung skenario multi-user, termasuk admin umum, pengelola website, dan pengguna dengan batasan akses tertentu.
- Keamanan akses perlu diperiksa secara server-side pada setiap action/SQL yang sensitif.

### 6. Dashboard dan aktivitas
- Dashboard untuk melihat ringkasan website dan aktivitas operasional.
- Log aktivitas untuk memantau perubahan yang dilakukan oleh pengguna atau admin.
- Memudahkan audit dan pelacakan perubahan data sistem.

## Database dan deployment

Skema database yang digunakan aplikasi dikelola melalui file berurutan di [`supabase/migrations`](./supabase/migrations). Panduan koneksi, migrasi, dan penyimpanan media ada di [`docs/panduan-laragon-supabase.md`](./docs/panduan-laragon-supabase.md) dan [`docs/supabase-storage-setup.md`](./docs/supabase-storage-setup.md).

Sebelum deploy, isi environment server secara terpisah, termasuk `DATABASE_URL`, `SESSION_SECRET`, URL Supabase, dan service-role key Storage. Jangan commit `.env` atau seed development. Build lokal bukan bukti bahwa koneksi database produksi dan bucket Storage sudah benar; jalankan `npm run db:check` pada environment target sebelum menerima traffic.

Perintah pemeriksaan source:

```bash
npm run lint
npm run build
```

## Teknologi

- Next.js `16.3.6` dan React `19`
- PostgreSQL melalui `pg`
- Autentikasi aplikasi dengan bcrypt dan JWT cookie
- Tailwind CSS 4

## Prasyarat

- Node.js versi LTS yang kompatibel dengan Next.js 16
- npm
- PostgreSQL aktif, misalnya dari Laragon
- Database dan struktur tabel yang sudah sesuai dengan query aplikasi

## Kegunaan utama

Proyek ini cocok digunakan untuk kebutuhan portal digital pemerintahan, khususnya untuk:
- mengelola banyak website OPD dalam satu sistem;
- mempermudah pengelolaan isi, struktur, dan layanan publik;
- menyediakan satu platform administrasi untuk seluruh portal perangkat daerah Kota Bandung;
- mengurangi duplikasi kerja dalam pengelolaan konten website organisasi pemerintahan.

Dengan pendekatan multi-tenant ini, satu sistem dapat melayani banyak organisasi atau unit kerja sekaligus, sambil menjaga konsistensi tata kelola, akses, dan pengelolaan konten.

