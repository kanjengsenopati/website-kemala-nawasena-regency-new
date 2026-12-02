<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('company_profiles', function (Blueprint $table) {
            $table->id();
            $table->string('company_name');
            $table->string('brand_name');
            $table->string('tagline');
            $table->string('hero_eyebrow');
            $table->string('hero_title');
            $table->text('hero_subtitle');
            $table->string('hero_cta_label');
            $table->string('hero_secondary_cta_label');
            $table->string('hero_image');
            $table->string('about_title');
            $table->text('about_summary');
            $table->string('philosophy_title');
            $table->text('philosophy_body');
            $table->text('vision');
            $table->text('mission');
            $table->string('principal_architect_name');
            $table->string('principal_architect_role');
            $table->text('principal_architect_quote');
            $table->unsignedSmallInteger('established_year');
            $table->unsignedInteger('total_land_area_sqm');
            $table->unsignedInteger('total_units_count');
            $table->unsignedTinyInteger('green_ratio_percent');
            $table->text('office_address');
            $table->text('marketing_gallery_address');
            $table->string('marketing_hours');
            $table->string('phone');
            $table->string('whatsapp');
            $table->string('email');
            $table->string('nib_number');
            $table->string('legal_entity_name');
            $table->enum('active_theme_preset', ['limestone', 'noir', 'pavilion'])->default('limestone');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('company_profiles');
    }
};
