<?php
namespace App\Http\Controllers\Api;
use App\Http\Controllers\Controller;
use App\Models\Estimate;
use Illuminate\Http\Request;

class EstimateController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        if ($user->role === 'super_admin') {
            return Estimate::with(['lead', 'employee'])->latest()->get();
        }
        return Estimate::with(['lead', 'employee'])
            ->where('employee_id', $user->id)
            ->latest()->get();
    }

    public function show(Estimate $estimate)
    {
        return response()->json($estimate->load(['lead', 'employee']));
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'lead_id'      => 'required|exists:leads,id',
            'employee_id'  => 'nullable|exists:users,id',
            'visit_date'   => 'required|date',
            'visit_time'   => 'nullable|string',
            'service_type' => 'required|string',
            'notes'        => 'nullable|string',
        ]);
        $estimate = Estimate::create($data);
        return response()->json($estimate->load(['lead', 'employee']), 201);
    }

    public function update(Request $request, Estimate $estimate)
    {
        $data = $request->validate([
            'estimated_price' => 'nullable|numeric',
            'scope_of_work'   => 'nullable|string',
            'status'          => 'nullable|string',
            'visit_date'      => 'nullable|date',
            'visit_time'      => 'nullable|string',
            'notes'           => 'nullable|string',
            'employee_id'     => 'nullable|exists:users,id',
            'service_type'    => 'nullable|string',
        ]);
        $estimate->update($data);
        return response()->json($estimate->load(['lead', 'employee']));
    }

    public function destroy(Estimate $estimate)
    {
        $estimate->delete();
        return response()->json(['message' => 'Deleted']);
    }
}
