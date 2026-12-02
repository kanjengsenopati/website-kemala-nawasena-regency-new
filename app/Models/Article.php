<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class Article extends Model
{
    protected $fillable = [
        'title',
        'slug',
        'category',
        'author_name',
        'read_time_minutes',
        'excerpt',
        'body',
        'cover_image',
        'published_at',
        'is_featured',
        'is_published',
    ];

    protected function casts(): array
    {
        return [
            'read_time_minutes' => 'integer',
            'published_at' => 'date:Y-m-d',
            'is_featured' => 'boolean',
            'is_published' => 'boolean',
        ];
    }

    public function scopePublished(Builder $query): Builder
    {
        return $query->where('is_published', true);
    }

    public function scopeOrdered(Builder $query): Builder
    {
        return $query->orderByDesc('is_featured')->orderByDesc('published_at')->orderByDesc('id');
    }
}
