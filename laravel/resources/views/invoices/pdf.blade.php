<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Invoice #{{ $invoice->invoice_number }}</title>
    <style>
        @page {
            margin: 20px;
        }
        body {
            font-family: Arial, Helvetica, sans-serif;
            color: #000000;
            font-size: 10px;
            line-height: 1.2;
            margin: 0;
            padding: 10px;
        }
        table {
            width: 100%;
            border-collapse: collapse;
        }
        .header-logo {
            font-size: 14px;
            font-weight: bold;
            color: #0d7030;
        }
        .header-title {
            font-size: 26px;
            font-weight: bold;
            text-align: right;
            margin: 0;
        }
        .boxed-table {
            border: 1.5px solid #000000;
            margin-top: 10px;
        }
        .boxed-table td, .boxed-table th {
            border: 1px solid #000000;
            padding: 5px 8px;
        }
        .boxed-header {
            font-weight: bold;
            text-transform: uppercase;
        }
        .items-table {
            border: 1.5px solid #000000;
            margin-top: 15px;
        }
        .items-table th {
            border: 1px solid #000000;
            padding: 6px 8px;
            font-size: 11px;
            font-weight: bold;
            text-align: center;
        }
        .items-table td {
            border-left: 1px solid #000000;
            border-right: 1px solid #000000;
            border-bottom: 1px solid #e0e0e0;
            padding: 8px 8px;
            font-size: 10px;
        }
        .items-table tr.item-row {
            height: 35px;
        }
        .items-table tr.empty-row {
            height: 200px;
        }
        .text-right {
            text-align: right;
        }
        .text-center {
            text-align: center;
        }
        .totals-table {
            border: 1.5px solid #000000;
        }
        .totals-table td {
            border: 1px solid #000000;
            padding: 5px 8px;
            font-size: 10px;
        }
        .totals-table .label-col {
            font-weight: bold;
        }
        .totals-table .amount-col {
            text-align: right;
            font-weight: bold;
        }
        .disclaimer-cell {
            border: 1.5px solid #000000;
            padding: 8px 10px;
            font-size: 9px;
            text-align: center;
            line-height: 1.3;
        }
        .footer-table {
            border: 1.5px solid #000000;
            margin-top: 15px;
        }
        .footer-table td {
            border: 1px solid #000000;
            padding: 5px 8px;
            font-size: 9px;
        }
        .footer-table .title-col {
            font-weight: bold;
            font-size: 9px;
            text-transform: uppercase;
        }
    </style>
</head>
<body>

    @php
        $job = $invoice->job;
        $lead = $invoice->lead;
        
        $billableExpenses = $job ? $job->expenses->filter(function($exp) {
            return in_array(strtolower($exp->category), ['materials', 'rental']);
        }) : collect([]);

        $expenseTotal = $billableExpenses->sum('amount');
        $servicePrice = $job ? (float)$job->price : 0;
        $subtotal     = (float)($invoice->subtotal > 0 ? $invoice->subtotal : ($servicePrice + $expenseTotal));
        $taxRate      = (float)($invoice->tax_rate ?? 0);
        $tax          = (float)($invoice->tax ?? 0);
        $total        = (float)($invoice->total > 0 ? $invoice->total : ($subtotal + $tax));
        $amountPaid   = (float)($invoice->amount_paid ?? 0);
        $balanceDue   = (float)($invoice->balance_due ?? max(0, $total - $amountPaid));
    @endphp

    {{-- FIRST SECTION: Header Info --}}
    <table>
        <tr>
            <td width="55%" style="vertical-align: top;">
                @if(file_exists(public_path('storage/branding/logo.png')))
                    <img src="{{ public_path('storage/branding/logo.png') }}" style="max-height: 50px; margin-bottom: 5px;">
                @else
                    <div class="header-logo" style="font-size: 16px; color: #0d7030;">THAT TREE GUY</div>
                @endif
                <div style="font-weight: bold; font-size: 12px; margin-top: 2px;">THAT TREE GUY</div>
                <div style="font-size: 9px; color: #333; margin-top: 2px;">
                    66 MINNEWAWA RD.<br>
                    MISSISSAUGA, ON L5G 1C7 CANADA
                </div>
            </td>
            <td width="45%" style="vertical-align: top;">
                <div class="header-title">Invoice</div>
                <table class="boxed-table" style="margin-top: 10px;">
                    <tr class="boxed-header text-center">
                        <td width="50%">Date</td>
                        <td width="50%">Invoice #</td>
                    </tr>
                    <tr class="text-center">
                        <td>{{ $invoice->created_at ? $invoice->created_at->format('Y-m-d') : date('Y-m-d') }}</td>
                        <td>{{ $invoice->invoice_number }}</td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>

    {{-- SECOND SECTION: Invoice To & Terms --}}
    <table style="margin-top: 15px;">
        <tr>
            <td width="55%" style="vertical-align: top; padding-right: 15px;">
                <table class="boxed-table" style="margin-top: 0;">
                    <tr class="boxed-header">
                        <td>Invoice To</td>
                    </tr>
                    <tr style="height: 55px; vertical-align: top;">
                        <td>
                            <strong>{{ strtoupper($lead->full_name ?? 'Client') }}</strong><br>
                            {{ $lead->address ?? '' }}<br>
                            @if(!empty($lead->phone)) PHONE: {{ $lead->phone }} @endif
                        </td>
                    </tr>
                </table>
            </td>
            <td width="45%" style="vertical-align: top;">
                <table class="boxed-table" style="margin-top: 0;">
                    <tr class="boxed-header text-center">
                        <td>Terms</td>
                    </tr>
                    <tr class="text-center" style="height: 55px; vertical-align: middle;">
                        <td>{{ $invoice->terms ?? 'Due on receipt' }}</td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>

    {{-- THIRD SECTION: Items Table --}}
    <table class="items-table">
        <thead>
            <tr>
                <th width="55%">Description</th>
                <th width="15%">Quantity</th>
                <th width="15%">Price Each</th>
                <th width="15%">Amount</th>
            </tr>
        </thead>
        <tbody>
            {{-- Main Job Line --}}
            <tr class="item-row">
                <td style="vertical-align: top;">
                    <strong>{{ $job ? ($job->notes ?: 'Professional Tree Care Project') : 'Tree Care & Landscaping Services' }}</strong>
                </td>
                <td class="text-center" style="vertical-align: top;">1</td>
                <td class="text-right" style="vertical-align: top;">{{ number_format($subtotal, 2) }}</td>
                <td class="text-right" style="vertical-align: top;">{{ number_format($subtotal, 2) }}T</td>
            </tr>

            {{-- Billable Expenses --}}
            @foreach($billableExpenses as $exp)
            <tr class="item-row">
                <td style="vertical-align: top;">
                    {{ ucfirst($exp->category) }}: {{ preg_replace('/\s*\(from Quote #[0-9]+\)/i', '', $exp->description ?: 'Materials/Rental') }}
                </td>
                <td class="text-center" style="vertical-align: top;">1</td>
                <td class="text-right" style="vertical-align: top;">{{ number_format($exp->amount, 2) }}</td>
                <td class="text-right" style="vertical-align: top;">{{ number_format($exp->amount, 2) }}T</td>
            </tr>
            @endforeach

            {{-- Tax row inside table if tax is set --}}
            @if($tax > 0)
            <tr class="item-row">
                <td style="vertical-align: top; color: #444;">
                    HST (ON) on sales @if($taxRate > 0) ({{ number_format($taxRate, 2) }}%) @endif
                </td>
                <td class="text-center" style="vertical-align: top;">
                    @if($taxRate > 0){{ number_format($taxRate, 2) }}%@endif
                </td>
                <td class="text-right" style="vertical-align: top;"></td>
                <td class="text-right" style="vertical-align: top;">{{ number_format($tax, 2) }}</td>
            </tr>
            @endif

            {{-- Empty row to stretch box matching reference layout --}}
            <tr class="empty-row">
                <td style="border-bottom: none;"></td>
                <td style="border-bottom: none;"></td>
                <td style="border-bottom: none;"></td>
                <td style="border-bottom: none;"></td>
            </tr>
        </tbody>
    </table>

    {{-- FOURTH SECTION: Disclaimer + Totals Box --}}
    <table style="margin-top: -1px;">
        <tr>
            <td width="60%" class="disclaimer-cell" style="vertical-align: top;">
                Any overdue balances will be subject to 2%/ month interest, and any discounts (if applicable) will be voided if invoice is not paid within terms.<br>
                <strong>Thank you for your business!</strong>
            </td>
            <td width="40%" style="vertical-align: top;">
                <table class="totals-table" style="width: 100%;">
                    <tr>
                        <td class="label-col" width="50%">Subtotal</td>
                        <td class="amount-col" width="50%">CAD {{ number_format($subtotal, 2) }}</td>
                    </tr>
                    <tr>
                        <td class="label-col">Sales Tax Total</td>
                        <td class="amount-col">CAD {{ number_format($tax, 2) }}</td>
                    </tr>
                    <tr style="background: #f0f0f0;">
                        <td class="label-col">Total</td>
                        <td class="amount-col">CAD {{ number_format($total, 2) }}</td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>

    {{-- FIFTH SECTION: Footer info & Balance Due --}}
    <table class="footer-table">
        <tr>
            <td width="20%">
                <div class="title-col">PHONE #</div>
                <div>+1 647-712-2074</div>
            </td>
            <td width="25%">
                <div class="title-col">GST/HST NO.</div>
                <div>798507042RT0001</div>
            </td>
            <td width="25%">
                <div class="title-col">PAYMENTS/CREDITS</div>
                <div>CAD {{ number_format($amountPaid, 2) }}</div>
            </td>
            <td width="30%" style="background: #f8f8f8;">
                <div class="title-col" style="font-size: 10px;">BALANCE DUE</div>
                <div style="font-size: 13px; font-weight: bold;">CAD {{ number_format($balanceDue, 2) }}</div>
            </td>
        </tr>
    </table>

</body>
</html>