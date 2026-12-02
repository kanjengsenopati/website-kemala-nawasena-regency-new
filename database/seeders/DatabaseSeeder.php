<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            AdminUserSeeder::class,
            CompanyProfileSeeder::class,
            ClusterSeeder::class,
            UnitTypeSeeder::class,
            FacilitySeeder::class,
            GallerySeeder::class,
            TrackRecordSeeder::class,
            VirtualTourSeeder::class,
            ArticleSeeder::class,
            FaqSeeder::class,
            MarketingContactSeeder::class,
            MapPointSeeder::class,
        ]);
    }
}
