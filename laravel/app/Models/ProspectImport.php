<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ProspectImport extends Model
{
    protected $fillable = [
        'file_name',
        'total_rows',
        'processed_rows',
        'skipped_rows',
        'status',
    ];

    public function prospects()
    {
        return $this->hasMany(Prospect::class);
    }
}
