<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('company_profiles', function (Blueprint $table): void {
            $table->string('logo_url', 500)->nullable()->after('brand_name');
            $table->string('favicon_url', 500)->nullable()->after('logo_url');
            $table->string('seo_title', 255)->nullable()->after('favicon_url');
            $table->text('seo_description')->nullable()->after('seo_title');
            $table->string('google_maps_lat', 40)->nullable()->after('marketing_hours');
            $table->string('google_maps_lng', 40)->nullable()->after('google_maps_lat');
            $table->unsignedTinyInteger('google_maps_zoom')->default(16)->after('google_maps_lng');
            $table->string('google_maps_url', 500)->nullable()->after('google_maps_zoom');
            $table->json('landing_content')->nullable()->after('kpr_default_tenor');
        });
    }

    public function down(): void
    {
        Schema::table('company_profiles', function (Blueprint $table): void {
            $table->dropColumn([
                'logo_url',
                'favicon_url',
                'seo_title',
                'seo_description',
                'google_maps_lat',
                'google_maps_lng',
                'google_maps_zoom',
                'google_maps_url',
                'landing_content',
            ]);
        });
    }
};
