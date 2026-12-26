<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class BlogPost extends Model
{
    public const STATUS_DRAFT = 'draft';
    public const STATUS_PUBLISHED = 'published';

    protected $fillable = [
        'title', 'slug', 'category', 'excerpt', 'cover_image_path', 'cover_image_alt',
        'content', 'meta_title', 'meta_description', 'status', 'published_at',
    ];

    protected $casts = [
        'content'      => 'array',
        'published_at' => 'datetime',
    ];

    /** Posts visitors may see: published, and past their publish date. */
    public function scopePublished(Builder $query): Builder
    {
        return $query->where('status', self::STATUS_PUBLISHED)->where('published_at', '<=', now());
    }
}
