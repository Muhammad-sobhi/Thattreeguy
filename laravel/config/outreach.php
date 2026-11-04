<?php

/*
|--------------------------------------------------------------------------
| Prospect outreach sending
|--------------------------------------------------------------------------
|
| Emails to prospects go out from dedicated mailboxes (for example Google
| Workspace accounts on a secondary domain), never from the main business
| address. Up to 5 mailboxes can be configured; sending is spread across
| them and each one respects its own daily limit.
|
| OUTREACH_MAILBOX_1_USERNAME=muha@thattreeguy.ca
| OUTREACH_MAILBOX_1_PASSWORD=app-password
| OUTREACH_MAILBOX_1_FROM_NAME="Muhammad – That Tree Guy"
| OUTREACH_MAILBOX_1_HOST=smtp.gmail.com   (default)
| OUTREACH_MAILBOX_1_PORT=587              (default)
|
*/

$mailboxes = [];
foreach (range(1, 5) as $i) {
    $username = env("OUTREACH_MAILBOX_{$i}_USERNAME");
    if (!$username) {
        continue;
    }
    $mailboxes[] = [
        'name'       => $username,
        'host'       => env("OUTREACH_MAILBOX_{$i}_HOST", 'smtp.gmail.com'),
        'port'       => (int) env("OUTREACH_MAILBOX_{$i}_PORT", 587),
        'username'   => $username,
        'password'   => env("OUTREACH_MAILBOX_{$i}_PASSWORD"),
        'from_name'  => env("OUTREACH_MAILBOX_{$i}_FROM_NAME", 'That Tree Guy'),
    ];
}

return [

    'mailboxes' => $mailboxes,

    // Per mailbox, per day. New mailboxes should start low (5–10) and grow over a few weeks.
    'daily_limit' => (int) env('OUTREACH_DAILY_LIMIT', 30),

    // Minimum pause between two emails from the same mailbox.
    'min_gap_seconds' => (int) env('OUTREACH_MIN_GAP_SECONDS', 180),

    // Only send on weekdays inside business hours of the recipients' timezone.
    'timezone'     => env('OUTREACH_TIMEZONE', 'America/Toronto'),
    'window_start' => env('OUTREACH_WINDOW_START', '09:00'),
    'window_end'   => env('OUTREACH_WINDOW_END', '17:00'),
    'weekdays_only' => (bool) env('OUTREACH_WEEKDAYS_ONLY', true),

    // Local development only: with no mailbox configured, use the default
    // mailer (MAIL_MAILER=log writes emails to storage/logs) and skip the time window.
    'use_default_mailer_locally' => (bool) env('OUTREACH_USE_DEFAULT_MAILER_LOCALLY', true),

];
