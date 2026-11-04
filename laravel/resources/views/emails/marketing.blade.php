<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8"/>
    <meta name="viewport" content="width=device-width,initial-scale=1.0"/>
    <title>That Tree Guy</title>
</head>
<body style="margin:0;padding:0;background-color:#f7fafc;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f7fafc;padding:0;">
  <tr><td align="center">
    <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">

      <tr>
        <td style="background:#0d7030;padding:35px 50px;">
          <table width="100%" cellpadding="0" cellspacing="0"><tr>
            <td width="33%" style="vertical-align:middle;">
              <div style="font-size:9px;text-transform:uppercase;letter-spacing:1.5px;color:rgba(255,255,255,0.6);font-weight:700;margin-bottom:10px;">Business Information</div>
              <div style="font-size:11px;color:rgba(255,255,255,0.92);margin-bottom:4px;">+1 647-712-2074</div>
              <div style="font-size:11px;color:rgba(255,255,255,0.92);margin-bottom:4px;">Muha@Thattreeguyts.com</div>
              <div style="font-size:11px;color:rgba(255,255,255,0.92);margin-bottom:4px;">66 Minnewawa Rd,<br>Mississauga, ON L5G 1C7 Canada</div>
              <div style="border-top:1px solid rgba(255,255,255,0.2);margin:8px 0;"></div>
              <div style="font-size:10px;color:rgba(255,255,255,0.55);">Business ID: 1001434644</div>
            </td>
            <td width="34%" style="text-align:center;vertical-align:middle;">
              <img src="https://api.thattreeguyts.com/storage/branding/logo.png" style="max-height:80px;display:inline-block;" alt="That Tree Guy">
            </td>
            <td width="33%" style="text-align:right;vertical-align:middle;color:white;">
              <div style="font-size:28px;font-weight:200;letter-spacing:3px;opacity:0.9;">THAT TREE GUY</div>
              <div style="font-size:11px;color:rgba(255,255,255,0.75);margin-top:6px;">Tree Services</div>
            </td>
          </tr></table>
        </td>
      </tr>

      <tr><td style="height:6px;background:rgba(0,0,0,0.12);font-size:0;line-height:0;">&nbsp;</td></tr>

      <tr>
        <td style="padding:30px 20px 0 20px;">
          <table width="100%" cellpadding="0" cellspacing="0" style="background:white;border-radius:12px;border:1px solid #e2e8f0;">
            <tr><td style="padding:36px 40px;">

              <table width="100%" cellpadding="0" cellspacing="0"><tr>

                <td style="vertical-align:top;padding-right:{{ !empty($image_url) ? '20px' : '0' }};">
                  <p style="margin:0 0 14px;font-size:15px;color:#2d3748;line-height:1.7;">{!! nl2br(e($body)) !!}</p>
                  @if(!empty($offer_text))
                  <table width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0;"><tr>
                    <td style="background:#f0fdf4;border-left:4px solid #0d7030;border-radius:0 8px 8px 0;padding:18px 20px;">
                      <p style="font-size:20px;font-weight:900;color:#0d7030;margin:0;line-height:1.3;">{!! nl2br(e($offer_text)) !!}</p>
                    </td>
                  </tr></table>
                  @endif
                  <table cellpadding="0" cellspacing="0" style="margin-top:22px;"><tr>
                    <td><a href="{{ $cta_url }}" style="display:inline-block;background:#0d7030;color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;letter-spacing:1px;text-transform:uppercase;padding:13px 32px;border-radius:6px;">{{ $cta_text }}</a></td>
                  </tr></table>
                </td>

                @if(!empty($image_url))
                <td width="220" style="vertical-align:top;">
                  <img src="{{ $image_url }}" alt="Campaign Image" style="display:block;width:220px;max-width:220px;border-radius:10px;object-fit:cover;"/>
                </td>
                @endif

              </tr></table>

              <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:35px;border-top:1px solid #e2e8f0;">
                <tr><td style="padding-top:20px;">
                  <p style="margin:0;font-size:13px;color:#718096;">Best Regards,</p>
                  <p style="margin:4px 0 2px 0;font-size:13px;font-weight:800;color:#2d3748;">Hisham Gamal</p>
                  <p style="margin:0 0 6px 0;font-size:12px;color:#718096;">Marketing Team</p>
                  <p style="margin:0;font-size:12px;">
                    <a href="https://thattreeguyts.com" style="color:#0d7030;font-weight:700;text-decoration:none;">That Tree Guy – Tree Services</a><br>
                    <a href="tel:+16477122074" style="color:#0d7030;text-decoration:none;">647-712-2074</a> &nbsp;&bull;&nbsp;
                    <a href="mailto:Muha@Thattreeguyts.com" style="color:#0d7030;text-decoration:none;">Muha@Thattreeguyts.com</a>
                  </p>
                </td></tr>
              </table>

            </td></tr>
          </table>
        </td>
      </tr>

      <tr>
        <td style="text-align:center;padding:28px 20px 40px;font-size:10px;color:#a0aec0;letter-spacing:2px;text-transform:uppercase;">
          That Tree Guy Tree Services &bull; Licensed &amp; Insured<br>&copy; {{ date('Y') }} All Rights Reserved
          @if(!empty($unsubscribe_url))
          <div style="margin-top:14px;font-size:11px;letter-spacing:0;text-transform:none;color:#a0aec0;line-height:1.6;">
            You received this email because your business contact details are published on your website.<br>
            66 Minnewawa Rd, Mississauga, ON L5G 1C7 Canada &bull;
            <a href="{{ $unsubscribe_url }}" style="color:#718096;text-decoration:underline;">Unsubscribe</a>
          </div>
          @endif
        </td>
      </tr>

    </table>
  </td></tr>
</table>
</body>
</html>
