<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PotentialLead extends Model
{
    protected $fillable = [
        'email',
        'phone',
        'last_emailed_at',
    ];

    protected $casts = [
        'last_emailed_at' => 'datetime',
    ];
}
