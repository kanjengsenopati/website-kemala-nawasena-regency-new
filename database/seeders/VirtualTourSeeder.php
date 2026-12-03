<?php

namespace Database\Seeders;

use App\Models\UnitType;
use App\Models\VirtualTourScene;
use Illuminate\Database\Seeder;

class VirtualTourSeeder extends Seeder
{
    public function run(): void
    {
        $firstUnitId = UnitType::query()->orderBy('id')->value('id');

        $scenes = [
            [
                'unit_type_id' => $firstUnitId,
                'room_code' => '01',
                'title' => 'Ruang Tamu Tropis',
                'description' => 'Langit-langit 3,6 meter dengan bukaan kaca penuh menuju taman dalam, kisi kayu jati, dan lantai batu travertine hangat.',
                'panorama_image' => '/assets/panoramas/real/pano-real-tamu.jpg',
                'hotspot_label' => 'Menuju Dapur & Ruang Makan',
                'hotspot_target_code' => '02',
                'hotspot_yaw' => 38,
                'hotspot_pitch' => -4,
                'floorplan_x' => 26,
                'floorplan_y' => 36,
                'sort_order' => 1,
                'is_published' => true,
            ],
            [
                'unit_type_id' => $firstUnitId,
                'room_code' => '02',
                'title' => 'Dapur & Ruang Makan',
                'description' => 'Pulau dapur monolitik batu alam dengan ventilasi silang alami dan konektivitas langsung menuju teras belakang.',
                'panorama_image' => '/assets/panoramas/real/pano-real-dapur.jpg',
                'hotspot_label' => 'Menuju Kamar Tidur Utama',
                'hotspot_target_code' => '03',
                'hotspot_yaw' => -42,
                'hotspot_pitch' => -2,
                'floorplan_x' => 68,
                'floorplan_y' => 34,
                'sort_order' => 2,
                'is_published' => true,
            ],
            [
                'unit_type_id' => $firstUnitId,
                'room_code' => '03',
                'title' => 'Kamar Tidur Utama',
                'description' => 'Suite privat menghadap koridor hijau dengan balkon teduh, pencahayaan hangat tidak langsung, dan kamar mandi en-suite.',
                'panorama_image' => '/assets/panoramas/real/pano-real-kamar-utama.jpg',
                'hotspot_label' => 'Menuju Teras Taman & Kolam',
                'hotspot_target_code' => '04',
                'hotspot_yaw' => 28,
                'hotspot_pitch' => -6,
                'floorplan_x' => 68,
                'floorplan_y' => 70,
                'sort_order' => 3,
                'is_published' => true,
            ],
            [
                'unit_type_id' => $firstUnitId,
                'room_code' => '04',
                'title' => 'Teras Taman & Kolam',
                'description' => 'Paviliun santai tepi kolam refleksi yang dikelilingi vegetasi tropis rindang dan pencahayaan lanskap arsitektural.',
                'panorama_image' => '/assets/panoramas/real/pano-real-belakang.jpg',
                'hotspot_label' => 'Kembali ke Ruang Tamu Tropis',
                'hotspot_target_code' => '01',
                'hotspot_yaw' => -30,
                'hotspot_pitch' => -3,
                'floorplan_x' => 28,
                'floorplan_y' => 72,
                'sort_order' => 4,
                'is_published' => true,
            ],
        ];

        foreach ($scenes as $scene) {
            VirtualTourScene::updateOrCreate(
                ['room_code' => $scene['room_code'], 'title' => $scene['title']],
                $scene
            );
        }
    }
}
