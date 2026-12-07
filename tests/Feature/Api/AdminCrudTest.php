<?php

namespace Tests\Feature\Api;

use App\Models\Cluster;
use App\Models\GalleryItem;
use App\Models\Inquiry;
use App\Models\UnitType;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminCrudTest extends TestCase
{
    use RefreshDatabase;

    private string $token;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);

        $admin = User::where('email', 'admin@kemalanawasena.id')->firstOrFail();
        $this->token = $admin->createToken('phpunit-admin')->plainTextToken;
    }

    public function test_dashboard_and_profile_update_reflect_immediately_on_public_api(): void
    {
        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->getJson('/api/v1/admin/dashboard')
            ->assertStatus(200)
            ->assertJsonPath('stats.clusters', 4)
            ->assertJsonPath('stats.unit_types', 4)
            ->assertJsonPath('stats.active_theme_preset', 'limestone');

        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->putJson('/api/v1/admin/profile', [
                'active_theme_preset' => 'invalid-theme',
            ])->assertStatus(422);

        $this->withHeaders([
            'Authorization' => 'Bearer '.$this->token,
            'Origin' => 'http://127.0.0.1:8000',
        ])->putJson('/api/v1/admin/profile', [
            'active_theme_preset' => 'noir',
            'hero_title' => 'Arsitektur Monolit Tropis Kemala Nawasena',
        ])->assertStatus(200)
            ->assertJsonPath('data.active_theme_preset', 'noir');

        $this->getJson('/api/v1/profile')
            ->assertStatus(200)
            ->assertJsonPath('data.active_theme_preset', 'noir')
            ->assertJsonPath('data.hero_title', 'Arsitektur Monolit Tropis Kemala Nawasena');
    }

    public function test_admin_crud_for_clusters_and_unit_types_with_cascade_and_null_on_delete(): void
    {
        $createCluster = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->postJson('/api/v1/admin/clusters', [
                'name' => 'Klaster Aksara',
                'tagline' => 'Hunian Studio Taman',
                'description' => 'Klaster uji coba CRUD.',
                'architectural_style' => 'Tropical Courtyard',
                'location_zone' => 'Zona F',
                'starting_price' => 4800000000,
                'total_units' => 8,
                'available_units' => 8,
                'status' => 'available',
                'cover_image' => '/assets/arch/cluster-kirana.svg',
                'siteplan_zone_code' => 'ZONA-F',
                'is_featured' => true,
                'sort_order' => 10,
                'is_published' => true,
            ]);

        $createCluster->assertStatus(201)
            ->assertJsonPath('data.slug', 'klaster-aksara');

        $clusterId = $createCluster->json('data.id');

        // Duplicate explicit slug fails 422
        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->postJson('/api/v1/admin/clusters', [
                'name' => 'Klaster Duplikat',
                'slug' => 'klaster-aksara',
                'tagline' => 'Dup',
                'description' => 'Dup',
                'architectural_style' => 'Modern',
                'location_zone' => 'Zona X',
                'starting_price' => 4000000000,
                'total_units' => 4,
                'available_units' => 4,
                'status' => 'available',
                'cover_image' => '/assets/arch/cluster-kirana.svg',
                'siteplan_zone_code' => 'ZONA-X',
            ])->assertStatus(422);

        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->putJson('/api/v1/admin/clusters/'.$clusterId, [
                'name' => 'Klaster Aksara Residence',
                'starting_price' => 5150000000,
            ])->assertStatus(200)
            ->assertJsonPath('data.name', 'Klaster Aksara Residence');

        $createUnit = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->postJson('/api/v1/admin/unit-types', [
                'cluster_id' => $clusterId,
                'name' => 'Aksara Pavilion 190',
                'price' => 5150000000,
                'land_area_sqm' => 160,
                'building_area_sqm' => 190,
                'floors' => 2,
                'bedrooms' => 4,
                'bathrooms' => 3,
                'carports' => 2,
                'electricity_va' => 5500,
                'water_source' => 'PAM Mandiri',
                'orientation' => 'Utara',
                'specifications_summary' => 'Unit uji coba.',
                'finishing_materials' => ['Marmer Travertin', 'Kayu Jati'],
                'floorplan_image' => '/assets/arch/floorplan-lantai-1.svg',
                'cover_image' => '/assets/arch/cluster-kirana.svg',
                'status' => 'available',
            ]);

        $createUnit->assertStatus(201)
            ->assertJsonPath('data.slug', 'aksara-pavilion-190');

        $unitId = $createUnit->json('data.id');

        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->getJson('/api/v1/admin/unit-types?cluster_id='.$clusterId)
            ->assertStatus(200)
            ->assertJsonCount(1, 'data');

        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->putJson('/api/v1/admin/unit-types/'.$unitId, [
                'price' => 5250000000,
            ])->assertStatus(200)
            ->assertJsonPath('data.price', 5250000000);

        $gallery = GalleryItem::create([
            'cluster_id' => $clusterId,
            'title' => 'Galeri Aksara',
            'slug' => 'galeri-aksara',
            'category' => 'exterior',
            'caption' => 'Caption',
            'image_path' => '/assets/arch/gallery-facade.svg',
            'is_featured' => false,
            'sort_order' => 1,
            'is_published' => true,
        ]);

        $inquiry = Inquiry::create([
            'cluster_id' => $clusterId,
            'unit_type_id' => $unitId,
            'full_name' => 'Budi Santoso',
            'email' => 'budi@example.id',
            'phone' => '081234567890',
            'subject' => 'Tanya Aksara',
            'message' => 'Mohon info brosur Aksara.',
            'status' => 'new',
        ]);

        // Deleting cluster cascades unit_types and sets null on gallery_items & inquiries
        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->deleteJson('/api/v1/admin/clusters/'.$clusterId)
            ->assertStatus(200);

        $this->assertNull(Cluster::find($clusterId));
        $this->assertNull(UnitType::find($unitId));
        $this->assertNull($gallery->fresh()->cluster_id);
        $this->assertNull($inquiry->fresh()->cluster_id);
        $this->assertNull($inquiry->fresh()->unit_type_id);
    }

    public function test_updating_unit_type_with_empty_optional_fields_normalizes_not_null_columns(): void
    {
        $cluster = Cluster::firstOrFail();

        $createUnit = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->postJson('/api/v1/admin/unit-types', [
                'cluster_id' => $cluster->id,
                'name' => 'Unit Regresi Empty String',
                'price' => 1250000000,
                'land_area_sqm' => 90,
                'building_area_sqm' => 110,
                'floors' => 2,
                'bedrooms' => 3,
                'bathrooms' => 2,
                'carports' => 1,
                'electricity_va' => 3500,
                'water_source' => 'PDAM Kawasan',
                'orientation' => 'Timur',
                'specifications_summary' => 'Ringkasan awal sebelum dikosongkan.',
                'finishing_materials' => ['Granit', 'Aluminium'],
                'floorplan_image' => '/assets/arch/floorplan-lantai-1.svg',
                'cover_image' => '/assets/production/type-ghania.jpg',
                'status' => 'available',
            ]);

        $createUnit->assertStatus(201);
        $unitId = $createUnit->json('data.id');

        $updateResponse = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->putJson('/api/v1/admin/unit-types/'.$unitId, [
                'specifications_summary' => '',
                'water_source' => '',
                'orientation' => '',
                'floorplan_image' => '',
                'cover_image' => '',
                'finishing_materials' => null,
                'electricity_va' => null,
            ]);

        $updateResponse->assertStatus(200)
            ->assertJsonPath('data.specifications_summary', '')
            ->assertJsonPath('data.water_source', '')
            ->assertJsonPath('data.orientation', '')
            ->assertJsonPath('data.floorplan_image', '')
            ->assertJsonPath('data.cover_image', '')
            ->assertJsonPath('data.finishing_materials', [])
            ->assertJsonPath('data.electricity_va', 3500);

        $updated = UnitType::findOrFail($unitId);
        $this->assertSame('', $updated->specifications_summary);
        $this->assertSame('', $updated->water_source);
        $this->assertSame('', $updated->orientation);
        $this->assertSame('', $updated->floorplan_image);
        $this->assertSame('', $updated->cover_image);
        $this->assertSame([], $updated->finishing_materials);
        $this->assertSame(3500, $updated->electricity_va);
    }

    public function test_admin_can_reorder_unit_types_and_sync_cluster_order(): void
    {
        $units = UnitType::query()->ordered()->get();
        $this->assertGreaterThanOrEqual(3, $units->count());

        $ghania = $units->firstWhere('slug', 'type-ghania-95-70');
        $this->assertNotNull($ghania);

        $reorderedIds = array_values(array_merge(
            [$ghania->id],
            $units->where('id', '!=', $ghania->id)->pluck('id')->all()
        ));

        // Validasi 422 jika ids kosong atau duplikat
        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->putJson('/api/v1/admin/unit-types/reorder', ['ids' => []])
            ->assertStatus(422);

        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->putJson('/api/v1/admin/unit-types/reorder', ['ids' => [$ghania->id, $ghania->id]])
            ->assertStatus(422);

        // Reorder sukses & auto-sync sort_order unit_types + clusters
        $response = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->putJson('/api/v1/admin/unit-types/reorder', ['ids' => $reorderedIds])
            ->assertStatus(200)
            ->assertJsonPath('data.0.id', $ghania->id)
            ->assertJsonPath('data.0.sort_order', 1);

        $this->assertSame($reorderedIds, collect($response->json('data'))->pluck('id')->all());

        // Verifikasi halaman publik Beranda (/api/v1/home) ikut memprioritaskan klaster type-ghania di urutan pertama
        $this->getJson('/api/v1/home')
            ->assertStatus(200)
            ->assertJsonPath('featured_clusters.0.slug', 'type-ghania');
    }

    public function test_admin_crud_for_facilities_gallery_and_track_record(): void
    {
        // Facilities
        $facility = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->postJson('/api/v1/admin/facilities', [
                'name' => 'Paviliun Baca Keluarga',
                'category' => 'clubhouse',
                'summary' => 'Ruang baca tenang.',
                'description' => 'Deskripsi paviliun baca.',
                'icon_name' => 'BookOpen',
                'image_path' => '/assets/arch/facility-clubhouse.svg',
                'highlight_metric' => '180 m²',
            ])->assertStatus(201);

        $facilityId = $facility->json('data.id');

        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->putJson('/api/v1/admin/facilities/'.$facilityId, ['highlight_metric' => '220 m²'])
            ->assertStatus(200)
            ->assertJsonPath('data.highlight_metric', '220 m²');

        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->deleteJson('/api/v1/admin/facilities/'.$facilityId)
            ->assertStatus(200);

        // Gallery
        $gallery = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->postJson('/api/v1/admin/gallery', [
                'title' => 'Jurnal Pencahayaan Alami',
                'category' => 'journal',
                'caption' => 'Ringkasan pencahayaan',
                'story_body' => 'Artikel lengkap studi pencahayaan tropis.',
                'image_path' => '/assets/arch/gallery-living.svg',
            ])->assertStatus(201);

        $galleryId = $gallery->json('data.id');

        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->putJson('/api/v1/admin/gallery/'.$galleryId, ['title' => 'Jurnal Pencahayaan Alami Edisi II'])
            ->assertStatus(200)
            ->assertJsonPath('data.title', 'Jurnal Pencahayaan Alami Edisi II');

        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->deleteJson('/api/v1/admin/gallery/'.$galleryId)
            ->assertStatus(200);

        // Milestones
        $milestone = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->postJson('/api/v1/admin/milestones', [
                'year' => '2027',
                'title' => 'Serah Terima Fase II',
                'description' => 'Target serah terima Klaster Kirana.',
            ])->assertStatus(201);

        $milestoneId = $milestone->json('data.id');
        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->putJson('/api/v1/admin/milestones/'.$milestoneId, ['title' => 'Serah Terima Awal Fase II'])
            ->assertStatus(200);
        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->deleteJson('/api/v1/admin/milestones/'.$milestoneId)
            ->assertStatus(200);

        // Awards
        $award = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->postJson('/api/v1/admin/awards', [
                'title' => 'Best Tropical Enclave',
                'issuer' => 'Property Award ID',
                'year' => '2026',
                'category' => 'Residential',
                'description' => 'Penghargaan kawasan.',
            ])->assertStatus(201);

        $awardId = $award->json('data.id');
        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->putJson('/api/v1/admin/awards/'.$awardId, ['year' => '2027'])
            ->assertStatus(200);
        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->deleteJson('/api/v1/admin/awards/'.$awardId)
            ->assertStatus(200);

        // Testimonials
        $testimonial = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->postJson('/api/v1/admin/testimonials', [
                'author_name' => 'Rina Kartika',
                'author_role' => 'Pemilik Unit Mandala',
                'cluster_name' => 'Klaster Mandala',
                'quote' => 'Sangat nyaman untuk bekerja dari rumah.',
                'rating' => 5,
            ])->assertStatus(201);

        $testimonialId = $testimonial->json('data.id');
        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->putJson('/api/v1/admin/testimonials/'.$testimonialId, ['rating' => 4])
            ->assertStatus(200)
            ->assertJsonPath('data.rating', 4);
        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->deleteJson('/api/v1/admin/testimonials/'.$testimonialId)
            ->assertStatus(200);
    }
}
