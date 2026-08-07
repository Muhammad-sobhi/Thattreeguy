<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Offer extends Model
{
    protected $fillable = [
        'lead_id',
        'quote_number',
        'subtotal',
        'discount',
        'total',
        'status',
        'internal_notes',
        'message_to_customer',
    ];

    protected static function booted()
    {
        static::creating(function ($offer) {
            $year = date('Y');
            $count = self::whereYear('created_at', $year)->count() + 1;
            $offer->quote_number = $year . '-' . str_pad($count, 5, '0', STR_PAD_LEFT);
        });
    }

    public function lead()
    {
        return $this->belongsTo(Lead::class);
    }

    public function items()
    {
        return $this->hasMany(OfferItem::class);
    }
}