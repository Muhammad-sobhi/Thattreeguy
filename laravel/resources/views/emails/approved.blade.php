<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="robots" content="noindex">
    <title>Your Quote – That Tree Guy</title>
    <style>
        body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background: #f7faf9; margin: 0; padding: 0; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
        .card { background: white; border-radius: 16px; box-shadow: 0 10px 40px rgba(0,0,0,0.08); padding: 60px 50px; max-width: 500px; width: 90%; text-align: center; margin: 40px auto; }
        .icon { width: 80px; height: 80px; background: #d1fae5; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 30px auto; font-size: 36px; }
        h1 { color: #4F5D24; font-size: 28px; margin: 0 0 15px 0; }
        p { color: #718096; font-size: 16px; line-height: 1.6; margin: 0 0 30px 0; }
        .badge { display: inline-block; padding: 8px 20px; background: #d1fae5; color: #065f46; border-radius: 50px; font-size: 13px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; }
        .button { display: inline-block; background: #0d7030; color: #fff; border: 0; border-radius: 8px; padding: 14px 32px; font-size: 13px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; text-decoration: none; cursor: pointer; }
        .button:hover { background: #0a5a26; }
        .footer { margin-top: 40px; font-size: 11px; color: #a0aec0; letter-spacing: 2px; text-transform: uppercase; }
    </style>
</head>
<body>
    <div class="card">
        @if(!$offer)
            <div class="icon">?</div>
            <h1>Link not valid</h1>
            <p>This link can no longer be used to accept a quote. Contact us and we will confirm your quote right away.</p>
            <a class="button" href="mailto:{{ $email }}?subject=I%20want%20to%20accept%20my%20quote">Contact Us</a>
        @elseif($offer->status === 'accepted')
            <div class="icon">✔</div>
            <h1>Quote Accepted!</h1>
            <p>Thank you! Your quote has been accepted. We will contact you shortly to schedule your service.</p>
            <div class="badge">✓ Confirmed</div>
        @else
            <div class="icon">✎</div>
            <h1>Accept this quote?</h1>
            <p>Quote <strong>#{{ $offer->quote_number }}</strong> for <strong>${{ number_format($offer->total, 2) }}</strong>, not including HST / GST.</p>
            <form method="POST" action="{{ $offer->approvalUrl() }}">
                <button class="button" type="submit">Accept Quote</button>
            </form>
        @endif
        <div class="footer">That Tree Guy Tree Services • Licensed & Insured</div>
    </div>
</body>
</html>