<?php

namespace Database\Seeders;

use App\Models\Award;
use App\Models\Cluster;
use App\Models\Inquiry;
use App\Models\Milestone;
use App\Models\Testimonial;
use App\Models\UnitType;
use Illuminate\Database\Seeder;

class TrackRecordSeeder extends Seeder
{
    public function run(): void
    {
        $milestones = [
            [
                'year' => '2016',
                'title' => 'Pendirian PT Kemala Nawasena Propertindo',
                'description' => 'Didirikan oleh kolektif arsitek dan praktisi teknik sipil dengan visi menghadirkan hunian tapak berstandar museum-grade di Jakarta Selatan.',
                'location' => 'Jakarta Selatan',
                'project_scale' => 'Studio Arsitektur & Pengembangan',
                'sort_order' => 1,
                'is_published' => true,
            ],
            [
                'year' => '2018',
                'title' => 'Akuisisi & Penyusunan Masterplan 4,2 Hektar',
                'description' => 'Pembebasan lahan terkonsolidasi dan penetapan tata guna lahan dengan komitmen 48% ruang terbuka hijau serta pelestarian koridor trembesi.',
                'location' => 'Cilandak – Kemang Selatan',
                'project_scale' => '42.000 m² Masterplan',
                'sort_order' => 2,
                'is_published' => true,
            ],
            [
                'year' => '2021',
                'title' => 'Serah Terima & Sold Out Fase I Klaster Wisesa',
                'description' => 'Seluruh 12 unit Manor Fase I Klaster Wisesa diserahterimakan tepat waktu lengkap dengan pemecahan SHM individual dan SLF bangunan.',
                'location' => 'Zona D — Kemala Nawasena Residence',
                'project_scale' => '12 Unit Manor (100% Terserap)',
                'sort_order' => 3,
                'is_published' => true,
            ],
            [
                'year' => '2024',
                'title' => 'Peresmian Nawasena Private Clubhouse & Taman Botani',
                'description' => 'Pembukaan fasilitas komunal seluas 1.200 m², kolam lap 25 m, serta penyelesaian jaringan utilitas bawah tanah seluruh kawasan.',
                'location' => 'Pusat Kawasan Kemala Nawasena',
                'project_scale' => '1.200 m² Clubhouse & 48% RTH',
                'sort_order' => 4,
                'is_published' => true,
            ],
            [
                'year' => '2026',
                'title' => 'Peluncuran Fase II Klaster Kirana, Swarnabhumi & Mandala',
                'description' => 'Pemasaran aktif unit courtyard modern, paviliun batu alam, dan townhouse eksekutif dengan Show Pavilion siap dikunjungi setiap hari.',
                'location' => 'Zona A, B, C — Jakarta Selatan',
                'project_scale' => '66 Unit Fase II',
                'sort_order' => 5,
                'is_published' => true,
            ],
        ];

        foreach ($milestones as $milestone) {
            Milestone::updateOrCreate(
                ['year' => $milestone['year'], 'title' => $milestone['title']],
                $milestone
            );
        }

        $awards = [
            [
                'title' => 'IAI Sustainable Tropical Living Award',
                'issuer' => 'Ikatan Arsitek Indonesia (IAI) Jakarta',
                'year' => '2025',
                'category' => 'Arsitektur Hunian Tropis',
                'description' => 'Penghargaan atas keberhasilan penerapan ventilasi silang pasif, courtyard microclimate, dan rasio ruang hijau kawasan di atas 45%.',
                'sort_order' => 1,
                'is_published' => true,
            ],
            [
                'title' => 'Indonesia Boutique Residential Architecture Citation',
                'issuer' => 'Majalah Archinesia & Forum Pengembang Butik',
                'year' => '2024',
                'category' => 'Desain Kawasan Butik',
                'description' => 'Apresiasi bagi kawasan berkepadatan rendah dengan kejujuran material travertin, kayu jati bersertifikat, dan lanskap bebas kabel udara.',
                'sort_order' => 2,
                'is_published' => true,
            ],
            [
                'title' => 'Greenship Neighborhood — Silver Certification',
                'issuer' => 'Green Building Council Indonesia (GBCI)',
                'year' => '2023',
                'category' => 'Keberlanjutan & Ekologi Kawasan',
                'description' => 'Pengakuan atas sistem manajemen resapan air hujan terpadu, pencahayaan solar hub kawasan, dan jalur pedestrian ramah lansia serta anak.',
                'sort_order' => 3,
                'is_published' => true,
            ],
        ];

        foreach ($awards as $award) {
            Award::updateOrCreate(
                ['title' => $award['title'], 'year' => $award['year']],
                $award
            );
        }

        $testimonials = [
            [
                'author_name' => 'dr. Pradipta Kusuma, Sp.JP',
                'author_role' => 'Penghuni sejak 2022',
                'cluster_name' => 'Klaster Wisesa',
                'quote' => 'Begitu melangkah melewati gerbang utama, suara bising kota langsung hilang berganti rimbunnya trembesi. Kualitas finishing batu alam dan ketenangan antar-tetangga melampaui ekspektasi keluarga kami.',
                'rating' => 5,
                'is_featured' => true,
                'sort_order' => 1,
                'is_published' => true,
            ],
            [
                'author_name' => 'Nadia Larasati & Hendra Wijaya',
                'author_role' => 'Pemilik Unit Tipe Courtyard 210',
                'cluster_name' => 'Klaster Kirana',
                'quote' => 'Taman dalam di lantai dasar membuat ruang keluarga terasa sangat hidup dan terang tanpa perlu menyalakan lampu atau AC sepanjang pagi. Proses serah terima legalitas SHM pun sangat transparan.',
                'rating' => 5,
                'is_featured' => true,
                'sort_order' => 2,
                'is_published' => true,
            ],
            [
                'author_name' => 'Bambang Setyo Nugroho',
                'author_role' => 'Direktur Investasi & Pemilik Unit',
                'cluster_name' => 'Klaster Swarnabhumi',
                'quote' => 'Sebagai pembeli yang cermat pada detail konstruksi, saya mengapresiasi utilitas bawah tanah, ketinggian plafon, serta manajemen estate yang menjaga lingkungan tetap bersih seperti hari pertama.',
                'rating' => 5,
                'is_featured' => true,
                'sort_order' => 3,
                'is_published' => true,
            ],
        ];

        foreach ($testimonials as $testimonial) {
            Testimonial::updateOrCreate(
                ['author_name' => $testimonial['author_name'], 'cluster_name' => $testimonial['cluster_name']],
                $testimonial
            );
        }

        $kiranaId = Cluster::where('slug', 'kirana')->value('id');
        $kiranaUnitId = UnitType::where('slug', 'kirana-courtyard-210')->value('id');
        $swarnabhumiId = Cluster::where('slug', 'swarnabhumi')->value('id');

        Inquiry::firstOrCreate(
            ['email' => 'ratna.dewi@example.id', 'subject' => 'Permohonan Kunjungan Privat Klaster Kirana'],
            [
                'cluster_id' => $kiranaId,
                'unit_type_id' => $kiranaUnitId,
                'full_name' => 'Ratna Dewi Puspitasari',
                'phone' => '081288445510',
                'preferred_visit_date' => '2026-12-05',
                'message' => 'Selamat siang tim Nawasena, kami berencana mengunjungi show unit Kirana Courtyard 210 pada hari Sabtu pukul 10.00 WIB bersama arsitek keluarga.',
                'status' => 'new',
                'admin_notes' => null,
            ]
        );

        Inquiry::firstOrCreate(
            ['email' => 'arif.hidayat@example.id', 'subject' => 'Konsultasi Skema Pembayaran Klaster Swarnabhumi'],
            [
                'cluster_id' => $swarnabhumiId,
                'unit_type_id' => null,
                'full_name' => 'Arif Hidayat Pratama',
                'phone' => '081192003344',
                'preferred_visit_date' => '2026-12-07',
                'message' => 'Mohon dikirimkan e-brosur spesifikasi material Swarnabhumi serta simulasi KPR tenor 15 tahun.',
                'status' => 'scheduled',
                'admin_notes' => 'Jadwal presentasi dengan Senior Relationship Manager pukul 14.00 WIB.',
            ]
        );
    }
}
