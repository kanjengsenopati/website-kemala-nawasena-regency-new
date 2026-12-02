<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('clusters', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->string('tagline');
            $table->text('description');
            $table->string('architectural_style');
            $table->string('location_zone');
            $table->unsignedBigInteger('starting_price');
            $table->unsignedInteger('total_units');
            $table->unsignedInteger('available_units');
            $table->enum('status', ['available', 'limited', 'sold_out', 'coming_soon'])->default('available');
            $table->string('cover_image');
            $table->string('siteplan_zone_code');
            $table->boolean('is_featured')->default(false);
            $table->integer('sort_order')->default(0);
            $table->boolean('is_published')->default(true);
            $table->timestamps();

            $table->index(['is_published', 'is_featured', 'sort_order']);
            $table->index('status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('clusters');
    }
};
