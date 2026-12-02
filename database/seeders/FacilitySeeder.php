<?php

namespace Database\Seeders;

use App\Models\Facility;
use Illuminate\Database\Seeder;

class FacilitySeeder extends Seeder
{
    public function run(): void
    {
        $facilities = [
            [
                'name' => 'Gerbang Utama One-Gate System 24 Jam',
                'slug' => 'one-gate-rfid-24-jam',
                'category' => 'security',
                'summary' => 'Akses gerbang tunggal ikonik Kemala Nawasena Residence dengan penjagaan keamanan 24 jam dan CCTV kawasan.',
                'description' => 'Gerbang masuk utama dirancang megah dengan sistem satu pintu untuk menjamin privasi dan keamanan seluruh keluarga penghuni.',
                'icon_name' => 'ShieldCheck',
                'image_path' => '/assets/production/hero-entrance.jpeg',
                'highlight_metric' => '24/7 One-Gate',
                'is_featured' => true,
                'sort_order' => 1,
                'is_published' => true,
            ],
            [
                'name' => 'Ruang Publik & Taman Komunal Asri',
                'slug' => 'ruang-publik-taman-komunal',
                'category' => 'landscape',
                'summary' => 'Area ruang terbuka publik yang teduh dan tertata rapi untuk interaksi sosial, bersantai sore, dan aktivitas keluarga.',
                'description' => 'Ruang terbuka hijau yang dirancang menyatu dengan kesejukan alami udara Sidomukti, Kota Salatiga.',
                'icon_name' => 'Trees',
                'image_path' => '/assets/production/ruang-publik.jpeg',
                'highlight_metric' => '42% RTH',
                'is_featured' => true,
                'sort_order' => 2,
                'is_published' => true,
            ],
            [
                'name' => 'Jalan Lingkungan Lebar & Utilitas Rapi',
                'slug' => 'jalan-lingkungan-kawasan',
                'category' => 'infrastructure',
                'summary' => 'Koridor kawasan dengan jalan lingkungan lebar, drainase tertutup, dan tata pencahayaan jalan modern.',
                'description' => 'Dirancang untuk kenyamanan mobilitas kendaraan dan pejalan kaki di seluruh area perumahan.',
                'icon_name' => 'Compass',
                'image_path' => '/assets/production/kawasan.jpg',
                'highlight_metric' => 'ROW Lebar',
                'is_featured' => true,
                'sort_order' => 3,
                'is_published' => true,
            ],
            [
                'name' => 'Area Komersial & Ruko Depan Kawasan',
                'slug' => 'area-komersial-ruko',
                'category' => 'clubhouse',
                'summary' => 'Deretan ruko komersial modern di sisi depan kawasan yang memudahkan pemenuhan kebutuhan harian penghuni.',
                'description' => 'Menghadirkan kemudahan akses ritel, kafe, dan layanan bisnis langsung di depan gerbang Kemala Nawasena Residence.',
                'icon_name' => 'Building2',
                'image_path' => '/assets/production/ruko.jpeg',
                'highlight_metric' => 'Komersial',
                'is_featured' => true,
                'sort_order' => 4,
                'is_published' => true,
            ],
            [
                'name' => 'Lingkungan Sejuk Koridor Sidomukti',
                'slug' => 'lingkungan-sejuk-sidomukti',
                'category' => 'landscape',
                'summary' => 'Berada di kawasan strategis Mangunsari, Sidomukti, Kota Salatiga dengan udara sejuk dan akses cepat menuju pusat kota.',
                'description' => 'Dekat dengan pusat pendidikan, fasilitas kesehatan, kuliner, serta Gerbang Tol Salatiga.',
                'icon_name' => 'Trees',
                'image_path' => '/assets/production/ghania-deret.jpg',
                'highlight_metric' => 'Salatiga',
                'is_featured' => false,
                'sort_order' => 5,
                'is_published' => true,
            ],
            [
                'name' => 'Layanan Konsultasi KPR & Legalitas Lengkap',
                'slug' => 'layanan-kpr-legalitas',
                'category' => 'wellness',
                'summary' => 'Pendampingan penuh simulasi KPR, survei lokasi bersama tim marketing resmi, serta legalitas SHM & PBG.',
                'description' => 'Memastikan proses pembelian rumah berlangsung mudah, aman, dan transparan dari booking hingga serah terima kunci.',
                'icon_name' => 'ShieldCheck',
                'image_path' => '/assets/production/rafandra-deret.jpg',
                'highlight_metric' => 'SHM & PBG',
                'is_featured' => false,
                'sort_order' => 6,
                'is_published' => true,
            ],
        ];

        foreach ($facilities as $facility) {
            Facility::updateOrCreate(
                ['slug' => $facility['slug']],
                $facility
            );
        }
    }
}
