<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <style>
        body { 
            font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; 
            color: #1a202c; 
            margin: 0; 
            padding: 0; 
            line-height: 1.6; 
            background: #f7fafc; 
        }

        /* ── Header — matches invoice green ── */
        
        .header-inner {
            display: table;
            width: 100%;
        }
        .header-left {
            display: table-cell;
            vertical-align: middle;
        }
        .header-right {
            display: table-cell;
            vertical-align: middle;
            text-align: right;
        }
        .company-name {
            font-size: 20px;
            font-weight: 900;
            letter-spacing: 2px;
            color: white;
            text-transform: uppercase;
        }
        .company-tagline {
            font-size: 10px;
            color: rgba(255,255,255,0.6);
            letter-spacing: 3px;
            text-transform: uppercase;
            margin-top: 4px;
        }
        .email-type {
            font-size: 28px;
            font-weight: 200;
            letter-spacing: 4px;
            text-transform: uppercase;
            opacity: 0.9;
            margin: 0;
        }
        .header-accent {
            height: 6px;
            background: rgba(0,0,0,0.12);
        }

        /* ── Body ── */
        .container { 
            max-width: 600px;
            margin: 30px auto 40px auto;
            padding: 0 20px; 
        }
        .info-card {
            background: white;
            border-radius: 12px;
            padding: 40px;
            border: 1px solid #e2e8f0;
            text-align: center;
            box-shadow: 0 4px 6px rgba(0,0,0,0.05);
        }
        .label-sm { 
            font-size: 10px; 
            text-transform: uppercase; 
            color: #718096; 
            font-weight: 800; 
            letter-spacing: 1.5px; 
            margin-bottom: 8px; 
        }
        .btn {
            display: inline-block;
            padding: 18px 36px;
            text-decoration: none;
            border-radius: 50px;
            font-weight: 700;
            font-size: 13px;
            text-transform: uppercase;
            letter-spacing: 1px;
            background: #0d7030;
            color: #ffffff !important;
            margin-top: 20px;
        }
        .stars {
            color: #ecc94b;
            font-size: 28px;
            margin: 15px 0;
            letter-spacing: 4px;
        }
        .footer-text {
            text-align: center; 
            margin-top: 40px; 
            font-size: 10px; 
            color: #a0aec0; 
            letter-spacing: 2px;
        }
        .why-box {
            margin-top: 25px;
            padding: 25px;
            border-radius: 12px;
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-left: 4px solid #0d7030;
        }
    </style>
</head>
<body>

    {{-- ── Header ── --}}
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

            {{-- RIGHT: Email Type --}}
            <td width="33%" style="text-align:right; vertical-align:middle; color:white;">
                <div style="font-size:38px; font-weight:200; letter-spacing:4px; opacity:0.9;">THANK YOU</div>
                <div style="font-size:11px; color:rgba(255,255,255,0.75); margin-top:6px; letter-spacing:2px;">
                    That Tree Guy Tree Services
                </div>
            </td>
        </tr>
    </table>
</div>
<div style="height:6px; background:rgba(0,0,0,0.12);"></div>
    <div class="header-accent"></div>

    {{-- ── Body ── --}}
    <div class="container">
        <div class="info-card">

            <div class="label-sm">A Personal Invitation</div>

            <div style="font-size: 22px; font-weight: 800; color: #2d3748; margin-bottom: 15px;">
                Hi {{ $lead->full_name }},
            </div>

            <p style="color: #4a5568; font-size: 15px; margin: 0 0 10px 0;">
                It was a privilege working on your property. We hope you're thrilled with the results!
            </p>

            <p style="color: #4a5568; font-size: 15px; margin: 0;">
                If you have a moment, we'd love it if you could leave us a quick Google review — it means the world to our small team and helps your neighbors find tree specialists they can trust.
            </p>

            <div class="stars">&#9733;&#9733;&#9733;&#9733;&#9733;</div>

            <p style="color: #718096; font-size: 13px; font-style: italic; margin: 0 0 5px 0;">
                "Your feedback helps our small team grow and helps neighbors find tree specialists they can trust."
            </p>

            {{-- Google Review Button --}}
            <a href="https://maps.app.goo.gl/7A789bqeLvbVihog6?g_st=ic" class="btn">
                &#9733; Leave a Google Review
            </a>

            <div style="margin-top: 20px; font-size: 12px; color: #cbd5e0;">
                Clicking the button will open our Google Business page directly.
            </div>
        </div>

        <div class="why-box">
            <div class="label-sm">Why it matters</div>
            <div style="color: #4a5568; font-size: 13px;">
                By sharing your experience, you help us maintain the highest standards of tree care in our community. We truly appreciate your time and trust.
            </div>
        </div>

        <div class="footer-text">
            PROFESSIONAL TREE SPECIALISTS &bull; LICENSED &amp; INSURED<br>
            &copy; {{ date('Y') }} THAT TREE GUY &bull; +1 647-712-2074 &bull; Muha@Thattreeguyts.com
        </div>
    </div>

</body>
</html>
