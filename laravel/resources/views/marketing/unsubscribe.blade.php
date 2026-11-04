<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="robots" content="noindex">
    <title>{{ $done ? 'Unsubscribed' : 'Unsubscribe' }} – That Tree Guy</title>
    <style>
        body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background: #f7faf9; margin: 0; padding: 0; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
        .card { background: white; border-radius: 16px; box-shadow: 0 10px 40px rgba(0,0,0,0.08); padding: 50px 40px; max-width: 480px; width: 90%; text-align: center; margin: 40px auto; box-sizing: border-box; }
        .icon { width: 72px; height: 72px; background: #d1fae5; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 26px auto; font-size: 32px; color: #0d7030; }
        h1 { color: #1a202c; font-size: 24px; margin: 0 0 12px 0; }
        p { color: #718096; font-size: 15px; line-height: 1.6; margin: 0 0 28px 0; word-break: break-word; }
        button { background: #0d7030; color: #fff; border: 0; border-radius: 8px; padding: 14px 32px; font-size: 13px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; cursor: pointer; }
        button:hover { background: #0a5a26; }
        .footer { margin-top: 36px; font-size: 11px; color: #a0aec0; letter-spacing: 2px; text-transform: uppercase; }
    </style>
</head>
<body>
    <div class="card">
        @if(!$email)
            <div class="icon">?</div>
            <h1>Link not valid</h1>
            <p>This unsubscribe link is not valid. If you keep receiving emails from us, reply to any of them and we will remove you right away.</p>
        @elseif($done)
            <div class="icon">✔</div>
            <h1>You're unsubscribed</h1>
            <p><strong>{{ $email }}</strong> will not receive any more marketing emails from That Tree Guy.</p>
        @else
            <div class="icon">✉</div>
            <h1>Unsubscribe?</h1>
            <p>Stop marketing emails from That Tree Guy to <strong>{{ $email }}</strong>.</p>
            <form method="POST" action="{{ url('/api/marketing/unsubscribe/' . $token) }}">
                <button type="submit">Unsubscribe</button>
            </form>
        @endif
        <div class="footer">That Tree Guy Tree Services • Mississauga, ON</div>
    </div>
</body>
</html>
