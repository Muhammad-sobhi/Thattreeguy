<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  body { font-family: Arial, sans-serif; background: #f9f9f9; margin: 0; padding: 0; }
  .container { max-width: 600px; margin: 40px auto; background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.08); }
  .header { background: #1a3d1a; color: white; padding: 40px 32px; text-align: center; }
  .header h1 { margin: 0; font-size: 26px; font-weight: 900; letter-spacing: -0.5px; }
  .header p { margin: 8px 0 0; opacity: 0.7; font-size: 13px; }
  .body { padding: 40px 32px; }
  .greeting { font-size: 18px; font-weight: 700; color: #111; margin-bottom: 16px; }
  .info-box { background: #f4f9f4; border-left: 4px solid #2d7a2d; border-radius: 8px; padding: 20px 24px; margin: 24px 0; }
  .info-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #e8f0e8; font-size: 14px; }
  .info-row:last-child { border-bottom: none; }
  .info-label { color: #666; font-weight: 600; }
  .info-value { color: #111; font-weight: 700; }
  .message { color: #444; font-size: 14px; line-height: 1.7; }
  .footer { background: #f4f4f4; padding: 24px 32px; text-align: center; font-size: 11px; color: #999; }
</style>
</head>
<body>
<div class="container">
  <div class="header">
    <h1>✅ Appointment Confirmed</h1>
    <p>That Tree Guy Tree Services</p>
  </div>
  <div class="body">
    <div class="greeting">Hi {{ $job->lead->full_name ?? 'Valued Customer' }},</div>
    <p class="message">We're confirming your upcoming service appointment. Our team will be there on time and ready to get the job done!</p>

    <div class="info-box">
      <div class="info-row">
        <span class="info-label">📅 Date</span>
        <span class="info-value">{{ \Carbon\Carbon::parse($job->scheduled_date)->format('l, F j, Y') }}</span>
      </div>
      @if($job->scheduled_time)
      <div class="info-row">
        <span class="info-label">⏰ Time</span>
        <span class="info-value">{{ \Carbon\Carbon::parse($job->scheduled_time)->format('g:i A') }}</span>
      </div>
      @endif
      @if($job->lead->address)
      <div class="info-row">
        <span class="info-label">📍 Location</span>
        <span class="info-value">{{ $job->lead->address }}</span>
      </div>
      @endif
      <div class="info-row">
        <span class="info-label">💰 Service Price</span>
        <span class="info-value">${{ number_format($job->price, 2) }}</span>
      </div>
    </div>

    <p class="message">If you have any questions or need to reschedule, please don't hesitate to contact us.</p>
    <p class="message"><strong>📞 +1 647-712-2074</strong><br><strong>✉️ Muha@Thattreeguyts.com</strong></p>
  </div>
  <div class="footer">
    <strong>That Tree Guy Tree Services</strong><br>
    Professional Tree Specialists · Licensed & Insured<br>
    © {{ date('Y') }} That Tree Guy
  </div>
</div>
</body>
</html>
