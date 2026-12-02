<?php

namespace Tests\Feature\Api;

use App\Models\Cluster;
use App\Models\Facility;
use App\Models\GalleryItem;
use App\Models\UnitType;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PublicApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_health_endpoint_returns_sqlite_status_and_no_store_headers(): void
    {
        $response = $this->get('/api/v1/health');

        $response->assertStatus(200)
            ->assertJsonStructure(['status', 'database', 'timestamp'])
            ->assertJson([
                'status' => 'ok',
                'database' => 'sqlite',
            ]);

        $cacheControl = (string) $response->headers->get('Cache-Control');
        $this->assertStringContainsString('no-store', $cacheControl);
        $this->assertStringContainsString('no-cache', $cacheControl);
        $this->assertStringContainsString('must-revalidate', $cacheControl);
    }

    public function test_home_and_profile_endpoints_return_seeded_editorial_payload(): void
    {
        $home = $this->getJson('/api/v1/home');

        $home->assertStatus(200)
            ->assertJsonStructure([
                'profile' => ['id', 'company_name', 'brand_name', 'active_theme_preset'],
                'featured_clusters',
                'featured_facilities',
                'featured_gallery',
                'milestones',
                'awards',
                'testimonials',
            ]);

        $this->assertCount(3, $home->json('featured_clusters'));
        $this->assertCount(4, $home->json('featured_facilities'));
        $this->assertCount(4, $home->json('featured_gallery'));

        $profile = $this->getJson('/api/v1/profile');
        $profile->assertStatus(200)
            ->assertJsonPath('data.brand_name', 'Kemala Nawasena Residence');
    }

    public function test_clusters_index_supports_filters_and_computes_published_unit_metrics(): void
    {
        $tanaka = Cluster::where('slug', 'type-tanaka')->firstOrFail();

        UnitType::create([
            'cluster_id' => $tanaka->id,
            'name' => 'Tanaka Draft 60',
            'slug' => 'tanaka-draft-60',
            'price' => 500000000,
            'land_area_sqm' => 60,
            'building_area_sqm' => 60,
            'floors' => 1,
            'bedrooms' => 2,
            'bathrooms' => 1,
            'carports' => 1,
            'electricity_va' => 2200,
            'water_source' => 'PDAM',
            'orientation' => 'Utara',
            'specifications_summary' => 'Draft unit',
            'finishing_materials' => ['Keramik'],
            'floorplan_image' => '/assets/production/type-tanaka.jpg',
            'cover_image' => '/assets/production/type-tanaka.jpg',
            'status' => 'available',
            'sort_order' => 99,
            'is_published' => false,
        ]);

        Cluster::create([
            'name' => 'Klaster Aruna',
            'slug' => 'aruna',
            'tagline' => 'Fase Mendatang',
            'description' => 'Klaster persiapan tanpa tipe unit.',
            'architectural_style' => 'Modern Tropis',
            'location_zone' => 'Zona E',
            'starting_price' => 5100000000,
            'total_units' => 10,
            'available_units' => 10,
            'status' => 'coming_soon',
            'cover_image' => '/assets/production/type-tanaka.jpg',
            'siteplan_zone_code' => 'ZONA-E',
            'is_featured' => false,
            'sort_order' => 5,
            'is_published' => true,
        ]);

        Cluster::create([
            'name' => 'Klaster Rahasia',
            'slug' => 'rahasia',
            'tagline' => 'Draft',
            'description' => 'Tidak dipublikasikan',
            'architectural_style' => 'Draft',
            'location_zone' => 'Zona Z',
            'starting_price' => 2000000000,
            'total_units' => 5,
            'available_units' => 5,
            'status' => 'available',
            'cover_image' => '/assets/production/type-tanaka.jpg',
            'siteplan_zone_code' => 'ZONA-Z',
            'is_featured' => true,
            'sort_order' => 99,
            'is_published' => false,
        ]);

        $all = $this->getJson('/api/v1/clusters');
        $all->assertStatus(200);
        $clusters = collect($all->json('data'));

        $this->assertCount(5, $clusters);
        $this->assertNull($clusters->firstWhere('slug', 'rahasia'));

        $tanakaData = $clusters->firstWhere('slug', 'type-tanaka');
        $this->assertSame(1, $tanakaData['unit_types_count']);
        $this->assertSame(1279000000, $tanakaData['min_price']);

        $arunaData = $clusters->firstWhere('slug', 'aruna');
        $this->assertSame(0, $arunaData['unit_types_count']);
        $this->assertSame(5100000000, $arunaData['min_price']);

        $soldOut = $this->getJson('/api/v1/clusters?status=sold_out');
        $soldOut->assertStatus(200)->assertJsonCount(1, 'data');
        $this->assertSame('ruko-kemala', $soldOut->json('data.0.slug'));

        $featured = $this->getJson('/api/v1/clusters?featured=true');
        $featured->assertStatus(200)->assertJsonCount(3, 'data');

        $threeBedrooms = $this->getJson('/api/v1/clusters?bedrooms=3');
        $threeBedrooms->assertStatus(200)->assertJsonCount(3, 'data');

        $underOneBillion = $this->getJson('/api/v1/clusters?max_price=900000000');
        $underOneBillion->assertStatus(200)->assertJsonCount(1, 'data');
        $this->assertSame('type-rafandra', $underOneBillion->json('data.0.slug'));
    }

    public function test_cluster_detail_returns_published_relations_and_404_when_missing_or_unpublished(): void
    {
        $tanaka = Cluster::where('slug', 'type-tanaka')->firstOrFail();

        UnitType::create([
            'cluster_id' => $tanaka->id,
            'name' => 'Draft Unit',
            'slug' => 'draft-unit-hidden',
            'price' => 3000000000,
            'land_area_sqm' => 100,
            'building_area_sqm' => 120,
            'floors' => 2,
            'bedrooms' => 3,
            'bathrooms' => 2,
            'carports' => 1,
            'electricity_va' => 3500,
            'water_source' => 'PDAM',
            'orientation' => 'Utara',
            'specifications_summary' => 'Hidden',
            'finishing_materials' => ['Batu'],
            'floorplan_image' => '/assets/production/type-tanaka.jpg',
            'cover_image' => '/assets/production/type-tanaka.jpg',
            'status' => 'available',
            'sort_order' => 50,
            'is_published' => false,
        ]);

        $response = $this->getJson('/api/v1/clusters/type-tanaka');
        $response->assertStatus(200)
            ->assertJsonPath('data.slug', 'type-tanaka')
            ->assertJsonPath('data.unit_types_count', 1)
            ->assertJsonCount(1, 'data.unit_types');

        Cluster::create([
            'name' => 'Klaster Draft',
            'slug' => 'draft-cluster',
            'tagline' => 'Draft',
            'description' => 'Draft',
            'architectural_style' => 'Modern',
            'location_zone' => 'Zona Z',
            'starting_price' => 4000000000,
            'total_units' => 4,
            'available_units' => 4,
            'status' => 'coming_soon',
            'cover_image' => '/assets/production/type-tanaka.jpg',
            'siteplan_zone_code' => 'ZONA-Z',
            'is_featured' => false,
            'sort_order' => 99,
            'is_published' => false,
        ]);

        $unpublishedResp = $this->getJson('/api/v1/clusters/draft-cluster');
        $unpublishedResp->assertStatus(404);
        $this->assertStringContainsString('no-store', (string) $unpublishedResp->headers->get('Cache-Control'));

        $missingResp = $this->getJson('/api/v1/clusters/does-not-exist');
        $missingResp->assertStatus(404);
        $this->assertStringContainsString('no-store', (string) $missingResp->headers->get('Cache-Control'));
    }

    public function test_facilities_gallery_and_track_record_endpoints_support_filters(): void
    {
        Facility::create([
            'name' => 'Hidden Facility',
            'slug' => 'hidden-facility',
            'category' => 'wellness',
            'summary' => 'Hidden',
            'description' => 'Hidden',
            'icon_name' => 'Waves',
            'image_path' => '/assets/production/ruang-publik.jpeg',
            'highlight_metric' => '10m',
            'is_featured' => false,
            'sort_order' => 99,
            'is_published' => false,
        ]);

        GalleryItem::create([
            'cluster_id' => null,
            'title' => 'Hidden Journal',
            'slug' => 'hidden-journal',
            'category' => 'journal',
            'caption' => 'Hidden',
            'story_body' => 'Hidden',
            'image_path' => '/assets/production/hero-entrance.jpeg',
            'is_featured' => false,
            'sort_order' => 99,
            'is_published' => false,
        ]);

        $this->getJson('/api/v1/facilities')
            ->assertStatus(200)
            ->assertJsonCount(6, 'data');

        $this->getJson('/api/v1/facilities?category=landscape')
            ->assertStatus(200)
            ->assertJsonCount(2, 'data');

        $tanakaId = Cluster::where('slug', 'type-tanaka')->value('id');

        $this->getJson('/api/v1/gallery')
            ->assertStatus(200)
            ->assertJsonCount(7, 'data');

        $this->getJson('/api/v1/gallery?category=journal')
            ->assertStatus(200)
            ->assertJsonCount(2, 'data');

        $this->getJson('/api/v1/gallery?cluster_id='.$tanakaId)
            ->assertStatus(200)
            ->assertJsonCount(3, 'data');

        $this->getJson('/api/v1/track-record')
            ->assertStatus(200)
            ->assertJsonCount(5, 'milestones')
            ->assertJsonCount(3, 'awards')
            ->assertJsonCount(3, 'testimonials');
    }
}
