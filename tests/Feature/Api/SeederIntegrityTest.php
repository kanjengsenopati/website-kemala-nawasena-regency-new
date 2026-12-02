<?php

namespace Tests\Feature\Api;

use App\Models\Award;
use App\Models\Cluster;
use App\Models\CompanyProfile;
use App\Models\Facility;
use App\Models\GalleryItem;
use App\Models\Inquiry;
use App\Models\Milestone;
use App\Models\Testimonial;
use App\Models\UnitType;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class SeederIntegrityTest extends TestCase
{
    use RefreshDatabase;

    public function test_database_seeder_populates_authentic_idempotent_data_with_valid_local_svgs(): void
    {
        $this->seed(DatabaseSeeder::class);
        $this->seed(DatabaseSeeder::class); // Idempotency verification

        $this->assertSame(1, CompanyProfile::count());
        $this->assertSame(4, Cluster::count());
        $this->assertSame(56, (int) Cluster::sum('total_units'));
        $this->assertSame(4, UnitType::count());
        $this->assertSame(6, Facility::count());
        $this->assertSame(7, GalleryItem::count());
        $this->assertSame(5, Milestone::count());
        $this->assertSame(3, Award::count());
        $this->assertSame(3, Testimonial::count());
        $this->assertSame(2, Inquiry::count());

        $admin = User::where('email', 'admin@kemalanawasena.id')->first();
        $this->assertNotNull($admin);
        $this->assertSame('admin', $admin->role);
        $this->assertTrue(Hash::check('NawasenaAdmin!2026', $admin->password));
        $this->assertNull(User::where('email', 'test@example.com')->first());

        $profile = CompanyProfile::first();
        $this->assertSame('limestone', $profile->active_theme_preset);
        $this->assertAssetExists($profile->hero_image);

        foreach (Cluster::all() as $cluster) {
            $this->assertAssetExists($cluster->cover_image);
            $lowestUnitPrice = $cluster->unitTypes()->min('price');
            $this->assertSame((int) $cluster->starting_price, (int) $lowestUnitPrice);
        }

        foreach (UnitType::all() as $unitType) {
            $this->assertAssetExists($unitType->floorplan_image);
            $this->assertAssetExists($unitType->cover_image);
            $this->assertIsArray($unitType->finishing_materials);
            $this->assertNotEmpty($unitType->finishing_materials);
        }

        foreach (Facility::all() as $facility) {
            $this->assertAssetExists($facility->image_path);
        }

        foreach (GalleryItem::all() as $galleryItem) {
            $this->assertAssetExists($galleryItem->image_path);
        }
    }

    private function assertAssetExists(string $assetUrl): void
    {
        $this->assertStringStartsWith('/assets/production/', $assetUrl);
        $fullPath = public_path(ltrim($assetUrl, '/'));
        $this->assertFileExists($fullPath);
    }
}
