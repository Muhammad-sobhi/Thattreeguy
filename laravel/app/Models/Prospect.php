<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Prospect extends Model
{
    public const STATUS_PENDING   = 'pending';
    public const STATUS_FOUND     = 'found';
    public const STATUS_NO_EMAIL  = 'no_email';
    public const STATUS_DUPLICATE = 'duplicate';
    public const STATUS_FAILED    = 'failed';
    // The listing asks not to be contacted for marketing.
    public const STATUS_BLOCKED   = 'blocked';

    public const STATUSES = [self::STATUS_PENDING, self::STATUS_FOUND, self::STATUS_NO_EMAIL, self::STATUS_DUPLICATE, self::STATUS_FAILED, self::STATUS_BLOCKED];

    protected $fillable = [
        'prospect_import_id',
        'website',
        'domain',
        'company_name',
        'email',
        'emails',
        'phone',
        'address',
        'city',
        'description',
        'page_excerpt',
        'category',
        'summary',
        'ai_checked_at',
        'source_url',
        'detail_url',
        'listing_status',
        'status',
        'error',
        'scraped_at',
        'last_contacted_at',
    ];

    protected $casts = [
        'emails'     => 'array',
        'scraped_at'        => 'datetime',
        'last_contacted_at' => 'datetime',
        'ai_checked_at'     => 'datetime',
    ];

    // Page text is only for AI prompts; it would bloat every list response.
    protected $hidden = ['page_excerpt'];

    /** Never re-contact someone who unsubscribed, is already a subscriber/client, or is another prospect's email. */
    public static function emailIsKnown(string $email, ?int $exceptProspectId = null): bool
    {
        return MarketingSuppression::where('email', $email)->exists()
            || PotentialLead::where('email', $email)->exists()
            || Lead::where('email', $email)->exists()
            || static::where('email', $email)->when($exceptProspectId, fn ($q) => $q->where('id', '!=', $exceptProspectId))->exists();
    }

    public function import()
    {
        return $this->belongsTo(ProspectImport::class, 'prospect_import_id');
    }
}
