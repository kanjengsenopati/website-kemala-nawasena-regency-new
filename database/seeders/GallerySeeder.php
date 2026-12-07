<?php

namespace Database\Seeders;

use App\Models\Cluster;
use App\Models\GalleryItem;
use Illuminate\Database\Seeder;

class GallerySeeder extends Seeder
{
    public function run(): void
    {
        $clusterIds = Cluster::pluck('id', 'slug');

        $items = [
            [
                'cluster_slug' => 'type-tanaka',
                'title' => 'Gerbang Utama — Kemala Nawasena Residence',
                'slug' => 'entrance-kemala-nawasena',
                'category' => 'exterior',
                'caption' => 'Tampak gerbang utama ikonik Kemala Nawasena Residence di Jl. Merak 74C, Mangunsari, Sidomukti, Salatiga.',
                'story_body' => null,
                'image_path' => '/assets/production/hero-entrance.jpeg',
                'is_featured' => true,
                'sort_order' => 1,
                'is_published' => true,
            ],
            [
                'cluster_slug' => 'type-tanaka',
                'title' => 'TYPE TANAKA — Fasad Minimalis 2 Lantai',
                'slug' => 'fasad-type-tanaka',
                'category' => 'exterior',
                'caption' => 'Tampilan fasad TYPE TANAKA (LT 70 m² / LB 95 m²) dengan desain minimalis elegan untuk keluarga modern.',
                'story_body' => null,
                'image_path' => '/assets/production/type-tanaka.jpg',
                'is_featured' => true,
                'sort_order' => 2,
                'is_published' => true,
            ],
            [
                'cluster_slug' => 'type-ghania',
                'title' => 'TYPE GHANIA — Deret Hunian Modern',
                'slug' => 'ghania-deret-hunian',
                'category' => 'exterior',
                'caption' => 'Deret hunian TYPE GHANIA (LT 70 m² / LB 95 m²) dengan komposisi fasad kontemporer yang harmonis.',
                'story_body' => null,
                'image_path' => '/assets/production/ghania-deret.jpg',
                'is_featured' => true,
                'sort_order' => 3,
                'is_published' => true,
            ],
            [
                'cluster_slug' => 'type-rafandra',
                'title' => 'TYPE RAFANDRA — Hunian Luas LT 90 / LB 105',
                'slug' => 'rafandra-unit-hunian',
                'category' => 'exterior',
                'caption' => 'Tampak eksterior TYPE RAFANDRA dengan proporsi bangunan lega 2 lantai dan lingkungan tertata.',
                'story_body' => null,
                'image_path' => '/assets/production/rafandra-deret.jpg',
                'is_featured' => true,
                'sort_order' => 4,
                'is_published' => true,
            ],
            [
                'cluster_slug' => null,
                'title' => 'Ruang Publik & Taman Komunal Kawasan',
                'slug' => 'ruang-publik-kawasan',
                'category' => 'landscape',
                'caption' => 'Area ruang terbuka publik dan taman hijau di dalam kawasan Kemala Nawasena Residence.',
                'story_body' => null,
                'image_path' => '/assets/production/ruang-publik.jpeg',
                'is_featured' => false,
                'sort_order' => 5,
                'is_published' => true,
            ],
            [
                'cluster_slug' => 'type-tanaka',
                'title' => 'Kawasan & Jalan Lingkungan Kemala Nawasena',
                'slug' => 'kawasan-jalan-lingkungan',
                'category' => 'journal',
                'caption' => 'Suasana lingkungan hunian yang bersih, rapi, dan teduh di jantung Kota Salatiga.',
                'story_body' => 'Tata kawasan dirancang dengan lebar jalan yang nyaman dan orientasi bangunan yang ramah iklim sejuk Salatiga.',
                'image_path' => '/assets/production/kawasan.jpg',
                'is_featured' => false,
                'sort_order' => 6,
                'is_published' => true,
            ],
            [
                'cluster_slug' => null,
                'title' => 'Area Ruko & Komersial Depan Kawasan',
                'slug' => 'area-ruko-komersial',
                'category' => 'journal',
                'caption' => 'Deretan ruko komersial modern yang menunjang kebutuhan harian penghuni dan potensi usaha.',
                'story_body' => 'Berada di sisi depan gerbang utama Jl. Merak 74C Mangunsari, Sidomukti, Salatiga.',
                'image_path' => '/assets/production/ruko.jpeg',
                'is_featured' => false,
                'sort_order' => 7,
                'is_published' => true,
            ],
            [
                'cluster_slug' => 'type-ghania',
                'title' => 'TYPE GHANIA No. 26 — Fasad Asli & Carport Berkanopi',
                'slug' => 'ghania-fasad-asli-no-26',
                'category' => 'exterior',
                'caption' => 'Dokumentasi fasad aktual Unit Ghania No. 26 dengan kanopi carport modern dan aksen kisi kayu lantai 2.',
                'story_body' => null,
                'image_path' => '/assets/production/ghania-tour/ghania-01-fasad.jpg',
                'is_featured' => true,
                'sort_order' => 8,
                'is_published' => true,
            ],
            [
                'cluster_slug' => 'type-ghania',
                'title' => 'TYPE GHANIA — Carport & Beranda Pintu Smart Lock',
                'slug' => 'ghania-carport-beranda',
                'category' => 'exterior',
                'caption' => 'Area carport teduh menuju pintu utama Unit Ghania yang dilengkapi fitur Smart Door Lock.',
                'story_body' => null,
                'image_path' => '/assets/production/ghania-tour/ghania-02-carport.jpg',
                'is_featured' => false,
                'sort_order' => 9,
                'is_published' => true,
            ],
            [
                'cluster_slug' => 'type-ghania',
                'title' => 'TYPE GHANIA — Ruang Tamu & Ruang Makan Open-Plan',
                'slug' => 'ghania-ruang-tamu-makan',
                'category' => 'interior',
                'caption' => 'Interior lantai 1 Unit Ghania berkonsep open-plan yang lega dengan pencahayaan alami maksimal.',
                'story_body' => null,
                'image_path' => '/assets/production/ghania-tour/ghania-04-ruang-tamu.jpg',
                'is_featured' => true,
                'sort_order' => 10,
                'is_published' => true,
            ],
            [
                'cluster_slug' => 'type-ghania',
                'title' => 'TYPE GHANIA — Dapur Bersih & Area Makan Keluarga',
                'slug' => 'ghania-dapur-open-plan',
                'category' => 'interior',
                'caption' => 'Dapur modern Unit Ghania dengan backsplash keramik putih dan akses visual langsung ke ruang tamu.',
                'story_body' => null,
                'image_path' => '/assets/production/ghania-tour/ghania-05-dapur-makan.jpg',
                'is_featured' => false,
                'sort_order' => 11,
                'is_published' => true,
            ],
            [
                'cluster_slug' => 'type-ghania',
                'title' => 'TYPE GHANIA — Kamar Tidur Utama Lantai 2',
                'slug' => 'ghania-kamar-tidur-utama',
                'category' => 'interior',
                'caption' => 'Kamar tidur utama Unit Ghania berlantai parket kayu hangat dengan jendela lebar menghadap area hijau.',
                'story_body' => null,
                'image_path' => '/assets/production/ghania-tour/ghania-11-kamar-utama.jpg',
                'is_featured' => true,
                'sort_order' => 12,
                'is_published' => true,
            ],
            [
                'cluster_slug' => 'type-ghania',
                'title' => 'TYPE GHANIA — Selasar Lantai 2 & Sudut Kerja',
                'slug' => 'ghania-selasar-area-kerja-l2',
                'category' => 'interior',
                'caption' => 'Pemanfaatan selasar lantai 2 Unit Ghania sebagai area kerja / home office berpemandangan asri.',
                'story_body' => null,
                'image_path' => '/assets/production/ghania-tour/ghania-09-selasar-kerja-l2.jpg',
                'is_featured' => false,
                'sort_order' => 13,
                'is_published' => true,
            ],
        ];

        foreach ($items as $item) {
            $clusterSlug = $item['cluster_slug'];
            unset($item['cluster_slug']);

            $clusterId = $clusterSlug ? ($clusterIds[$clusterSlug] ?? null) : null;

            GalleryItem::updateOrCreate(
                ['slug' => $item['slug']],
                array_merge($item, ['cluster_id' => $clusterId])
            );
        }
    }
}
