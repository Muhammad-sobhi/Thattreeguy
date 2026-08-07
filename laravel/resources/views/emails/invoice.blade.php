<!DOCTYPE html>
<html>
<head>
    <style>
        body { font-family: Helvetica, Arial, sans-serif; color: #2d3748; background: #f7fafc; margin: 0; padding: 0; }
        
        .header-accent { height: 6px; background: rgba(0,0,0,0.12); }
        .container { max-width: 600px; margin: 30px auto; padding: 0 20px 40px 20px; }
        .card { background: white; border-radius: 12px; padding: 40px; border: 1px solid #e2e8f0; }
        .label { font-size: 10px; text-transform: uppercase; color: #718096; font-weight: 800; letter-spacing: 1.5px; }
        .footer { text-align: center; margin-top: 30px; font-size: 10px; color: #a0aec0; letter-spacing: 2px; }
    </style>
</head>
<body>
    <div class="header" style="background:#0d7030; padding:35px 50px;">
    <table width="100%">
        <tr>
            {{-- LEFT: Company Info --}}
            <td width="33%" style="color:white; vertical-align:middle;">
                <div style="font-size:9px; text-transform:uppercase; letter-spacing:1.5px; color:rgba(255,255,255,0.6); font-weight:700; margin-bottom:10px;">Business Information</div>
                <div style="font-size:11px; color:rgba(255,255,255,0.92); margin-bottom:4px;">+1 647-712-2074</div>
                <div style="font-size:11px; color:rgba(255,255,255,0.92); margin-bottom:4px;">Muha@Thattreeguyts.com</div>
                <div style="font-size:11px; color:rgba(255,255,255,0.92); margin-bottom:4px;">66 Minnewawa Rd,<br>Mississauga, ON L5G 1C7 Canada</div>
                <div style="border-top:1px solid rgba(255,255,255,0.2); margin:8px 0;"></div>
                <div style="font-size:10px; color:rgba(255,255,255,0.55);">Business ID: 1001434644</div>
            </td>

            {{-- CENTER: Logo --}}
            <td width="34%" style="text-align:center; vertical-align:middle;">
                <img src="https://api.thattreeguyts.com/storage/branding/logo.png" style="max-height:80px; display:inline-block;" alt="That Tree Guy">
            </td>

            {{-- RIGHT: Invoice Info --}}
            <td width="33%" style="text-align:right; vertical-align:middle; color:white;">
                <div style="font-size:38px; font-weight:200; letter-spacing:4px; opacity:0.9;">INVOICE</div>
                <div style="font-size:14px; font-weight:bold; margin-top:6px;">#{{ $invoice->invoice_number }}</div>
                <div style="font-size:11px; color:rgba(255,255,255,0.75); margin-top:4px;">
                    Date: {{ $invoice->created_at->format('M d, Y') }}
                </div>
            </td>
        </tr>
    </table>
</div>
<div style="height:6px; background:rgba(0,0,0,0.12);"></div>
    <div class="header-accent"></div>

    <div class="container">
        <div class="card">
            <p style="font-size:16px; font-weight:800; color:#2d3748;">Hi {{ $invoice->lead->full_name }},</p>
            <p style="font-size:14px; color:#4a5568; margin-top:10px;">
                Thank you for choosing That Tree Guy! Please find your invoice 
                <strong>#{{ $invoice->invoice_number }}</strong> attached to this email as a PDF.
            </p>
            <p style="font-size:13px; color:#718096;">
                If you have any questions, please don't hesitate to reach out.
            </p>
            <div style="margin-top:25px; padding:20px; background:#f8fafc; border-left:4px solid #0d7030; border-radius:6px;">
                <div class="label">Invoice Total</div>
                <div style="font-size:28px; font-weight:900; color:#0d7030; margin-top:5px;">
                    ${{ number_format($invoice->total, 2) }}
                </div>
            </div>
            <div style="margin-top:25px; font-size:12px; color:#a0aec0;">
                +1 647-712-2074 &bull; Muha@Thattreeguyts.com<br>
                66 Minnewawa Rd, Mississauga, ON L5G 1C7, Canada
            </div>
        </div>
        <div class="footer">
            THAT TREE GUY TREE SERVICES &bull; LICENSED &amp; INSURED<br>
            &copy; {{ date('Y') }} ALL RIGHTS RESERVED
        </div>
    </div>
</body>
</html>
