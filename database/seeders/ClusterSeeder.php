<?php

namespace Database\Seeders;

use App\Models\Cluster;
use Illuminate\Database\Seeder;

class ClusterSeeder extends Seeder
{
    public function run(): void
    {
        $clusters = [
            [
                'name' => 'TYPE TANAKA',
                'slug' => 'type-tanaka',
                'tagline' => 'Hunian 2 Lantai Minimalis Elegan — LT 70 m² / LB 95 m²',
                'description' => 'Hunian Modern & Nyaman di Kemala Nawasena Residence, Desain minimalis elegan, cocok untuk keluarga modern! Dilengkapi 3 kamar tidur, 2+1 kamar mandi, dan 1 carport dengan tata ruang fungsional.',
                'architectural_style' => 'Modern Minimalis 2 Lantai',
                'location_zone' => 'Mangunsari, Sidomukti — Salatiga',
                'starting_price' => 1279000000,
                'total_units' => 15,
                'available_units' => 15,
                'status' => 'available',
                'cover_image' => '/assets/production/type-tanaka.jpg',
                'siteplan_zone_code' => 'ZONA-TANAKA',
                'is_featured' => true,
                'sort_order' => 1,
                'is_published' => true,
            ],
            [
                'name' => 'TYPE GHANIA',
                'slug' => 'type-ghania',
                'tagline' => 'Hunian Keluarga 2 Lantai — LT 70 m² / LB 95 m²',
                'description' => 'Hunian Modern & Nyaman di Kemala Nawasena Residence, Desain minimalis elegan, cocok untuk keluarga modern! Menawarkan proporsi ruang lega dengan 3 kamar tidur, 2+1 kamar mandi, dan 1 carport.',
                'architectural_style' => 'Kontemporer Tropis 2 Lantai',
                'location_zone' => 'Mangunsari, Sidomukti — Salatiga',
                'starting_price' => 1076000000,
                'total_units' => 10,
                'available_units' => 10,
                'status' => 'available',
                'cover_image' => '/assets/production/type-ghania.jpg',
                'siteplan_zone_code' => 'ZONA-GHANIA',
                'is_featured' => true,
                'sort_order' => 2,
                'is_published' => true,
            ],
            [
                'name' => 'TYPE RAFANDRA',
                'slug' => 'type-rafandra',
                'tagline' => 'Hunian Luas 2 Lantai — LT 90 m² / LB 105 m²',
                'description' => 'Hunian Modern & Nyaman di Kemala Nawasena Residence, Desain minimalis elegan, cocok untuk keluarga modern! Dimensi lahan 90 m² dan bangunan 105 m² dengan 3 kamar tidur, 2+1 kamar mandi, serta 1 carport.',
                'architectural_style' => 'Modern Tropis 2 Lantai',
                'location_zone' => 'Mangunsari, Sidomukti — Salatiga',
                'starting_price' => 843000000,
                'total_units' => 25,
                'available_units' => 25,
                'status' => 'available',
                'cover_image' => '/assets/production/type-rafandra.webp',
                'siteplan_zone_code' => 'ZONA-RAFANDRA',
                'is_featured' => true,
                'sort_order' => 3,
                'is_published' => true,
            ],
            [
                'name' => 'Ruko Komersial Kemala',
                'slug' => 'ruko-kemala',
                'tagline' => 'Area Komersial Depan Gerbang Utama Kawasan',
                'description' => 'Unit ruko komersial strategis di koridor depan Kemala Nawasena Residence, Jl. Merak 74C Mangunsari, Sidomukti, Salatiga.',
                'architectural_style' => 'Komersial Modern 2 Lantai',
                'location_zone' => 'Koridor Depan Gerbang Utama',
                'starting_price' => 1650000000,
                'total_units' => 6,
                'available_units' => 0,
                'status' => 'sold_out',
                'cover_image' => '/assets/production/ruko.jpeg',
                'siteplan_zone_code' => 'ZONA-RUKO',
                'is_featured' => false,
                'sort_order' => 4,
                'is_published' => true,
            ],
        ];

        foreach ($clusters as $cluster) {
            Cluster::updateOrCreate(
                ['slug' => $cluster['slug']],
                $cluster
            );
        }
    }
}
