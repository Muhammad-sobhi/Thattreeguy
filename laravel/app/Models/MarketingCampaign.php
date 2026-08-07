<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class MarketingCampaign extends Model
{
    protected $fillable = [
    'subject', 'body', 'offer_text', 'cta_text', 'cta_url',
    'image_url',   // ← add this
    'recipients_count', 'sent_at',
];

    protected $casts = [
        'sent_at' => 'datetime',
    ];
}
