<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ProspectCampaign extends Model
{
    protected $fillable = [
        'name', 'subject', 'body', 'offer_text', 'cta_text', 'cta_url', 'image_url',
        'ai_personalize', 'status', 'approved_at',
    ];

    protected $casts = [
        'approved_at'    => 'datetime',
        'ai_personalize' => 'boolean',
    ];

    public function emails()
    {
        return $this->hasMany(ProspectEmail::class);
    }
}
