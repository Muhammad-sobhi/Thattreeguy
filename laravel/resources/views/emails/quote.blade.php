<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <style>
        @page { margin: 0; }
        body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #1a202c; margin: 0; padding: 0; line-height: 1.6; background: #ffffff; }

        /* ── Header ── */
        .header { background: #0d7030; color: white; padding: 40px 60px 60px 60px; position: relative; }
        .header-accent { position: absolute; bottom: 0; left: 0; width: 100%; height: 8px; background: rgba(0,0,0,0.1); }
        .header-table { width: 100%; border-collapse: collapse; }
        .header-col-left  { width: 33%; vertical-align: middle; }
        .header-col-center{ width: 34%; vertical-align: middle; text-align: center; }
        .header-col-right { width: 33%; vertical-align: middle; text-align: right; }

        /* Company info */
        .company-info-label { font-size: 9px; text-transform: uppercase; letter-spacing: 1.5px; color: rgba(255,255,255,0.6); font-weight: 700; margin-bottom: 10px; }
        .company-info-line  { font-size: 11px; color: rgba(255,255,255,0.92); margin-bottom: 4px; line-height: 1.6; }
        .company-info-divider { border: none; border-top: 1px solid rgba(255,255,255,0.2); margin: 8px 0; }
        .company-reg { font-size: 10px; color: rgba(255,255,255,0.55); margin-top: 6px; }

        /* ── Container ── */
        .container { padding: 0 60px 40px 60px; position: relative; }

        /* Info card — pulled down with positive margin-top so it sits below header */
        .info-card {
            background: white;
            border-radius: 12px;
            box-shadow: 0 10px 25px rgba(0,0,0,0.10);
            padding: 35px 40px;
            display: table;
            width: 100%;
            box-sizing: border-box;
            border: 1px solid #e2e8f0;
            margin-top: 30px;   /* gap between header and card */
        }
        .info-section { display: table-cell; width: 50%; vertical-align: top; }

        /* Labels */
        .label-sm { font-size: 10px; text-transform: uppercase; color: #718096; font-weight: 800; letter-spacing: 1.5px; margin-bottom: 8px; }

        /* Items table */
        .items-table { width: 100%; margin-top: 35px; border-collapse: separate; border-spacing: 0 10px; }
        .items-table th { text-align: left; padding: 0 20px 10px 20px; font-size: 11px; color: #718096; text-transform: uppercase; }
        .item-row td { padding: 18px 20px; background: #f8fafc; border-top: 1px solid #edf2f7; border-bottom: 1px solid #edf2f7; }
        .item-row td:first-child { border-left: 1px solid #edf2f7; border-radius: 8px 0 0 8px; }
        .item-row td:last-child  { border-right: 1px solid #edf2f7; border-radius: 0 8px 8px 0; }

        /* Action buttons (web only) */
        .actions-bar { margin-top: 40px; text-align: center; padding: 30px; background: #f7faf9; border-radius: 15px; border: 1px dashed #cbd5e0; }
        .btn { display: inline-block; padding: 14px 28px; text-decoration: none; border-radius: 50px; font-weight: 700; font-size: 13px; margin: 0 8px; text-transform: uppercase; letter-spacing: 1px; }
        .btn-approve { background: #0d7030; color: white !important; box-shadow: 0 4px 12px rgba(13,112,48,0.3); }
        .btn-query   { background: white; color: #4a5568 !important; border: 1px solid #cbd5e0; }

        /* Scope / disclaimer */
        .scope-box { margin-top: 25px; padding: 20px; border-radius: 8px; background: #f8fafc; border-left: 4px solid #0d7030; }
        .disclaimer-box { margin-top: 20px; padding: 20px 25px; background: #f8fafc; border-left: 4px solid #0d7030; border-radius: 6px; }
        .disclaimer-box ul { margin: 8px 0 0 0; padding-left: 18px; }
        .disclaimer-box ul li { font-size: 12px; color: #4a5568; margin-bottom: 5px; }

        /* Bottom total + signature row */
        .bottom-table { width: 100%; border-collapse: collapse; margin-top: 50px; }
        .bottom-total-cell { width: 40%; vertical-align: bottom; }
        .bottom-sig-cell   { width: 60%; vertical-align: bottom; text-align: right; }
        .total-box { display: inline-block; background: #0d7030; color: white; border-radius: 10px; padding: 18px 30px; text-align: left; }
        .total-box-label  { font-size: 10px; text-transform: uppercase; letter-spacing: 1.5px; opacity: 0.75; margin-bottom: 4px; }
        .total-box-amount { font-size: 26px; font-weight: 900; }

        .label { font-size: 10px; text-transform: uppercase; color: #718096; font-weight: 800; letter-spacing: 0.05em; margin-bottom: 4px; }
    </style>
</head>
<body>
    @php
        $logo    = $settings->firstWhere('key', 'logo_path')?->value;
        $appName = $settings->firstWhere('key', 'project_name')?->value ?? 'That Tree Guy';
        $taxRate = (float)($settings->firstWhere('key', 'tax_rate')?->value ?? 0);
        $subtotal   = (float)$offer->subtotal;
        $taxAmount  = $subtotal * ($taxRate / 100);
        $grandTotal = $subtotal + $taxAmount;
        $signaturePath = storage_path('app/public/branding/signature.png');
    @endphp

    {{-- ══════════════════ HEADER ══════════════════ --}}
    <div class="header">
        <table class="header-table">
            <tr>
                {{-- LEFT: Company Info --}}
                <td class="header-col-left">
                    <div class="company-info-label">Business Information</div>
                    <div class="company-info-line">+1 647-712-2074</div>
                    <div class="company-info-line">Muha@Thattreeguyts.com</div>
                    <div class="company-info-line">
                        66 Minnewawa Rd,<br>
                        Mississauga, ON L5G 1C7<br>
                        Canada
                    </div>
                    <hr class="company-info-divider">
                    <div class="company-reg">Business ID: 1001434644</div>
                </td>

                {{-- CENTER: Logo --}}
                <td class="header-col-center">
                    <img src="{{ public_path('storage/branding/logo.png') }}" style="max-height: 90px; display: inline-block;">
                </td>

                {{-- RIGHT: Quote Info --}}
                <td class="header-col-right">
                    <h1 style="margin: 0; font-size: 42px; color: white; letter-spacing: 4px; font-weight: 200; opacity: 0.9; text-transform: uppercase;">Quote</h1>
                    <div style="color: white; font-size: 16px; margin-top: 6px; font-weight: bold;">#{{ $offer->quote_number }}</div>
                    <!-- <div style="color: rgba(255,255,255,0.75); font-size: 11px; margin-top: 4px;">
                        Date: {{ $offer->created_at->format('M d, Y') }}
                    </div> -->
                </td>
            </tr>
        </table>
        <div class="header-accent"></div>
    </div>

    {{-- ══════════════════ BODY ══════════════════ --}}
    <div class="container">

        {{-- Client Info Card --}}
        <div class="info-card">
            <div class="info-section">
                <div class="label-sm">Client Information</div>
                <div style="font-size: 20px; font-weight: 800; color: #2d3748;">{{ $offer->lead->full_name }}</div>
                <div style="color: #718096; margin-top: 5px; font-size: 13px;">
                    {{ $offer->lead->address ?? 'Address not specified' }}<br>
                    {{ $offer->lead->email }}<br>
                    {{ $offer->lead->phone }}
                </div>
            </div>
            <div class="info-section" style="text-align: right;">
                <div class="label-sm">Date Issued</div>
                <div style="font-weight: 700; color: #2d3748;">{{ $offer->created_at->format('M d, Y') }}</div>
                <div class="label-sm" style="margin-top: 15px;">Status</div>
                <div style="display: inline-block; padding: 5px 15px; background: #fffbeb; color: #92400e; border: 1px solid #fde68a; border-radius: 20px; font-size: 11px; font-weight: 800;">
                    {{ strtoupper($offer->status) }}
                </div>
            </div>
        </div>

        {{-- Services Table --}}
        <table class="items-table">
            <thead>
                <tr>
                    <th>Service Requested</th>
                </tr>
            </thead>
            <tbody>
                @foreach($offer->items as $item)
                <tr class="item-row">
                    <td>
                        <div style="font-weight: 700; font-size: 15px; color: #2d3748;">{{ $item->name }}</div>
                        <div style="font-size: 11px; color: #718096; margin-top: 3px;">Category: {{ ucfirst($item->category) }}</div>
                    </td>
                </tr>
                @endforeach
            </tbody>
        </table>

        {{-- Accept / Ask buttons (web view only) --}}
        @if(!isset($isPdf) || !$isPdf)
        <div class="actions-bar">
            <div class="label-sm" style="margin-bottom: 15px;">Ready to proceed with this quote?</div>
            <a href="{{ url('/api/offers/'.$offer->id.'/approve') }}" class="btn btn-approve">&#10004; Accept Quote</a>
            <a href="mailto:{{ $settings->firstWhere('key', 'email')?->value ?? 'Muha@Thattreeguyts.com' }}?subject=Question regarding Quote #{{ $offer->quote_number }}" class="btn btn-query">&#9993; Ask a Question</a>
        </div>
        @endif

        {{-- Scope of Work --}}
        <div class="scope-box">
            <div class="label-sm">Scope of Work</div>
            <div style="font-style: italic; color: #4a5568; font-size: 13px; margin-top: 4px;">
                "{{ $offer->message_to_customer ?? 'This quote is valid for 30 days. Please reach out if you have any questions.' }}"
            </div>
        </div>

        {{-- Disclaimer --}}
        <div class="disclaimer-box">
            <div class="label-sm">Important Information</div>
            <ul>
                <li>That Tree Guy Tree Services is fully insured with liability insurance</li>
                <li>ISA Certified Arborist</li>
                <li>All prices mentioned doesn’t include HST / GST</li>
                <li>Quote is valid for 30 days from issuing date</li>
            </ul>
        </div>

        {{-- ── Bottom row: Signature (left) + Total (right) ── --}}
        <table class="bottom-table">
            <tr>
                {{-- Our Signature on the left --}}
                <td class="bottom-total-cell" style="vertical-align: bottom;">
                    <div class="label">Authorized Signature</div>
                    @if(file_exists($signaturePath))
                        <img src="{{ $signaturePath }}" style="max-height: 60px; margin-top: 5px; margin-bottom: 5px;">
                    @else
                        <div style="height: 60px;"></div>
                    @endif
                    <div style="border-bottom: 1px solid #4a5568; width: 90%;"></div>
                    <div style="font-size: 11px; color: #718096; margin-top: 6px;">That Tree Guy Representative</div>
                </td>

                {{-- Total on the right, plain --}}
                <td class="bottom-sig-cell" style="vertical-align: bottom; text-align: right;">
                    <div class="label" style="text-align: right;">Quote Total</div>
                    <div style="font-size: 32px; font-weight: 900; color: #1a202c;">${{ number_format($subtotal, 2) }}</div>
                    <!-- <div style="font-size: 11px; color: #718096; margin-top: 4px;">Includes HST / GST</div> -->
                </td>
            </tr>
        </table>

        {{-- Footer --}}
        <div style="text-align: center; margin-top: 40px; margin-bottom: 20px; font-size: 10px; color: #a0aec0; letter-spacing: 2px;">
            {{ strtoupper($appName) }} TREE SERVICES &bull; LICENSED &amp; INSURED
        </div>

    </div>
</body>
</html>
