<?php

namespace Database\Seeders;

use App\Models\Cluster;
use App\Models\UnitType;
use Illuminate\Database\Seeder;

class UnitTypeSeeder extends Seeder
{
    public function run(): void
    {
        $clusterIds = Cluster::pluck('id', 'slug');

        $defaultRooms = [
            [
                'id' => 'room-1',
                'name' => 'Living Room',
                'description' => 'Ruang keluarga tropis dengan bukaan cahaya alami',
                'initial_yaw' => 10,
                'panorama_image' => '/assets/panoramas/pano-living.svg',
                'hotspots' => [
                    [
                        'id' => 'hs-1',
                        'label' => 'Menuju Dapur & Ruang Makan',
                        'target_room_id' => 'room-2',
                        'yaw' => 45,
                        'pitch' => -4,
                    ],
                ],
            ],
            [
                'id' => 'room-2',
                'name' => 'Dapur & Ruang Makan',
                'description' => 'Area makan keluarga terhubung ke taman belakang',
                'initial_yaw' => 0,
                'panorama_image' => '/assets/panoramas/pano-dining.svg',
                'hotspots' => [
                    [
                        'id' => 'hs-2',
                        'label' => 'Kembali ke Living Room',
                        'target_room_id' => 'room-1',
                        'yaw' => -115,
                        'pitch' => -3,
                    ],
                    [
                        'id' => 'hs-3',
                        'label' => 'Menuju Kamar Tidur Utama',
                        'target_room_id' => 'room-3',
                        'yaw' => 35,
                        'pitch' => 5,
                    ],
                ],
            ],
            [
                'id' => 'room-3',
                'name' => 'Kamar Tidur Utama',
                'description' => 'Master bedroom lantai 2 dengan akses balkon',
                'initial_yaw' => 20,
                'panorama_image' => '/assets/panoramas/pano-master.svg',
                'hotspots' => [
                    [
                        'id' => 'hs-4',
                        'label' => 'Menuju Teras Taman & Kolam',
                        'target_room_id' => 'room-4',
                        'yaw' => -40,
                        'pitch' => -6,
                    ],
                ],
            ],
            [
                'id' => 'room-4',
                'name' => 'Teras Taman & Kolam',
                'description' => 'Teras santai menghadap taman tropis kawasan',
                'initial_yaw' => 0,
                'panorama_image' => '/assets/panoramas/pano-garden.svg',
                'hotspots' => [
                    [
                        'id' => 'hs-5',
                        'label' => 'Masuk ke Living Room',
                        'target_room_id' => 'room-1',
                        'yaw' => 15,
                        'pitch' => -3,
                    ],
                ],
            ],
        ];

        $unitTypes = [
            [
                'cluster_slug' => 'type-tanaka',
                'name' => 'TYPE TANAKA (95/70)',
                'type_label' => 'Tipe 70/95',
                'slug' => 'type-tanaka-95-70',
                'price' => 1279000000,
                'land_area_sqm' => 70,
                'building_area_sqm' => 95,
                'floors' => 2,
                'bedrooms' => 3,
                'bathrooms' => 3,
                'carports' => 1,
                'electricity_va' => 2200,
                'water_source' => 'PDAM & Sumur Bor Kawasan',
                'orientation' => 'Utara – Selatan',
                'specifications_summary' => 'Hunian Modern & Nyaman di Kemala Nawasena Residence, Desain minimalis elegan, cocok untuk keluarga modern! 2 Lantai, 3 Kamar Tidur, 2+1 Kamar Mandi, 1 Carport (15 unit tersedia).',
                'finishing_materials' => [
                    'Dilengkapi fitur pintu Smart Door Lock modern',
                    'Sistem pendorong air dengan 2 bak Tandon Lt.1 dan Lt.2',
                    'Dilengkapi Balcony luas di Area Lt.2',
                    'Legalitas SHM terpecah & PBG siap akad KPR',
                ],
                'floorplan_image' => '/assets/production/tanaka-shophouse.jpg',
                'cover_image' => '/assets/production/type-tanaka.jpg',
                'gallery_images' => [
                    '/assets/production/type-tanaka.jpg',
                    '/assets/production/tanaka-shophouse.jpg',
                    '/assets/production/kawasan.jpg',
                    '/assets/production/ruang-publik.jpeg',
                ],
                'tour_rooms' => $defaultRooms,
                'status' => 'available',
                'is_featured' => true,
                'sort_order' => 1,
                'is_published' => true,
            ],
            [
                'cluster_slug' => 'type-ghania',
                'name' => 'TYPE GHANIA (95/70)',
                'type_label' => 'Tipe 70/95',
                'slug' => 'type-ghania-95-70',
                'price' => 1076000000,
                'land_area_sqm' => 70,
                'building_area_sqm' => 95,
                'floors' => 2,
                'bedrooms' => 3,
                'bathrooms' => 3,
                'carports' => 1,
                'electricity_va' => 2200,
                'water_source' => 'PDAM & Sumur Bor Kawasan',
                'orientation' => 'Utara – Selatan',
                'specifications_summary' => 'Hunian Modern & Nyaman di Kemala Nawasena Residence, Desain minimalis elegan, cocok untuk keluarga modern! 2 Lantai, 3 Kamar Tidur, 2+1 Kamar Mandi, 1 Carport (10 unit tersedia).',
                'finishing_materials' => [
                    'Dilengkapi dengan fitur pintu Smart Door Lock',
                    'Dilengkapi dengan sistem pendorong air dengan 2 bak Tandon Lt.1 dan Lt.2',
                    'Dilengkapi dengan Balcony di Area Lt.2',
                    'Skema KPR DP ringan mulai 10%',
                ],
                'floorplan_image' => '/assets/production/ghania-unit.jpg',
                'cover_image' => '/assets/production/type-ghania.jpg',
                'gallery_images' => [
                    '/assets/production/type-ghania.jpg',
                    '/assets/production/ghania-unit.jpg',
                    '/assets/production/kawasan.jpg',
                    '/assets/production/ruang-publik.jpeg',
                ],
                'tour_rooms' => $defaultRooms,
                'status' => 'available',
                'is_featured' => true,
                'sort_order' => 1,
                'is_published' => true,
            ],
            [
                'cluster_slug' => 'type-rafandra',
                'name' => 'TYPE RAFANDRA (105/90)',
                'type_label' => 'Tipe 90/105',
                'slug' => 'type-rafandra-105-90',
                'price' => 843000000,
                'land_area_sqm' => 90,
                'building_area_sqm' => 105,
                'floors' => 2,
                'bedrooms' => 3,
                'bathrooms' => 3,
                'carports' => 1,
                'electricity_va' => 2200,
                'water_source' => 'PDAM & Sumur Bor Kawasan',
                'orientation' => 'Utara – Selatan',
                'specifications_summary' => 'Hunian Modern & Nyaman di Kemala Nawasena Residence, Desain minimalis elegan, cocok untuk keluarga modern! 2 Lantai, LT 90 m², LB 105 m², 3 Kamar Tidur, 2+1 Kamar Mandi, 1 Carport (25 unit tersedia).',
                'finishing_materials' => [
                    'Konsultasi gratis dengan tim marketing resmi',
                    'Simulasi KPR dan perhitungan cicilan fleksibel',
                    'Kunjungan lokasi bersama marketing di Jl. Merak 74C Salatiga',
                    'Proses booking dan administrasi legalitas SHM & PBG',
                ],
                'floorplan_image' => '/assets/production/rafandra-unit.jpg',
                'cover_image' => '/assets/production/type-rafandra.webp',
                'gallery_images' => [
                    '/assets/production/type-rafandra.webp',
                    '/assets/production/rafandra-unit.jpg',
                    '/assets/production/kawasan.jpg',
                    '/assets/production/ruang-publik.jpeg',
                ],
                'tour_rooms' => $defaultRooms,
                'status' => 'available',
                'is_featured' => true,
                'sort_order' => 1,
                'is_published' => true,
            ],
            [
                'cluster_slug' => 'ruko-kemala',
                'name' => 'Ruko Kemala 2 Lantai',
                'type_label' => 'Ruko 90/140',
                'slug' => 'ruko-kemala-2-lantai',
                'price' => 1650000000,
                'land_area_sqm' => 90,
                'building_area_sqm' => 140,
                'floors' => 2,
                'bedrooms' => 2,
                'bathrooms' => 2,
                'carports' => 2,
                'electricity_va' => 4400,
                'water_source' => 'PDAM',
                'orientation' => 'Menghadap Jalan Utama',
                'specifications_summary' => 'Unit ruko komersial dua lantai di area gerbang utama Kemala Nawasena Residence Salatiga.',
                'finishing_materials' => ['Fasad komersial modern', 'Parkir bersama luas'],
                'floorplan_image' => '/assets/production/ruko.jpeg',
                'cover_image' => '/assets/production/ruko.jpeg',
                'gallery_images' => [
                    '/assets/production/ruko.jpeg',
                    '/assets/production/hero-entrance.jpeg',
                ],
                'tour_rooms' => array_slice($defaultRooms, 0, 2),
                'status' => 'sold_out',
                'is_featured' => false,
                'sort_order' => 1,
                'is_published' => true,
            ],
        ];

        foreach ($unitTypes as $unit) {
            $clusterSlug = $unit['cluster_slug'];
            unset($unit['cluster_slug']);

            $clusterId = $clusterIds[$clusterSlug] ?? null;
            if (! $clusterId) {
                continue;
            }

            UnitType::updateOrCreate(
                ['slug' => $unit['slug']],
                array_merge($unit, ['cluster_id' => $clusterId])
            );
        }
    }
}
