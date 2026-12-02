<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class VirtualTourScene extends Model
{
    protected $fillable = [
        'unit_type_id',
        'room_code',
        'title',
        'description',
        'panorama_image',
        'hotspot_label',
        'hotspot_target_code',
        'hotspot_yaw',
        'hotspot_pitch',
        'floorplan_x',
        'floorplan_y',
        'sort_order',
        'is_published',
    ];

    protected function casts(): array
    {
        return [
            'unit_type_id' => 'integer',
            'hotspot_yaw' => 'float',
            'hotspot_pitch' => 'float',
            'floorplan_x' => 'integer',
            'floorplan_y' => 'integer',
            'sort_order' => 'integer',
            'is_published' => 'boolean',
        ];
    }

    public function unitType(): BelongsTo
    {
        return $this->belongsTo(UnitType::class);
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
