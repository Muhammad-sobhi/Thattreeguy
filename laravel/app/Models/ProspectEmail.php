<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class ProspectEmail extends Model
{
    protected $fillable = [
        'prospect_campaign_id', 'prospect_id', 'email', 'subject', 'body',
        'status', 'ai_status', 'mailbox', 'error', 'unsubscribe_token', 'sent_at',
    ];

    protected $casts = [
        'sent_at' => 'datetime',
    ];

    protected $hidden = ['unsubscribe_token'];

    protected static function booted(): void
    {
        static::creating(function (ProspectEmail $email) {
            $email->unsubscribe_token ??= Str::random(48);
        });
    }

    public function campaign()
    {
        return $this->belongsTo(ProspectCampaign::class, 'prospect_campaign_id');
    }

    public function prospect()
    {
        return $this->belongsTo(Prospect::class);
    }

    public function unsubscribeUrl(): string
    {
        return url('/api/marketing/unsubscribe/' . $this->unsubscribe_token);
    }
}
