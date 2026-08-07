<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class Estimate extends Model
{
    protected $fillable = [
        'lead_id',
        'employee_id',
        'visit_date',
        'visit_time',
        'service_type',
        'notes',
        'estimated_price',
        'scope_of_work',
        'status',
    ];

    protected $casts = [
        'visit_date' => 'date',
        'estimated_price' => 'decimal:2',
    ];

    public function lead()
    {
        return $this->belongsTo(Lead::class);
    }

    public function employee()
    {
        return $this->belongsTo(User::class, 'employee_id');
    }
}
