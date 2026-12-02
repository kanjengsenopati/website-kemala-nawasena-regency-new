# Rencana Pengembangan Sistem — Website Profil Perusahaan & CMS Kemala Nawasena Residence

**Dokumen Spesifikasi Arsitektur, Skema Basis Data SQLite, Opsi Visual, & Strategi Verifikasi**
- **Entitas Pengembang:** PT Kemala Nawasena Propertindo (`NIB: 0220108471923`)
- **Proyek Properti:** Kemala Nawasena Residence — *Tropical Modernist Courtyard Living*
- **Stack Utama:** Laravel 13 (`PHP 8.3+`), SQLite (`WAL Mode` + `foreign_keys = ON`), React 19 + TypeScript + Vite 8 + Tailwind CSS v4, Laravel Sanctum 4.x, Playwright Core (Chromium)
- **Status Dokumen:** Final Baseline (M1–M4 Single Source of Truth)

---

## 1. Ringkasan Eksekutif & Posisi Merek

### 1.1 Identitas & Posisi Merek
**PT Kemala Nawasena Propertindo** adalah pengembang hunian tapak arsitektural butik yang berfokus pada keseimbangan iklim mikro tropis, privasi ruang keluarga, dan ketahanan material jangka panjang. Proyek unggulan **Kemala Nawasena Residence** menghadirkan kawasan hunian *low-density enclave* di koridor **Cilandak – Kemang Selatan, Jakarta Selatan**, dengan parameter kawasan utama:

| Parameter Kawasan | Nilai Spesifikasi | Keterangan |
|---|---|---|
| **Luas Total Lahan** | **4,2 Hektar (`42.000 m²`)** | Kawasan tertutup (*one-gate enclave*) dengan utilitas bawah tanah |
| **Kapasitas Hunian** | **78 Unit Eksklusif** | Kepadatan rendah (*~18 unit/hektar*) untuk ketenangan maksimal |
| **Rasio Ruang Terbuka Hijau** | **48% (`~20.160 m²`)** | Koridor pohon Trembesi, taman refleksi, dan sistem resapan biopori |
| **Koleksi Klaster** | **4 Klaster Arsitektural** | Kirana, Swarnabhumi, Mandala (Townhouse), dan Wisesa (Kavling Sudut) |
| **Rentang Nilai Properti** | **`Rp 3.450.000.000` – `Rp 9.500.000.000`** | Format standar `id-ID`, sertipikat SHM pecah per kaveling & PBG/SLF resmi |
| **Prinsipal Arsitek** | **Ir. Aryo Bimantoro, IAI** | Pendekatan *Tropical Modernist Courtyard Living* (ventilasi silang & *brise-soleil* jati) |

### 1.2 Tujuan Sistem & Lingkup Pengembangan
Sistem ini dirancang memenuhi tiga mandat utama secara terpadu:
1. **Pameran Kapabilitas & Purwarupa Presentasi Pemangku Kepentingan (*Stakeholder Showcase*):** Menyajikan dokumen perencanaan terstruktur beserta **3 opsi preview mock visual independen** (`public/previews/*.html`) yang dapat dibuka langsung di browser sebelum maupun bersamaan dengan implementasi akhir.
2. **Estetika Editorial & Arsitektural Autentik:** Menghindari tampilan generik melalui kurasi tipografi editorial, jarak antarhuruf yang rapat proporsional, kontras tinggi, ilustrasi arsitektural SVG lokal beresolusi presisi (`public/assets/arch/*.svg`), dan penyajian metrik properti yang kredibel.
3. **Aplikasi Web Dinamis *Full-Stack* & Admin Panel CMS:** Mengintegrasikan backend Laravel 13, basis data SQLite, dan frontend React SPA di mana seluruh konten profil perusahaan, klaster, tipe unit, fasilitas, galeri/jurnal, rekam jejak, hingga pesan prospek tersimpan di SQLite dan dapat dikelola penuh melalui Admin Panel (`/admin/*`).

---

## 2. Peta Situs Publik (7 Rute) & Modul Admin Panel (9 Rute)

### 2.1 Peta Situs Halaman Publik (`React Router` SPA)
Seluruh halaman publik mengambil data dinamis dari endpoint `/api/v1/*` tanpa *hardcode* konten utama:

| No | Rute Publik | Nama Halaman | Konten & Fitur Interaktif Utama | Sumber Endpoint API |
|---|---|---|---|---|
| 1 | `/` | **Beranda Editorial** | Hero arsitektural (`hero_eyebrow`, `hero_title`, `hero_subtitle`, CTA), pita metrik kawasan (`4,2 Ha`, `78 Unit`, `48% Hijau`, berdiri `2016`), kutipan Principal Architect, Klaster Unggulan (`is_featured`), pratinjau Masterplan 4,2 Ha, Fasilitas Utama, cuplikan Rekam Jejak (Milestone, Penghargaan, Testimoni), Galeri Pilihan, dan CTA Kunjungan Privat. | `GET /api/v1/home` |
| 2 | `/tentang` | **Profil Perusahaan & Rekam Jejak** | Narasi pengembang PT Kemala Nawasena Propertindo, Visi & Misi, Filosofi Desain, Profil Principal Architect, informasi legalitas (`legal_entity_name`, `nib_number`), Linimasa Milestone historis, daftar Penghargaan arsitektur/keberlanjutan, dan Testimoni penghuni. | `GET /api/v1/profile`, `GET /api/v1/track-record` |
| 3 | `/klaster` | **Koleksi Klaster & Masterplan** | Katalog 4 klaster hunian dengan filter interaktif status unit (`available`, `limited`, `sold_out`, `coming_soon`), filter jumlah kamar tidur, batas plafon harga (`id-ID` Rupiah), serta peta zona Masterplan kawasan (`A–D`). | `GET /api/v1/clusters` |
| 4 | `/klaster/:slug` | **Detail Klaster, Tipe Unit & Simulasi KPR** | Narasi arsitektur klaster, daftar Tipe Unit lengkap (LT, LB, lantai, KT, KM, carport, daya listrik VA, orientasi, sumber air), penampil denah interaktif (*Floorplan Viewer* Lantai 1 & Lantai 2), spesifikasi material (*finishing materials*), kalkulator simulasi KPR interaktif berbasis `<CurrencyInput />`, galeri klaster terkait, serta tautan formulir kunjungan terisi otomatis. | `GET /api/v1/clusters/{slug}` |
| 5 | `/fasilitas` | **Fasilitas & Ekosistem Kawasan** | Katalog fasilitas kawasan dikelompokkan berdasarkan kategori (`clubhouse`, `landscape`, `security`, `wellness`, `infrastructure`) dengan filter kategori, metrik unggulan (`highlight_metric`), dan ilustrasi SVG lokal. | `GET /api/v1/facilities` |
| 6 | `/galeri` | **Galeri Arsitektur & Jurnal** | Kurasi foto/ilustrasi proyek dan artikel jurnal pengembangan dengan filter kategori (`exterior`, `interior`, `landscape`, `masterplan`, `journal`), filter klaster, modal *lightbox* inspeksi visual, serta pembaca artikel jurnal (`story_body`). | `GET /api/v1/gallery` |
| 7 | `/kontak` | **Kunjungan Privat & Konsultasi** | Alamat kantor pusat & Marketing Gallery Cilandak, jam operasional, kanal telepon/WhatsApp/email, serta formulir permintaan kunjungan privat atau permintaan e-brosur yang menyimpan prospek ke SQLite (`inquiries`). | `GET /api/v1/profile`, `GET /api/v1/clusters`, `POST /api/v1/inquiries` |

### 2.2 Modul Admin Panel (`/admin/*` — Dilindungi Laravel Sanctum)
Seluruh modul pengelolaan konten dioperasikan melalui antarmuka Admin Panel yang terisolasi pada rute `/admin/*`:

| No | Rute Admin | Modul CMS | Kapabilitas CRUD & Aturan Antarmuka |
|---|---|---|---|
| 1 | `/admin/login` | **Autentikasi Admin** | Formulir masuk email & kata sandi admin ke `POST /api/v1/admin/login`, menyimpan Sanctum Bearer Token, dan mengarahkan ke `/admin` setelah terautentikasi. |
| 2 | `/admin` | **Dasbor Ringkasan** | Kartu KPI real-time (total klaster, tipe unit, fasilitas, galeri, rekam jejak, jumlah pesan berstatus `new`), tabel pesan masuk terbaru, serta indikator preset tema aktif (`limestone` \| `noir` \| `pavilion`). |
| 3 | `/admin/profil` | **Pengaturan Profil & Tema** | Pembaruan singleton `company_profiles`: identitas perusahaan, copy hero, filosofi, visi/misi, Principal Architect, metrik kawasan, alamat/kontak, legalitas NIB, gambar hero (media picker/upload), dan selektor `active_theme_preset`. |
| 4 | `/admin/klaster` | **Manajemen Klaster** | Tambah, ubah, publikasi/arsipkan, dan hapus klaster (`clusters`). Input `starting_price` wajib memakai `<CurrencyInput />` (`id-ID`), pengatur status (`available` \| `limited` \| `sold_out` \| `coming_soon`), kode zona siteplan, dan unggah/pilih cover image. |
| 5 | `/admin/tipe-unit` | **Manajemen Tipe Unit** | CRUD `unit_types` terikat ke `cluster_id`: harga unit via `<CurrencyInput />`, luas tanah/bangunan, jumlah lantai/KT/KM/carport, daya listrik VA, orientasi, daftar material finishing JSON, gambar denah & cover. |
| 6 | `/admin/fasilitas` | **Manajemen Fasilitas** | CRUD `facilities`: kategori (`clubhouse` \| `landscape` \| `security` \| `wellness` \| `infrastructure`), ringkasan, metrik highlight, ikon Lucide, dan gambar fasilitas. |
| 7 | `/admin/galeri` | **Manajemen Galeri & Jurnal** | CRUD `gallery_items`: judul, kategori (termasuk `journal`), tautan opsional ke klaster, caption, isi artikel jurnal (`story_body`), dan unggah/pilih aset visual. |
| 8 | `/admin/rekam-jejak` | **Manajemen Rekam Jejak** | Antarmuka bertab untuk mengelola 3 entitas: **Milestone** (`milestones`), **Penghargaan** (`awards`), dan **Testimoni** (`testimonials`) beserta urutan tampil & status publikasi. |
| 9 | `/admin/pesan` | **Manajemen Pesan & Kunjungan** | Daftar prospek `inquiries` dengan filter status (`new`, `contacted`, `scheduled`, `closed`), pembaruan status tindak lanjut, pencatatan `admin_notes`, dan penghapusan pesan. |

---

## 3. Skema Basis Data SQLite & Diagram Relasi (ERD)

### 3.1 Konfigurasi Mesin SQLite (`WAL Mode` & Integritas Referensial)
Untuk menjamin keandalan konkurensi baca/tulis antara permintaan publik dan mutasi admin pada Windows maupun Linux, koneksi `sqlite` pada `config/database.php` dan `AppServiceProvider::boot()` mengaktifkan pragma berikut:
- `PRAGMA foreign_keys = ON;` (`DB_FOREIGN_KEYS=true`) — menegakkan `ON DELETE CASCADE` dan `ON DELETE SET NULL`.
- `PRAGMA journal_mode = WAL;` (`DB_JOURNAL_MODE=WAL` saat runtime, `MEMORY` saat PHPUnit `:memory:`).
- `PRAGMA busy_timeout = 5000;` (`DB_BUSY_TIMEOUT=5000`) — mencegah *database is locked* saat akses paralel.
- `PRAGMA synchronous = NORMAL;` (`DB_SYNCHRONOUS=NORMAL`) — keseimbangan optimal antara durabilitas WAL dan latensi tulis.

### 3.2 Spesifikasi Tabel Lengkap (9 Tabel Domain + `users` + `personal_access_tokens`)

1. **`users`**
   - `id` (`INTEGER PK AUTOINCREMENT`), `name` (`VARCHAR`), `email` (`VARCHAR UNIQUE`), `email_verified_at` (`TIMESTAMP NULL`), `password` (`VARCHAR` bcrypt), `role` (`VARCHAR DEFAULT 'admin'`), `remember_token` (`VARCHAR NULL`), `created_at`, `updated_at`.
2. **`personal_access_tokens`** *(Laravel Sanctum 4.x)*
   - `id` (`INTEGER PK`), `tokenable_type` (`VARCHAR`), `tokenable_id` (`INTEGER`), `name` (`TEXT`), `token` (`VARCHAR(64) UNIQUE`), `abilities` (`TEXT NULL`), `last_used_at` (`TIMESTAMP NULL`), `expires_at` (`TIMESTAMP NULL`), `created_at`, `updated_at`.
3. **`company_profiles`** *(Singleton Konfigurasi & Konten Utama)*
   - `id` (`INTEGER PK`), `company_name` (`VARCHAR`), `brand_name` (`VARCHAR`), `tagline` (`VARCHAR`), `hero_eyebrow` (`VARCHAR`), `hero_title` (`VARCHAR`), `hero_subtitle` (`TEXT`), `hero_cta_label` (`VARCHAR`), `hero_secondary_cta_label` (`VARCHAR`), `hero_image` (`VARCHAR`), `about_title` (`VARCHAR`), `about_summary` (`TEXT`), `philosophy_title` (`VARCHAR`), `philosophy_body` (`TEXT`), `vision` (`TEXT`), `mission` (`TEXT`), `principal_architect_name` (`VARCHAR`), `principal_architect_role` (`VARCHAR`), `principal_architect_quote` (`TEXT`), `established_year` (`INTEGER`), `total_land_area_sqm` (`INTEGER`), `total_units_count` (`INTEGER`), `green_ratio_percent` (`INTEGER`), `office_address` (`TEXT`), `marketing_gallery_address` (`TEXT`), `marketing_hours` (`VARCHAR`), `phone` (`VARCHAR`), `whatsapp` (`VARCHAR`), `email` (`VARCHAR`), `nib_number` (`VARCHAR`), `legal_entity_name` (`VARCHAR`), `active_theme_preset` (`VARCHAR CHECK IN ('limestone','noir','pavilion') DEFAULT 'limestone'`), `created_at`, `updated_at`.
4. **`clusters`**
   - `id` (`INTEGER PK`), `name` (`VARCHAR`), `slug` (`VARCHAR UNIQUE`), `tagline` (`VARCHAR`), `description` (`TEXT`), `architectural_style` (`VARCHAR`), `location_zone` (`VARCHAR`), `starting_price` (`INTEGER/BIGINT` Rupiah), `total_units` (`INTEGER`), `available_units` (`INTEGER`), `status` (`VARCHAR: 'available'|'limited'|'sold_out'|'coming_soon'`), `cover_image` (`VARCHAR`), `siteplan_zone_code` (`VARCHAR`), `is_featured` (`BOOLEAN DEFAULT 0`), `sort_order` (`INTEGER DEFAULT 0`), `is_published` (`BOOLEAN DEFAULT 1`), `created_at`, `updated_at`.
5. **`unit_types`**
   - `id` (`INTEGER PK`), `cluster_id` (`INTEGER FK -> clusters.id ON DELETE CASCADE`), `name` (`VARCHAR`), `slug` (`VARCHAR UNIQUE`), `price` (`INTEGER/BIGINT` Rupiah), `land_area_sqm` (`INTEGER`), `building_area_sqm` (`INTEGER`), `floors` (`INTEGER`), `bedrooms` (`INTEGER`), `bathrooms` (`INTEGER`), `carports` (`INTEGER`), `electricity_va` (`INTEGER`), `water_source` (`VARCHAR`), `orientation` (`VARCHAR`), `specifications_summary` (`TEXT`), `finishing_materials` (`TEXT` JSON array), `floorplan_image` (`VARCHAR`), `cover_image` (`VARCHAR`), `status` (`VARCHAR: 'available'|'limited'|'sold_out'`), `sort_order` (`INTEGER DEFAULT 0`), `is_published` (`BOOLEAN DEFAULT 1`), `created_at`, `updated_at`.
6. **`facilities`**
   - `id` (`INTEGER PK`), `name` (`VARCHAR`), `slug` (`VARCHAR UNIQUE`), `category` (`VARCHAR: 'clubhouse'|'landscape'|'security'|'wellness'|'infrastructure'`), `summary` (`TEXT`), `description` (`TEXT`), `icon_name` (`VARCHAR`), `image_path` (`VARCHAR`), `highlight_metric` (`VARCHAR`), `is_featured` (`BOOLEAN DEFAULT 0`), `sort_order` (`INTEGER DEFAULT 0`), `is_published` (`BOOLEAN DEFAULT 1`), `created_at`, `updated_at`.
7. **`gallery_items`**
   - `id` (`INTEGER PK`), `cluster_id` (`INTEGER NULL FK -> clusters.id ON DELETE SET NULL`), `title` (`VARCHAR`), `slug` (`VARCHAR UNIQUE`), `category` (`VARCHAR: 'exterior'|'interior'|'landscape'|'masterplan'|'journal'`), `caption` (`TEXT`), `story_body` (`TEXT NULL`), `image_path` (`VARCHAR`), `is_featured` (`BOOLEAN DEFAULT 0`), `sort_order` (`INTEGER DEFAULT 0`), `is_published` (`BOOLEAN DEFAULT 1`), `created_at`, `updated_at`.
8. **`milestones`**
   - `id` (`INTEGER PK`), `year` (`VARCHAR`), `title` (`VARCHAR`), `description` (`TEXT`), `location` (`VARCHAR NULL`), `project_scale` (`VARCHAR NULL`), `sort_order` (`INTEGER DEFAULT 0`), `is_published` (`BOOLEAN DEFAULT 1`), `created_at`, `updated_at`.
9. **`awards`**
   - `id` (`INTEGER PK`), `title` (`VARCHAR`), `issuer` (`VARCHAR`), `year` (`VARCHAR`), `category` (`VARCHAR`), `description` (`TEXT`), `sort_order` (`INTEGER DEFAULT 0`), `is_published` (`BOOLEAN DEFAULT 1`), `created_at`, `updated_at`.
10. **`testimonials`**
    - `id` (`INTEGER PK`), `author_name` (`VARCHAR`), `author_role` (`VARCHAR`), `cluster_name` (`VARCHAR NULL`), `quote` (`TEXT`), `rating` (`INTEGER DEFAULT 5`), `is_featured` (`BOOLEAN DEFAULT 0`), `sort_order` (`INTEGER DEFAULT 0`), `is_published` (`BOOLEAN DEFAULT 1`), `created_at`, `updated_at`.
11. **`inquiries`**
    - `id` (`INTEGER PK`), `cluster_id` (`INTEGER NULL FK -> clusters.id ON DELETE SET NULL`), `unit_type_id` (`INTEGER NULL FK -> unit_types.id ON DELETE SET NULL`), `full_name` (`VARCHAR`), `email` (`VARCHAR`), `phone` (`VARCHAR`), `preferred_visit_date` (`DATE NULL`), `subject` (`VARCHAR`), `message` (`TEXT`), `status` (`VARCHAR: 'new'|'contacted'|'scheduled'|'closed' DEFAULT 'new'`), `admin_notes` (`TEXT NULL`), `created_at`, `updated_at`.

### 3.3 Diagram ERD (`Mermaid erDiagram`)

```mermaid
erDiagram
    users ||--o{ personal_access_tokens : "menerbitkan token"
    company_profiles {
        int id PK
        string company_name
        string brand_name
        string active_theme_preset
        int total_land_area_sqm
        int total_units_count
        int green_ratio_percent
    }
    clusters ||--|{ unit_types : "memiliki (ON DELETE CASCADE)"
    clusters ||--o{ gallery_items : "ditampilkan di (ON DELETE SET NULL)"
    clusters ||--o{ inquiries : "diminati pada (ON DELETE SET NULL)"
    unit_types ||--o{ inquiries : "dirujuk pada (ON DELETE SET NULL)"
    clusters {
        int id PK
        string name
        string slug UK
        int starting_price
        string status
        string siteplan_zone_code
        bool is_featured
        bool is_published
    }
    unit_types {
        int id PK
        int cluster_id FK
        string name
        string slug UK
        int price
        int land_area_sqm
        int building_area_sqm
        string floorplan_image
    }
    gallery_items {
        int id PK
        int cluster_id FK
        string title
        string slug UK
        string category
        text story_body
        string image_path
    }
    facilities {
        int id PK
        string name
        string slug UK
        string category
        string highlight_metric
        string image_path
    }
    milestones {
        int id PK
        string year
        string title
        int sort_order
    }
    awards {
        int id PK
        string title
        string issuer
        string year
    }
    testimonials {
        int id PK
        string author_name
        string quote
        int rating
    }
    inquiries {
        int id PK
        int cluster_id FK
        int unit_type_id FK
        string full_name
        string phone
        string status
        text admin_notes
    }
```

### 3.4 Diagram Relasi ASCII

```text
+--------------------+       1 : *       +--------------------------+
|       users        |------------------>|  personal_access_tokens  |
+--------------------+                   +--------------------------+

+--------------------+   (Singleton konfigurasi tema, profil, kontak & legalitas)
|  company_profiles  |
+--------------------+

+--------------------+   1 : * (CASCADE)  +--------------------+
|      clusters      |------------------->|     unit_types     |
+--------------------+                    +--------------------+
   |              |                                  |
   | 1 : *        | 0..1 : *                         | 0..1 : *
   | (SET NULL)   | (SET NULL)                       | (SET NULL)
   v              v                                  v
+--------------------+                    +--------------------+
|   gallery_items    |                    |     inquiries      |
+--------------------+                    +--------------------+

Tabel Mandiri (Published & Ordered):
+----------------+    +----------------+    +----------------+    +----------------+
|   facilities   |    |   milestones   |    |     awards     |    |  testimonials  |
+----------------+    +----------------+    +----------------+    +----------------+
```

---

## 4. Arsitektur Integrasi Laravel + SQLite + React + Admin Panel

### 4.1 Arsitektur Single-Origin & Catch-All SPA
Aplikasi dijalankan dari satu origin tunggal (`http://127.0.0.1:8000`) sehingga tidak membutuhkan konfigurasi CORS lintas-port di produksi maupun pengujian E2E:
- `routes/web.php` mengarahkan `/previews` ke `/previews/index.html` serta menyajikan pratinjau HTML statis di `/previews/{file}`.
- Rute `GET /media/{path}` menyajikan file unggahan admin dari `Storage::disk('public')` secara streaming.
- Rute *catch-all* `GET /{any?}` dengan regex `^(?!api|media|previews|up|assets|build).*$` mengembalikan `resources/views/app.blade.php` yang memuat bundel React (`resources/js/main.tsx`) dan Tailwind v4 (`resources/css/app.css`).

```text
[Browser: Halaman Publik / Admin Panel]
        │
        ├── GET /previews/* ───────────────> Static HTML Preview Mocks (public/previews/*.html)
        ├── GET /assets/arch/*.svg ────────> Bundled Architectural SVGs (public/assets/arch/*.svg)
        ├── GET /media/{path} ─────────────> Laravel Stream Response (storage/app/public/{path})
        ├── GET /* (Non-API Routes) ───────> app.blade.php -> React 19 Router SPA
        │
        └── Fetch /api/v1/* (Cache-Control: no-store)
                 │
                 ├── Public GET/POST ──────> Public Controllers -> Eloquent -> SQLite (WAL)
                 └── Admin CRUD (+Bearer) ─> auth:sanctum -> FormRequest -> Admin Controllers -> SQLite (WAL)
```

### 4.2 Kontrak REST API (`/api/v1`)
Seluruh respons JSON `/api/v1/*` menerapkan header `Cache-Control: no-store, no-cache, must-revalidate` melalui middleware API sehingga pemuatan ulang halaman publik setelah perubahan di Admin Panel langsung menampilkan state SQLite terkini tanpa *stale cache*.

#### A. Endpoint Publik
- `GET /api/v1/health` -> `200 { status: "ok", database: "sqlite", timestamp }`
- `GET /api/v1/home` -> `200 { profile, featured_clusters, featured_facilities, featured_gallery, milestones, awards, testimonials }`
- `GET /api/v1/profile` -> `200 { data: CompanyProfile }`
- `GET /api/v1/clusters?status=&featured=&bedrooms=&max_price=` -> `200 { data: Cluster[] }` (menyertakan `unit_types_count` & `min_price`)
- `GET /api/v1/clusters/{slug}` -> `200 { data: ClusterWithUnitTypesAndGallery }` (atau `404` bila tidak ditemukan / belum dipublikasikan)
- `GET /api/v1/facilities?category=` -> `200 { data: Facility[] }`
- `GET /api/v1/gallery?category=&cluster_id=` -> `200 { data: GalleryItem[] }`
- `GET /api/v1/track-record` -> `200 { milestones, awards, testimonials }`
- `POST /api/v1/inquiries` -> `201 { message, data: Inquiry }` (atau `422` validasi gagal)

#### B. Endpoint Admin (`Authorization: Bearer <token>`)
- `POST /api/v1/admin/login` -> `200 { token, user }` (memverifikasi `Hash::check` dan menerbitkan personal access token Sanctum) atau `401` / `422`
- `POST /api/v1/admin/logout` (`auth:sanctum`) -> `200 { message }` (mencabut token aktif)
- `GET /api/v1/admin/me` (`auth:sanctum`) -> `200 { user }`
- `GET /api/v1/admin/dashboard` (`auth:sanctum`) -> `200 { stats, recent_inquiries }`
- `GET|PUT /api/v1/admin/profile`
- `GET|POST /api/v1/admin/clusters`, `GET|PUT|DELETE /api/v1/admin/clusters/{cluster}`
- `GET|POST /api/v1/admin/unit-types`, `GET|PUT|DELETE /api/v1/admin/unit-types/{unitType}`
- `GET|POST /api/v1/admin/facilities`, `GET|PUT|DELETE /api/v1/admin/facilities/{facility}`
- `GET|POST /api/v1/admin/gallery`, `GET|PUT|DELETE /api/v1/admin/gallery/{galleryItem}`
- `GET|POST /api/v1/admin/milestones`, `PUT|DELETE /api/v1/admin/milestones/{milestone}`
- `GET|POST /api/v1/admin/awards`, `PUT|DELETE /api/v1/admin/awards/{award}`
- `GET|POST /api/v1/admin/testimonials`, `PUT|DELETE /api/v1/admin/testimonials/{testimonial}`
- `GET /api/v1/admin/inquiries`, `PATCH|DELETE /api/v1/admin/inquiries/{inquiry}`
- `POST /api/v1/admin/media/upload` (multipart `file`: `mimes:jpg,jpeg,png,webp,svg|max:1536`) -> `201 { path, url }` (`/media/uploads/...`)

### 4.3 Alur Autentikasi Sanctum Bearer Token
Menggunakan Bearer token Sanctum (bukan cookie SPA stateful) menyingkirkan kerentanan perbedaan domain `localhost` vs `127.0.0.1` serta kendala *CSRF token mismatch* pada lingkungan Windows maupun headless Playwright:
1. Admin mengirim `{ email, password }` ke `POST /api/v1/admin/login`.
2. Backend memvalidasi via `Hash::check` dan menerbitkan token Sanctum (`createToken('admin-panel')->plainTextToken`).
3. Frontend React menyimpan token di `localStorage` dan menyisipkan header `Authorization: Bearer <token>` pada setiap panggilan `/api/v1/admin/*`.
4. Respons `401 Unauthorized` memicu pembersihan sesi dan pengalihan otomatis ke `/admin/login`.

### 4.4 Strategi Aset & Media Bebas Symlink Windows (`/media/{path}`)
- **Aset Awal Lokal Terkurasi:** Seluruh 16 ilustrasi arsitektural awal dibundel di `public/assets/arch/*.svg` dan dirujuk lewat jalur `/assets/arch/...` (nol *hotlink* eksternal, nol risiko gambar pecah saat luring).
- **Unggahan Admin:** Berkas yang diunggah melalui `POST /api/v1/admin/media/upload` divalidasi (`mimes:jpg,jpeg,png,webp,svg|max:1536`, aman di bawah batas `upload_max_filesize = 2M` PHP Windows) lalu disimpan ke `Storage::disk('public')` (`storage/app/public/uploads/...`).
- **Penyajian Aman Tanpa Symlink:** Endpoint `GET /media/{path}` menormalisasi jalur untuk mencegah *path traversal* (`..`), memeriksa keberadaan berkas di `Storage::disk('public')`, dan mengembalikan `response()->file(...)` lengkap dengan `Content-Type` MIME yang tepat — tanpa membutuhkan hak administrator Windows untuk `php artisan storage:link`.

---

## 5. Analisis Arah Visual (3 Opsi Preview Mock) & Standar Tipografi/Mata Uang

### 5.1 Perbandingan Tiga Opsi Preview Mock Independen
Tersedia hub perbandingan di `public/previews/index.html` beserta 3 purwarupa HTML mandiri yang dapat dirender langsung di browser (`file://` maupun `http://127.0.0.1:8000/previews/`). Ketiganya terhubung langsung ke nilai kolom `company_profiles.active_theme_preset` di SQLite:

| Dimensi Desain | Opsi A: Warm Limestone Editorial (`limestone`) | Opsi B: Noir Monolith & Brushed Brass (`noir`) | Opsi C: Tropical Modernist Pavilion (`pavilion`) |
|---|---|---|---|
| **Berkas Pratinjau** | `public/previews/option-a-limestone.html` | `public/previews/option-b-noir-monolith.html` | `public/previews/option-c-tropical-pavilion.html` |
| **Polaritas Permukaan** | Terang Hangat (*Alabaster & Limestone*) | Gelap Galeri (*Obsidian & Basalt*) | Terang Bersih (*Gallery White & Mist*) |
| **Palet Warna Utama** | Latar `#F7F4EE`, Permukaan `#EFEAE0`, Tinta `#1C1917`, Aksen Sage `#2F4F3E` & Terakota `#9A4D33` | Latar `#111214`, Permukaan `#1B1D21`, Tinta Gading `#F5F3EE` & `#CBD5E1`, Aksen Brass `#C5A059` | Latar `#FAFAFA`, Kartu `#FFFFFF`, Tinta Slate-900 `#0F172A`, Aksen Zamrud `#059669`/`#10B981`, CTA Biru `#2563EB` |
| **Pasangan Tipografi** | `Cormorant Garamond` / `Georgia` + `Plus Jakarta Sans` | `Bodoni Moda` / `Didot` + `DM Sans` | `Fraunces` / `Georgia` + `Plus Jakarta Sans` + `JetBrains Mono` |
| **Geometri & Elevasi** | Garis tipis batu (`1px solid #D6CFC2`), radius arsitektural tajam `2px` | Bingkai kuningan sikat (`rgba(197,160,89,0.28)`), radius `4px`, mat gading untuk CAD | Kartu mutlak `24px` (`rounded-[24px]`), bayangan halus `0 8px 30px rgba(0,0,0,0.04)` tanpa border solid, area aman `px-5` |
| **Karakter & Keunggulan** | Monograf arsitektur tenang yang menonjolkan heritage dan keseimbangan botani | Presentasi galeri malam ultra-eksklusif dengan kontras dramatis | Studio presisi modular dengan keterbacaan katalog tinggi, filter status cepat, dan widget KPR interaktif |

### 5.2 Standar Format Mata Uang Rupiah (`id-ID`)
1. **Tampilan Nominal:** Seluruh harga klaster, harga unit, simulasi angsuran KPR, dan metrik keuangan wajib menggunakan helper `formatRupiah()` berbasis `Intl.NumberFormat('id-ID')` dengan pemisah ribuan titik (`Rp 4.250.000.000`) serta komponen `<Text.Amount>` berfitur `tabular-nums` dan `whitespace-nowrap`.
2. **Input Nominal (`<CurrencyInput />`):** Seluruh bidang input nominal uang pada Admin Panel (`/admin/klaster`, `/admin/tipe-unit`) dan Simulasi KPR (`/klaster/:slug`, pratinjau Opsi C) wajib menggunakan komponen `<CurrencyInput />` yang memformat pemisah ribuan otomatis secara langsung saat pengetikan (contoh: `4.250.000.000`) dan mengirim nilai numerik bersih ke API Laravel. Dilarang menggunakan `<input type="number">` mentah untuk input Rupiah.

### 5.3 Standar Tipografi, Kontras, & Tata Letak Kartu
1. **Wrapper Tipografi Semantik:** Komponen teks menggunakan wrapper standar (`<Text.H1>`, `<Text.H2>`, `<Text.Amount>`, `<Text.Label>`, `<Text.Body>`, `<Text.Caption>`) tanpa *utility class* ukuran font ad-hoc.
2. **Jarak Huruf Rapat Proporsional:** Dilarang menggunakan `tracking-widest` maupun `tracking-wider`. Seluruh teks memakai pelacakan rapat terkalibrasi (`tracking-[-0.015em]` hingga `tracking-[-0.03em]`).
3. **Kontras Aksesibilitas Tinggi:** Pada tema terang (`limestone` dan `pavilion`), dilarang memakai abu-abu pucat (`text-slate-400`); label dan caption minimal menggunakan `Slate-600` (`#475569`) dan body text minimal `Slate-700` (`#334155`). Pada tema gelap (`noir`), teks sekunder minimal memakai `#CBD5E1`.
4. **Judul Kartu Satu Baris (`No-Wrap`):** Seluruh judul dan label kartu menggunakan `whitespace-nowrap truncate` di dalam wadah `min-w-0 flex-1` serta atribut `title` tooltip otomatis agar baris judul kartu tidak pernah turun ke baris kedua.

---

## 6. Strategi Verifikasi & Pengujian (Tiers 1–5 & Audit Visual)

Penjaminan mutu dilakukan secara berlapis dari tingkat unit/integrasi backend hingga verifikasi browser *end-to-end* dan audit visual independen:

| Lapisan | Cakupan Verifikasi | Perangkat & Perintah Uji | Kriteria Lulus |
|---|---|---|---|
| **Layer 1: Backend Laravel & SQLite** | Migrasi bersih, seeder realistis, foreign key cascade/set-null, endpoint publik (`/api/v1/*`), guard `401` tanpa token, validasi `422`, CRUD admin lengkap, unggah & streaming `/media/{path}` | `php artisan migrate:fresh --seed`, `php artisan test` (`PublicApiTest`, `AdminAuthTest`, `AdminCrudTest`, `InquiryTest`, `MediaUploadTest`) | 100% tes PHPUnit/Feature lulus pada SQLite `:memory:` tanpa error/warning |
| **Layer 2: Kompilasi & Build Frontend** | Keamanan tipe TypeScript ketat (`strict: true`, `noUnusedLocals`), bundel Vite 8 + Tailwind CSS v4 | `npx tsc --noEmit`, `npm run build` | Exit code `0`, menghasilkan `public/build/manifest.json` bersih |
| **Layer 3: E2E Playwright (Tiers 1–4)** | **Tier 1 (Smoke):** Semua rute publik & pratinjau HTTP `200`, nol console/page error. **Tier 2 (Publik):** Filter klaster, tab denah, kalkulator KPR, kirim inquiry tersimpan di SQLite. **Tier 3 (Admin -> Publik E2E):** Login Admin -> ubah profil/klaster/unit -> muat ulang halaman publik React -> perubahan tampil langsung. **Tier 4 (Media & Tema):** Ganti `active_theme_preset` dan kelola pesan/rekam jejak. | `playwright-core` + Google Chrome headless (`playwright.config.mjs`) terhadap `http://127.0.0.1:8000` | Seluruh skenario E2E lulus tanpa error konsol atau kegagalan jaringan |
| **Layer 4: Tier 5 Adversarial & Hardening** | Akses admin tanpa token (`401`), payload invalid/kosong (`422`), unggahan file non-gambar/melebihi batas ukuran (`422`), path traversal `/media/../../.env` (`403`/`404`), *hard-reload* deep URL `/klaster/:slug` & `/admin/klaster` | Skrip uji adversarial Playwright + PHPUnit edge-case | Semua skenario negatif ditolak aman tanpa HTTP 500 |
| **Layer 5: Audit Visual Independen** | Pemeriksaan tangkapan layar Desktop (`1440×900`) dan Mobile (`390×844`) pada pratinjau A/B/C maupun aplikasi React penuh | Inspeksi metrik DOM (`scrollWidth <= innerWidth`, `naturalWidth > 0`, kontras & bounding-box overlap check) + peninjau visual | Tata letak editorial/arsitektural bernapas, kontras terbaca jelas, nol gambar pecah, nol tumpang tindih |
