<?php
namespace App\Http\Controllers\Api;
use App\Models\Lead;
use App\Models\Estimate;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

class LeadController extends Controller
{
    public function index()
    {
        return Lead::latest()->get();
    }

    public function publicCapture(Request $request)
    {
        $validated = $request->validate([
            'full_name' => 'required|string|max:255',
            'phone'     => 'required|string|max:20',
            'address'   => 'required|string',
            'notes'     => 'nullable|string',
        ]);
        $lead = Lead::create([
            'full_name' => $validated['full_name'],
            'phone'     => $validated['phone'],
            'address'   => $validated['address'],
            'notes'     => $validated['notes'] ?? 'Lead from Website Landing Page',
            'status'    => 'new',
        ]);
        return response()->json(['message' => 'Lead captured successfully!', 'lead_id' => $lead->id], 201);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'full_name'         => 'required|string|max:255',
            'email'             => 'nullable|email',
            'phone'             => 'required|string|max:30',
            'city'              => 'required|string|max:100',
            'address'           => 'nullable|string',
            'service_type'      => 'required|string|max:100',
            'description'       => 'nullable|string',
            'preferred_date'    => 'nullable|date',
            'availability_date' => 'nullable|date',
            'availability_time' => 'nullable|string',
            'create_estimate'   => 'nullable|boolean',
        ]);

        $visitDate = $data['availability_date'] ?? $data['preferred_date'] ?? null;
        $visitTime = null;
        if (!empty($data['availability_time'])) {
            $visitTime = date('H:i', strtotime($data['availability_time']));
        }

        $lead = Lead::create([
            'full_name'      => $data['full_name'],
            'email'          => $data['email'] ?? null,
            'phone'          => $data['phone'],
            'city'           => $data['city'],
            'address'        => $data['address'] ?? null,
            'service_type'   => $data['service_type'],
            'description'    => $data['description'] ?? null,
            'preferred_date' => $visitDate,
            'status'         => 'new',
        ]);

        $estimate = null;
        if ($request->boolean('create_estimate') || !empty($visitDate)) {
            $notes = "Service: {$data['service_type']}";
            if (!empty($data['address'])) $notes .= "\nLocation: {$data['address']}, {$data['city']}";
            if (!empty($data['description'])) $notes .= "\nDetails: {$data['description']}";

            $estimate = Estimate::create([
                'lead_id'      => $lead->id,
                'service_type' => $data['service_type'],
                'visit_date'   => $visitDate,
                'visit_time'   => $visitTime,
                'notes'        => $notes,
                'status'       => 'scheduled',
            ]);
        }

        return response()->json([
            'message'  => 'Lead created successfully!',
            'lead'     => $lead,
            'estimate' => $estimate,
        ], 201);
    }

    public function show(Lead $lead)
    {
        return $lead;
    }

    public function update(Request $request, Lead $lead)
    {
        $data = $request->validate([
            'full_name'      => 'sometimes|string|max:255',
            'email'          => 'sometimes|nullable|email',
            'phone'          => 'sometimes|string|max:30',
            'city'           => 'sometimes|string|max:100',
            'address'        => 'sometimes|nullable|string',
            'service_type'   => 'sometimes|string|max:100',
            'description'    => 'sometimes|nullable|string',
            'preferred_date' => 'sometimes|nullable|date',
            'status'         => 'sometimes|string',
            'assigned_to'    => 'sometimes|nullable',
        ]);
        $lead->update($data);
        return response()->json($lead);
    }

    public function destroy(Lead $lead)
    {
        $lead->delete();
        return response()->json(['message' => 'Lead deleted']);
    }
}
