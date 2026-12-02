<?php

namespace Tests\Feature\Api;

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class EnhancedFeaturesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_public_endpoints_return_virtual_tours_articles_and_faqs(): void
    {
        $this->getJson('/api/v1/virtual-tours')
            ->assertOk()
            ->assertJsonCount(4, 'data');

        $this->getJson('/api/v1/articles')
            ->assertOk()
            ->assertJsonCount(4, 'data');

        $this->getJson('/api/v1/faqs')
            ->assertOk()
            ->assertJsonCount(7, 'data');

        $this->getJson('/api/v1/home')
            ->assertOk()
            ->assertJsonStructure([
                'profile',
                'featured_clusters',
                'tour_scenes',
                'articles',
                'faqs',
                'marketing_contacts',
                'map_points',
            ]);
    }

    public function test_admin_can_crud_virtual_tours_articles_and_faqs(): void
    {
        $admin = User::query()->where('role', 'admin')->firstOrFail();
        Sanctum::actingAs($admin);

        $tourRes = $this->postJson('/api/v1/admin/virtual-tours', [
            'room_code' => '05',
            'title' => 'Rooftop Lounge',
            'panorama_image' => '/assets/panoramas/pano-garden.svg',
            'floorplan_x' => 50,
            'floorplan_y' => 50,
        ])->assertCreated();

        $tourId = $tourRes->json('data.id');
        $this->putJson("/api/v1/admin/virtual-tours/{$tourId}", ['title' => 'Rooftop Terrace'])
            ->assertOk()
            ->assertJsonPath('data.title', 'Rooftop Terrace');
        $this->deleteJson("/api/v1/admin/virtual-tours/{$tourId}")->assertOk();

        $artRes = $this->postJson('/api/v1/admin/articles', [
            'title' => 'Artikel Uji Progres',
            'category' => 'Pembaruan Proyek',
            'excerpt' => 'Ringkasan uji.',
            'body' => 'Isi artikel uji.',
        ])->assertCreated();
        $this->deleteJson('/api/v1/admin/articles/'.$artRes->json('data.id'))->assertOk();

        $faqRes = $this->postJson('/api/v1/admin/faqs', [
            'category' => 'Simulasi KPR',
            'question' => 'Pertanyaan uji?',
            'answer' => 'Jawaban uji.',
        ])->assertCreated();
        $this->deleteJson('/api/v1/admin/faqs/'.$faqRes->json('data.id'))->assertOk();

        $agentRes = $this->postJson('/api/v1/admin/marketing-contacts', [
            'name' => 'Agen Uji',
            'phone_display' => '0811-0000-111',
            'whatsapp_number' => '628110000111',
        ])->assertCreated();
        $this->deleteJson('/api/v1/admin/marketing-contacts/'.$agentRes->json('data.id'))->assertOk();

        $ptRes = $this->postJson('/api/v1/admin/map-points', [
            'name' => 'Titik Uji',
            'map_layer' => 'access',
            'category' => 'Transportasi',
            'x_percent' => 45,
            'y_percent' => 55,
        ])->assertCreated();
        $this->deleteJson('/api/v1/admin/map-points/'.$ptRes->json('data.id'))->assertOk();

        // User management + self-delete protection
        $this->deleteJson('/api/v1/admin/users/'.$admin->id)->assertStatus(422);
        $userRes = $this->postJson('/api/v1/admin/users', [
            'name' => 'Staf Pemasaran Uji',
            'email' => 'staf.uji@kemalanawasena.id',
            'password' => 'Password!2026',
            'role' => 'staff',
        ])->assertCreated();
        $this->deleteJson('/api/v1/admin/users/'.$userRes->json('data.id'))->assertOk();

        // Rich Unit Editor (gallery_images, finishing_materials, tour_rooms + hotspots) & availability toggle
        $clusterId = \App\Models\Cluster::query()->value('id');
        $unitCreate = $this->postJson('/api/v1/admin/unit-types', [
            'cluster_id' => $clusterId,
            'name' => 'TYPE KIRANA UJI',
            'type_label' => 'Tipe 80/110',
            'price' => 1150000000,
            'land_area_sqm' => 80,
            'building_area_sqm' => 110,
            'bedrooms' => 3,
            'bathrooms' => 3,
            'carports' => 2,
            'status' => 'limited',
            'is_featured' => true,
            'cover_image' => '/assets/production/type-ghania.jpg',
            'gallery_images' => [
                '/assets/production/type-ghania.jpg',
                '/assets/production/kawasan.jpg',
            ],
            'finishing_materials' => [
                'Smart Door Lock',
                'Balkon lantai 2',
            ],
            'tour_rooms' => [
                [
                    'id' => 'r1',
                    'name' => 'Living Room',
                    'description' => 'Ruang keluarga',
                    'initial_yaw' => 15,
                    'panorama_image' => '/assets/panoramas/pano-living.svg',
                    'hotspots' => [
                        [
                            'id' => 'h1',
                            'label' => 'Ke Dapur',
                            'target_room_id' => 'r2',
                            'yaw' => 45,
                            'pitch' => -4,
                        ],
                    ],
                ],
            ],
        ])->assertCreated();

        $newUnitId = $unitCreate->json('data.id');
        $this->putJson("/api/v1/admin/unit-types/{$newUnitId}", [
            'type_label' => 'Tipe 85/115',
            'gallery_images' => ['/assets/production/type-tanaka.jpg'],
        ])
            ->assertOk()
            ->assertJsonPath('data.type_label', 'Tipe 85/115')
            ->assertJsonCount(1, 'data.gallery_images');
        $this->deleteJson("/api/v1/admin/unit-types/{$newUnitId}")->assertOk();

        $this->putJson('/api/v1/admin/profile', ['show_unit_availability' => false])
            ->assertOk()
            ->assertJsonPath('data.show_unit_availability', false);
    }
}
