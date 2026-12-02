<?php

namespace Database\Seeders;

use App\Models\Article;
use Illuminate\Database\Seeder;

class ArticleSeeder extends Seeder
{
    public function run(): void
    {
        $articles = [
            [
                'title' => 'Peresmian Paviliun Clubhouse & Koridor Hijau Tahap II Kemala Nawasena Residence',
                'slug' => 'peresmian-paviliun-clubhouse-koridor-hijau-tahap-ii',
                'category' => 'Pembaruan Proyek',
                'author_name' => 'Rendra Kusuma, Principal Architect',
                'read_time_minutes' => 5,
                'excerpt' => 'Fasilitas komunal seluas 1.800 m² dengan kolam renang 25 meter, co-working lounge 30 kursi, dan jalur lari teduh resmi beroperasi untuk penghuni.',
                'body' => "PT Kemala Nawasena Propertindo resmi meresmikan Paviliun Clubhouse dan perluasan Koridor Hijau Tahap II di kawasan Sidomukti, Salatiga.\n\nDirancang mengikuti kontur alami lahan dan iklim mikro sejuk kaki Gunung Merbabu, bangunan paviliun memaksimalkan ventilasi silang tanpa ketergantungan pendingin ruangan berlebih. Material lokal seperti batu andesit, travertine hangat, serta kisi kayu jati bersertifikasi dipilih agar bangunan menua dengan indah.\n\nSelain kolam renang 25 meter dan ruang kerja bersama 30 kursi, Tahap II menambahkan sumur resapan komunal dan jalur pejalan kaki teduh yang menghubungkan seluruh klaster secara aman tanpa perpotongan langsung dengan jalur kendaraan utama.",
                'cover_image' => '/assets/production/ruang-publik.jpeg',
                'published_at' => '2026-10-18',
                'is_featured' => true,
                'is_published' => true,
            ],
            [
                'title' => 'Mengapa Langit-Langit 3,6 Meter & Ventilasi Silang Menentukan Kenyamanan Hunian Tropis',
                'slug' => 'langit-langit-3-6-meter-ventilasi-silang-hunian-tropis',
                'category' => 'Edukasi Properti',
                'author_name' => 'Nadia Larasati, Interior & Environmental Lead',
                'read_time_minutes' => 4,
                'excerpt' => 'Pendekatan desain pasif yang menurunkan suhu ruang hingga 3°C secara alami sekaligus menghemat konsumsi listrik harian keluarga.',
                'body' => "Di iklim tropis Indonesia, kualitas hunian tidak semata ditentukan oleh luas bangunan, melainkan oleh bagaimana udara panas dilepaskan dan cahaya matahari disaring.\n\nSetiap unit di Kemala Nawasena Residence menerapkan ketinggian plafon minimal 3,6 meter pada ruang utama serta bukaan dua sisi (cross-ventilation) yang menghadap courtyard privat. Hasilnya, sirkulasi udara tetap segar sepanjang hari bahkan tanpa menyalakan pendingin udara secara terus-menerus.",
                'cover_image' => '/assets/production/type-ghania.jpg',
                'published_at' => '2026-09-29',
                'is_featured' => false,
                'is_published' => true,
            ],
            [
                'title' => 'Panduan Legalitas SHM Terpecah & PBG Siap Akad Sebelum Membeli Hunian Premium',
                'slug' => 'panduan-legalitas-shm-terpecah-pbg-siap-akad',
                'category' => 'Tips KPR & Legalitas',
                'author_name' => 'Divisi Legal & KPR Kemala Nawasena',
                'read_time_minutes' => 6,
                'excerpt' => 'Checklist penting bagi calon pembeli untuk memastikan keamanan investasi properti, transparansi jadwal serah terima, dan kelancaran proses akad bank.',
                'body' => "Kepastian legalitas adalah fondasi ketenangan pemilik rumah. Sebelum melakukan pemesanan unit, calon pembeli disarankan memeriksa tiga dokumen utama: Sertifikat Hak Milik (SHM) yang telah terpecah per kavling, Persetujuan Bangunan Gedung (PBG), serta kesesuaian siteplan yang disahkan pemerintah daerah.\n\nSeluruh kavling siap bangun di Kemala Nawasena Residence telah dilengkapi SHM terpecah dan bekerja sama dengan bank rekanan nasional untuk mempercepat proses persetujuan KPR dengan skema bunga kompetitif.",
                'cover_image' => '/assets/production/hero-entrance.jpeg',
                'published_at' => '2026-09-12',
                'is_featured' => false,
                'is_published' => true,
            ],
            [
                'title' => 'Infrastruktur Utilitas Bawah Tanah: Menjaga Garis Langit Kawasan Tetap Bersih',
                'slug' => 'infrastruktur-utilitas-bawah-tanah-kawasan-bersih',
                'category' => 'Pembaruan Proyek',
                'author_name' => 'Tim Engineering Infrastruktur',
                'read_time_minutes' => 3,
                'excerpt' => 'Jaringan listrik, fiber optik berkecepatan tinggi, dan drainase tertutup ditanam sepenuhnya di bawah tanah untuk estetika serta keamanan jangka panjang.',
                'body' => "Salah satu ciri khas kawasan hunian berkelas adalah bebasnya ruang visual dari kabel udara yang semrawut. Sejak tahap pematangan lahan, seluruh jaringan distribusi listrik, kabel fiber optik, dan sistem drainase di Kemala Nawasena Residence dirancang terintegrasi di bawah tanah.\n\nPendekatan ini tidak hanya menjaga keindahan fasad arsitektur dan kanopi pepohonan, tetapi juga meningkatkan keandalan pasokan listrik saat cuaca ekstrem.",
                'cover_image' => '/assets/production/kawasan.jpg',
                'published_at' => '2026-08-25',
                'is_featured' => false,
                'is_published' => true,
            ],
        ];

        foreach ($articles as $a) {
            Article::updateOrCreate(['slug' => $a['slug']], $a);
        }
    }
}
