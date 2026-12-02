<?php

namespace Database\Seeders;

use App\Models\MapPoint;
use Illuminate\Database\Seeder;

class MapPointSeeder extends Seeder
{
    public function run(): void
    {
        $points = [
            // Access Map (Radius 5 km)
            ['name' => 'Kemala Nawasena Residence', 'map_layer' => 'access', 'category' => 'Klaster', 'distance_label' => '0 menit (Lokasi)', 'description' => 'Jl. Merak 74C, Mangunsari, Sidomukti, Kota Salatiga.', 'x_percent' => 48, 'y_percent' => 52, 'sort_order' => 1],
            ['name' => 'Gerbang Tol Salatiga (Tingkir)', 'map_layer' => 'access', 'category' => 'Transportasi', 'distance_label' => '9 menit · 4,8 km', 'description' => 'Akses langsung Tol Trans-Jawa Semarang–Solo.', 'x_percent' => 78, 'y_percent' => 34, 'sort_order' => 2],
            ['name' => 'Terminal Tingkir & Trans Jateng', 'map_layer' => 'access', 'category' => 'Transportasi', 'distance_label' => '11 menit · 5,2 km', 'description' => 'Konektivitas angkutan antarkota & komuter.', 'x_percent' => 82, 'y_percent' => 58, 'sort_order' => 3],
            ['name' => 'RSUD Kota Salatiga', 'map_layer' => 'access', 'category' => 'Kesehatan', 'distance_label' => '7 menit · 3,1 km', 'description' => 'Layanan medis rujukan 24 jam Kota Salatiga.', 'x_percent' => 34, 'y_percent' => 28, 'sort_order' => 4],
            ['name' => 'Universitas Kristen Satya Wacana', 'map_layer' => 'access', 'category' => 'Pendidikan', 'distance_label' => '8 menit · 3,4 km', 'description' => 'Kawasan pendidikan tinggi & internasional.', 'x_percent' => 26, 'y_percent' => 44, 'sort_order' => 5],
            ['name' => 'Pusat Kuliner & Komersial Diponegoro', 'map_layer' => 'access', 'category' => 'Komersial', 'distance_label' => '6 menit · 2,6 km', 'description' => 'Perbankan, ritel premium, dan kuliner kota.', 'x_percent' => 42, 'y_percent' => 22, 'sort_order' => 6],

            // Masterplan Zones
            ['name' => 'Zona TYPE TANAKA', 'map_layer' => 'masterplan', 'category' => 'Klaster', 'distance_label' => '15 Unit · 95/70', 'description' => 'Hunian 2 lantai minimalis elegan dekat gerbang utama.', 'x_percent' => 28, 'y_percent' => 35, 'sort_order' => 1],
            ['name' => 'Zona TYPE GHANIA', 'map_layer' => 'masterplan', 'category' => 'Klaster', 'distance_label' => '10 Unit · 95/70', 'description' => 'Deret hunian keluarga 2 lantai berorientasi taman.', 'x_percent' => 66, 'y_percent' => 36, 'sort_order' => 2],
            ['name' => 'Zona TYPE RAFANDRA', 'map_layer' => 'masterplan', 'category' => 'Klaster', 'distance_label' => '25 Unit · 105/90', 'description' => 'Hunian luas 2 lantai dengan kavling 90 m².', 'x_percent' => 34, 'y_percent' => 68, 'sort_order' => 3],
            ['name' => 'Ruang Publik & Gerbang One-Gate', 'map_layer' => 'masterplan', 'category' => 'Komersial', 'distance_label' => '42% Area Hijau', 'description' => 'Ruang terbuka publik, taman komunal, dan area ruko depan.', 'x_percent' => 68, 'y_percent' => 68, 'sort_order' => 4],
        ];

        foreach ($points as $pt) {
            MapPoint::updateOrCreate(
                ['name' => $pt['name'], 'map_layer' => $pt['map_layer']],
                array_merge($pt, ['is_published' => true])
            );
        }
    }
}
