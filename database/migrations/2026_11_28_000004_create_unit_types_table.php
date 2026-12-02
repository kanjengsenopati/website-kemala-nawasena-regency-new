<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('unit_types', function (Blueprint $table) {
            $table->id();
            $table->foreignId('cluster_id')->constrained('clusters')->cascadeOnDelete();
            $table->string('name');
            $table->string('slug')->unique();
            $table->unsignedBigInteger('price');
            $table->unsignedInteger('land_area_sqm');
            $table->unsignedInteger('building_area_sqm');
            $table->unsignedTinyInteger('floors');
            $table->unsignedTinyInteger('bedrooms');
            $table->unsignedTinyInteger('bathrooms');
            $table->unsignedTinyInteger('carports');
            $table->unsignedInteger('electricity_va');
            $table->string('water_source');
            $table->string('orientation');
            $table->text('specifications_summary');
            $table->json('finishing_materials');
            $table->string('floorplan_image');
            $table->string('cover_image');
            $table->enum('status', ['available', 'limited', 'sold_out'])->default('available');
            $table->integer('sort_order')->default(0);
            $table->boolean('is_published')->default(true);
            $table->timestamps();

            $table->index(['cluster_id', 'is_published', 'sort_order']);
            $table->index(['bedrooms', 'price']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('unit_types');
    }
};
