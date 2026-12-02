<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class UnitType extends Model
{
    protected $fillable = [
        'cluster_id',
        'name',
        'type_label',
        'slug',
        'price',
        'land_area_sqm',
        'building_area_sqm',
        'floors',
        'bedrooms',
        'bathrooms',
        'carports',
        'electricity_va',
        'water_source',
        'orientation',
        'specifications_summary',
        'finishing_materials',
        'floorplan_image',
        'cover_image',
        'gallery_images',
        'tour_rooms',
        'status',
        'is_featured',
        'sort_order',
        'is_published',
    ];

    protected function casts(): array
    {
        return [
            'cluster_id' => 'integer',
            'price' => 'integer',
            'land_area_sqm' => 'integer',
            'building_area_sqm' => 'integer',
            'floors' => 'integer',
            'bedrooms' => 'integer',
            'bathrooms' => 'integer',
            'carports' => 'integer',
            'electricity_va' => 'integer',
            'finishing_materials' => 'array',
            'gallery_images' => 'array',
            'tour_rooms' => 'array',
            'is_featured' => 'boolean',
            'sort_order' => 'integer',
            'is_published' => 'boolean',
        ];
    }

    public function cluster(): BelongsTo
    {
        return $this->belongsTo(Cluster::class);
    }

    public function inquiries(): HasMany
    {
        return $this->hasMany(Inquiry::class);
    }

    public function scopePublished(Builder $query): Builder
    {
        return $query->where('is_published', true);
    }

    public function scopeOrdered(Builder $query): Builder
    {
        return $query->orderBy('sort_order')->orderBy('id');
    }
}
