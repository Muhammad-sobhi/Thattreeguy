<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Job;
use App\Models\Invoice;
use Barryvdh\DomPDF\Facade\Pdf;
use App\Models\Setting;
use Illuminate\Support\Facades\Mail; // ADD THIS

class InvoiceController extends Controller
{
    public function index()
    {
        return response()->json(Invoice::with('lead')->latest()->get());
    }

    public function store(Request $request, Job $job)
    {
        $job->load('employees');
        $defaultTaxRate = (float)(Setting::where('key', 'tax_rate')->value('value') ?? 0);
        $taxRate = $request->has('tax_rate') ? (float)$request->input('tax_rate') : $defaultTaxRate;
        
        $subtotal = (float)$job->price;
        if ($request->has('tax')) {
            $taxAmount = (float)$request->input('tax');
        } else {
            $taxAmount = $subtotal * ($taxRate / 100);
        }

        $total = $subtotal + $taxAmount;
        $amountPaid = (float)($request->input('amount_paid', 0));
        $balanceDue = max(0, $total - $amountPaid);

        $status = 'pending';
        if ($amountPaid >= $total && $total > 0) {
            $status = 'paid';
        } elseif ($amountPaid > 0) {
            $status = 'partial';
        }

        $invoice = Invoice::create([
            'job_id'          => $job->id,
            'lead_id'         => $job->lead_id,
            'invoice_number'  => 'INV-' . now()->timestamp,
            'subtotal'        => $subtotal,
            'tax'             => $taxAmount,
            'tax_rate'        => $taxRate,
            'total'           => $total,
            'amount_paid'     => $amountPaid,
            'balance_due'     => $balanceDue,
            'terms'           => $request->input('terms', 'Due on receipt'),
            'notes'           => $request->input('notes'),
            'status'          => $status,
            'issued_at'       => now(),
            'paid_at'         => $status === 'paid' ? now() : null,
        ]);

        return response()->json($invoice, 201);
    }

    public function pay(Request $request, Invoice $invoice)
    {
        $paymentAmount = (float)($request->input('payment_amount', $invoice->balance_due ?? $invoice->total));
        $currentPaid   = (float)($invoice->amount_paid ?? 0);
        $newPaid       = $currentPaid + $paymentAmount;
        $total         = (float)$invoice->total;
        $newBalance    = max(0, $total - $newPaid);

        $status = 'pending';
        if ($newPaid >= $total && $total > 0) {
            $status = 'paid';
        } elseif ($newPaid > 0) {
            $status = 'partial';
        }

        $invoice->update([
            'amount_paid'    => $newPaid,
            'balance_due'    => $newBalance,
            'status'         => $status,
            'payment_method' => $request->payment_method ?? 'cash',
            'paid_at'        => $status === 'paid' ? now() : $invoice->paid_at,
        ]);

        return response()->json($invoice);
    }

    public function unpay(Invoice $invoice)
    {
        $total = (float)$invoice->total;

        $invoice->update([
            'amount_paid'    => 0,
            'balance_due'    => $total,
            'status'         => 'pending',
            'paid_at'        => null,
        ]);

        return response()->json($invoice);
    }

    public function update(Request $request, Invoice $invoice)
    {
        $invoice->load(['job.expenses']);
        $subtotal = $request->has('subtotal') && (float)$request->input('subtotal') > 0
            ? (float)$request->input('subtotal')
            : ((float)$invoice->subtotal > 0
                ? (float)$invoice->subtotal
                : ($invoice->job ? (float)$invoice->job->price + (float)$invoice->job->expenses()
                    ->whereIn(\Illuminate\Support\Facades\DB::raw('LOWER(category)'), ['materials', 'rental'])
                    ->sum('amount') : 0));

        if ($request->has('tax')) {
            $taxAmount = (float)$request->input('tax');
            $taxRate = $subtotal > 0 ? ($taxAmount / $subtotal) * 100 : 0;
        } else {
            $taxRate = $request->has('tax_rate') ? (float)$request->input('tax_rate') : (float)$invoice->tax_rate;
            $taxAmount = $subtotal * ($taxRate / 100);
        }

        $total = $subtotal + $taxAmount;
        $amountPaid = $request->has('amount_paid') ? (float)$request->input('amount_paid') : (float)($invoice->amount_paid ?? 0);
        $balanceDue = max(0, $total - $amountPaid);

        $status = $invoice->status;
        if ($amountPaid >= $total && $total > 0) {
            $status = 'paid';
        } elseif ($amountPaid > 0) {
            $status = 'partial';
        } else {
            $status = 'pending';
        }

        $invoice->update([
            'subtotal'    => $subtotal,
            'tax'         => $taxAmount,
            'tax_rate'    => $taxRate,
            'total'       => $total,
            'amount_paid' => $amountPaid,
            'balance_due' => $balanceDue,
            'status'      => $status,
            'terms'       => $request->input('terms', $invoice->terms ?? 'Due on receipt'),
            'notes'       => $request->input('notes', $invoice->notes),
        ]);

        return response()->json($invoice);
    }

    public function download(Invoice $invoice)
    {
        $invoice->load(['lead', 'job.expenses']);

        try {
            $pdf = Pdf::loadView('invoices.pdf', compact('invoice'))
                      ->setPaper('a4', 'portrait');

            return $pdf->download("Invoice_{$invoice->invoice_number}.pdf");
        } catch (\Exception $e) {
            return response()->json(['error' => $e->getMessage()], 500);
        }
    }

    // ADD THIS METHOD
    public function send(Invoice $invoice)
    {
        $invoice->load(['lead', 'job.expenses']);
    
        if (!$invoice->lead?->email) {
            return response()->json(['error' => 'Customer has no email address.'], 422);
        }
    
        try {
            $pdf = Pdf::loadView('invoices.pdf', compact('invoice'))
                      ->setPaper('a4', 'portrait');
    
            $pdfContent = $pdf->output();
    
            Mail::send('emails.invoice', ['invoice' => $invoice], function ($mail) use ($invoice, $pdfContent) {
                $mail->to($invoice->lead->email, $invoice->lead->full_name)
                     ->subject("Invoice #{$invoice->invoice_number} from That Tree Guy")
                     ->attachData($pdfContent, "Invoice_{$invoice->invoice_number}.pdf", [
                         'mime' => 'application/pdf'
                     ]);
            });
    
            return response()->json(['message' => 'Invoice sent successfully']);
    
        } catch (\Exception $e) {
            return response()->json(['error' => $e->getMessage()], 500);
        }
    }

    public function destroy(Invoice $invoice)
    {
        $invoice->delete();
        return response()->json(['message' => 'Invoice deleted successfully']);
    }
}
