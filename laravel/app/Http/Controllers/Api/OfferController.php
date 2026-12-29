<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Offer;
use App\Models\OfferItem;
use App\Models\Expense;
use App\Models\Job;
use App\Models\Setting;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use App\Mail\ProfessionalQuote;
use Illuminate\Support\Facades\Mail;

class OfferController extends Controller
{
    public function allOffers()
    {
        try {
            $offers = Offer::with('lead')->latest()->get();
            return response()->json($offers, 200);
        } catch (\Exception $e) {
            return response()->json(['error' => 'Server Error', 'message' => $e->getMessage()], 500);
        }
    }

    public function show($id)
    {
        $offer = Offer::with(['lead', 'items'])->find($id);
        if (!$offer) return response()->json(['message' => 'Offer not found'], 404);
        return response()->json($offer);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'lead_id'             => 'required|exists:leads,id',
            'subtotal'            => 'required|numeric',
            'discount'            => 'nullable|numeric',
            'total'               => 'required|numeric',
            'internal_notes'      => 'nullable|string',
            'message_to_customer' => 'nullable|string',
            'status'              => 'nullable|string',
            'items'               => 'required|array|min:1',
            'items.*.name'        => 'required|string',
            'items.*.category'    => 'required|string',
            'items.*.quantity'    => 'required|numeric',
            'items.*.unit_price'  => 'required|numeric',
            'items.*.total_price' => 'required|numeric',
        ]);

        return DB::transaction(function () use ($validated) {
            $offer = Offer::create([
                'lead_id'             => $validated['lead_id'],
                'subtotal'            => $validated['subtotal'],
                'discount'            => $validated['discount'] ?? 0,
                'total'               => $validated['total'],
                'status'              => $validated['status'] ?? 'pending',
                'internal_notes'      => $validated['internal_notes'],
                'message_to_customer' => $validated['message_to_customer'],
            ]);

            foreach ($validated['items'] as $item) {
                $offer->items()->create($item);
            }

            return response()->json($offer->load('items'), 201);
        });
    }

    public function update(Request $request, Offer $offer)
    {
        // ── No longer blocked for accepted offers ──
        return DB::transaction(function () use ($request, $offer) {

            // Update basic fields
            $offer->update(array_filter([
                'status'              => $request->status,
                'message_to_customer' => $request->message_to_customer,
                'internal_notes'      => $request->internal_notes,
                'subtotal'            => $request->subtotal,
                'discount'            => $request->discount,
                'total'               => $request->total,
            ], fn($v) => !is_null($v)));

            // If items are sent, replace them all
            if ($request->has('items') && is_array($request->items)) {
                $offer->items()->delete();
                foreach ($request->items as $item) {
                    $offer->items()->create([
                        'name'        => $item['name'],
                        'category'    => $item['category'],
                        'quantity'    => $item['quantity'],
                        'unit_price'  => $item['unit_price'],
                        'total_price' => $item['total_price'],
                    ]);
                }
            }

            return response()->json($offer->load('items'));
        });
    }

    public function convertToJob(Offer $offer)
    {
        if ($offer->status === 'accepted') {
            return response()->json(['message' => 'Offer already converted'], 422);
        }

        return DB::transaction(function () use ($offer) {
            $offer->load('items');
            $materialsTotal = $offer->items
                ->filter(fn($item) => strtolower($item->category) === 'material')
                ->sum('total_price');

            $job = Job::create([
                'lead_id'        => $offer->lead_id,
                'offer_id'       => $offer->id,
                'price'          => $offer->total - $materialsTotal,
                'status'         => 'pending',
                'scheduled_date' => now()->format('Y-m-d'),
            ]);

            foreach ($offer->items as $item) {
                if (strtolower($item->category) === 'material') {
                    Expense::create([
                        'job_id'      => $job->id,
                        'category'    => 'Materials',
                        'amount'      => $item->total_price,
                        'description' => "Initial Material: " . $item->name . " (from Quote #" . $offer->id . ")",
                        'spent_at'    => now()->format('Y-m-d'),
                    ]);
                }
            }

            $offer->update(['status' => 'accepted']);

            return response()->json([
                'message' => 'Offer converted and materials logged as expenses',
                'job'     => $job
            ], 201);
        });
    }

    public function sendEmail(Offer $offer)
    {
        $offer->load(['lead', 'items']);
        $settings = \App\Models\Setting::all();
        $pdf = Pdf::loadView('emails.quote', compact('offer', 'settings') + ['isPdf' => true])
            ->setPaper('a4', 'portrait');
        $pdfContent = $pdf->output();
        Mail::to($offer->lead->email)->send(new ProfessionalQuote($offer, $settings, $pdfContent));
        return response()->json(['message' => 'Professional Quote Sent!']);
    }

    public function downloadPdf(Offer $offer)
    {
        $offer->load(['lead', 'items']);
        $settings = Setting::all();
        $pdf = Pdf::loadView('emails.quote', compact('offer', 'settings') + ['isPdf' => true])
            ->setPaper('a4', 'portrait');
        return $pdf->download("Quote_QT-{$offer->id}.pdf");
    }

    /** The page the quote email links to. It asks first, so link scanners that open URLs don't accept quotes by accident. */
    public function showApproval(Request $request, $id)
    {
        return $this->approvalPage($request->hasValidRelativeSignature() ? Offer::find($id) : null);
    }

    /** The Accept button on that page. */
    public function approve(Request $request, $id)
    {
        if (!$request->hasValidRelativeSignature()) return $this->approvalPage(null);

        $offer = DB::transaction(function () use ($id) {
            // Locked, so pressing the button twice cannot create two jobs.
            $offer = Offer::with('items')->lockForUpdate()->find($id);
            if (!$offer || $offer->status === 'accepted') return $offer;

            $materialsTotal = $offer->items
                ->filter(fn($item) => strtolower($item->category) === 'material')
                ->sum('total_price');

            $job = Job::create([
                'lead_id'        => $offer->lead_id,
                'offer_id'       => $offer->id,
                'price'          => $offer->total - $materialsTotal,
                'status'         => 'pending',
                'scheduled_date' => now()->format('Y-m-d'),
            ]);

            foreach ($offer->items as $item) {
                if (strtolower($item->category) === 'material') {
                    Expense::create([
                        'job_id'      => $job->id,
                        'category'    => 'Materials',
                        'amount'      => $item->total_price,
                        'description' => "Material: " . $item->name . " (from Quote #" . $offer->quote_number . ")",
                        'spent_at'    => now()->format('Y-m-d'),
                    ]);
                }
            }
            $offer->update(['status' => 'accepted']);

            return $offer;
        });

        return $this->approvalPage($offer);
    }

    private function approvalPage(?Offer $offer)
    {
        return response()->view('emails.approved', [
            'offer' => $offer,
            'email' => Setting::where('key', 'email')->value('value') ?: 'Muha@Thattreeguyts.com',
        ], $offer ? 200 : 403);
    }

    public function destroy(Offer $offer)
    {
        $offer->items()->delete();
        $offer->delete();
        return response()->json(['message' => 'Offer deleted']);
    }
}
