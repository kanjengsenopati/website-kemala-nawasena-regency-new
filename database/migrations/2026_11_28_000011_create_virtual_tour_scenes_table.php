<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('virtual_tour_scenes', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('unit_type_id')->nullable()->constrained('unit_types')->nullOnDelete();
            $table->string('room_code', 10)->default('01');
            $table->string('title');
            $table->text('description')->nullable();
            $table->string('panorama_image');
            $table->string('hotspot_label')->nullable();
            $table->string('hotspot_target_code', 10)->nullable();
            $table->float('hotspot_yaw')->default(35);
            $table->float('hotspot_pitch')->default(-5);
            $table->unsignedTinyInteger('floorplan_x')->default(30);
            $table->unsignedTinyInteger('floorplan_y')->default(40);
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_published')->default(true);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('virtual_tour_scenes');
    }
};
