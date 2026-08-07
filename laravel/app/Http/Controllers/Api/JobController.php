<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Job;
use App\Models\Offer;

class JobController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        if ($user->role === 'employee' || $user->role === 'technician') {
            return Job::whereHas('employees', function($query) use ($user) {
                $query->where('user_id', $user->id);
            })->with(['lead', 'invoice'])->latest()->get();
        }
        return Job::with(['lead', 'employees', 'invoice'])->latest()->get();
    }

    public function show($id)
    {
        return Job::with(['lead', 'invoice', 'employees', 'expenses'])->findOrFail($id);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'lead_id'        => 'required|exists:leads,id',
            'price'          => 'nullable|numeric',
            'scheduled_date' => 'nullable|date',
            'scheduled_time' => 'nullable|string',
            'notes'          => 'nullable|string',
            'offer_id'       => 'nullable|exists:offers,id',
            'employee_id'    => 'nullable|exists:users,id',
        ]);

        $job = Job::create([
            'lead_id'        => $validated['lead_id'],
            'offer_id'       => $request->offer_id ?? null,
            'price'          => $validated['price'] ?? 0,
            'scheduled_date' => $validated['scheduled_date'] ?? now(),
            'scheduled_time' => $validated['scheduled_time'] ?? null,
            'notes'          => $validated['notes'] ?? '',
            'status'         => 'pending',
        ]);

        if ($request->filled('employee_id')) {
            $job->employees()->attach($request->employee_id);
        }

        return response()->json($job->load(['lead', 'employees']), 201);
    }

    public function update(Request $request, Job $job)
    {
        $oldStatus = $job->status;

        // 1. Update job fields — now includes scheduled_time
        $job->update($request->only([
            'price', 'status', 'scheduled_date', 'scheduled_time', 'notes'
        ]));

        // 2. Auto-create invoice on completion
        if ($request->status === 'completed' && !$job->invoice()->exists()) {
            $taxRateValue = \App\Models\Setting::where('key', 'tax_rate')->value('value') ?? 0;

            $billableExpenses = $job->expenses()
                ->whereIn(\Illuminate\Support\Facades\DB::raw('LOWER(category)'), ['materials', 'rental'])
                ->sum('amount');

            $subtotal  = (float)$job->price + (float)$billableExpenses;
            $taxAmount = $subtotal * ($taxRateValue / 100);

            $job->invoice()->create([
                'lead_id'        => $job->lead_id,
                'invoice_number' => 'INV-' . now()->timestamp,
                'subtotal'       => $subtotal,
                'tax'            => $taxAmount,
                'total'          => $subtotal + $taxAmount,
                'status'         => 'pending',
                'issued_at'      => now(),
            ]);
        }

        // 3. Record employee earnings on completion
        if ($request->status === 'completed' && $oldStatus !== 'completed') {
            $employees           = $job->employees;
            $commissionRate      = 0.10;
            $commissionPerPerson = ($job->price * $commissionRate) / (count($employees) ?: 1);

            foreach ($employees as $employee) {
                $exists = \App\Models\Earning::where('user_id', $employee->id)
                                             ->where('job_id', $job->id)
                                             ->exists();
                if (!$exists && $commissionPerPerson > 0) {
                    \App\Models\Earning::create([
                        'user_id'   => $employee->id,
                        'job_id'    => $job->id,
                        'amount'    => $commissionPerPerson,
                        'type'      => 'Project Commission',
                        'earned_at' => now(),
                    ]);
                }
            }
        }

        // 4. Update crew assignment
        if ($request->has('employee_id')) {
            $employeeId = $request->employee_id;
            $job->employees()->sync($employeeId ? [$employeeId] : []);
        }

        return response()->json($job->load(['lead', 'employees', 'invoice']));
    }

    public function uploadPhotos(Request $request, Job $job)
    {
        $request->validate([
            'before_photo' => 'nullable|image|max:10240',
            'after_photo'  => 'nullable|image|max:10240',
        ]);

        if ($request->hasFile('before_photo'))
            $job->before_photo_path = $request->file('before_photo')->store('jobs/before', 'public');

        if ($request->hasFile('after_photo'))
            $job->after_photo_path = $request->file('after_photo')->store('jobs/after', 'public');

        $job->save();

        return response()->json(['message' => 'Photos uploaded successfully', 'job' => $job->load('lead')]);
    }

    public function assignCrew(Request $request, $id)
    {
        try {
            $job = Job::findOrFail($id);
            $job->employees()->toggle($request->user_id);
            return response()->json(['status' => 'success', 'crew' => $job->load('employees')->employees]);
        } catch (\Exception $e) {
            return response()->json(['error' => $e->getMessage()], 500);
        }
    }

    public function sendConfirmation(Job $job)
    {
        $job->load("lead");
        if (!$job->lead || !$job->lead->email) {
            return response()->json(["message" => "No email found for this client."], 422);
        }
        if (!$job->scheduled_date) {
            return response()->json(["message" => "No scheduled date set for this job."], 422);
        }
        \Illuminate\Support\Facades\Mail::to($job->lead->email)->send(new \App\Mail\JobConfirmationMail($job));
        return response()->json(["message" => "Confirmation email sent successfully!"]);
    }

    public function destroy(Job $job)
    {
        $user = auth('sanctum')->user();
        if (!$user || $user->role !== 'super_admin') {
            return response()->json(['message' => 'Unauthorized. Only admins can delete projects.'], 403);
        }
        $job->delete();
        return response()->json(['message' => 'Project deleted successfully']);
    }
}
