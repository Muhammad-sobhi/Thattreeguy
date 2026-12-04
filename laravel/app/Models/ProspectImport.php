<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ProspectImport extends Model
{
    protected $fillable = [
        'type',
        'file_name',
        'source_url',
        'total_rows',
        'processed_rows',
        'skipped_rows',
        'pages_read',
        'status',
        'plan',
        'error',
    ];

    protected $casts = [
        'plan' => 'array',
    ];

    // The reading plan is internal; the dashboard only needs progress.
    protected $hidden = ['plan'];

    /** One more listing finished; the import completes once every listing is done and no pages are left to read. */
    public static function markProcessed(?int $importId): void
    {
        if (!$importId) {
            return;
        }

        static::whereKey($importId)->increment('processed_rows');
        static::whereKey($importId)
            ->where('status', 'processing')
            ->whereColumn('processed_rows', '>=', 'total_rows')
            ->update(['status' => 'completed']);
    }

    public function prospects()
    {
        return $this->hasMany(Prospect::class);
    }
}
