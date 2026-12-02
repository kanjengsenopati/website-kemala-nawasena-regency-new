<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class MapPoint extends Model
{
    protected $fillable = [
        'name',
        'map_layer',
        'category',
        'distance_label',
        'description',
        'x_percent',
        'y_percent',
        'sort_order',
        'is_published',
    ];

    protected function casts(): array
    {
        return [
            'x_percent' => 'integer',
            'y_percent' => 'integer',
            'sort_order' => 'integer',
            'is_published' => 'boolean',
        ];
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
