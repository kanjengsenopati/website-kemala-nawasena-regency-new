<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('unit_types', function (Blueprint $table): void {
            $table->string('type_label', 120)->nullable()->after('name');
            $table->boolean('is_featured')->default(true)->after('status');
            $table->json('gallery_images')->nullable()->after('cover_image');
            $table->json('tour_rooms')->nullable()->after('gallery_images');
        });

        Schema::table('company_profiles', function (Blueprint $table): void {
            $table->boolean('show_unit_availability')->default(true)->after('active_theme_preset');
        });

        $defaultTourRooms = [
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

        $units = DB::table('unit_types')->get();
        foreach ($units as $u) {
            $cover = $u->cover_image ?: '/assets/production/type-tanaka.jpg';
            $floor = $u->floorplan_image ?: '/assets/production/kawasan.jpg';
            $gallery = array_values(array_unique([
                $cover,
                $floor,
                '/assets/production/kawasan.jpg',
                '/assets/production/ruang-publik.jpeg',
            ]));

            DB::table('unit_types')
                ->where('id', $u->id)
                ->update([
                    'type_label' => 'Tipe '.$u->land_area_sqm.'/'.$u->building_area_sqm,
                    'is_featured' => true,
                    'gallery_images' => json_encode($gallery),
                    'tour_rooms' => json_encode($defaultTourRooms),
                ]);
        }
    }

    public function down(): void
    {
        Schema::table('unit_types', function (Blueprint $table): void {
            $table->dropColumn(['type_label', 'is_featured', 'gallery_images', 'tour_rooms']);
        });

        Schema::table('company_profiles', function (Blueprint $table): void {
            $table->dropColumn('show_unit_availability');
        });
    }
};
