<?php

namespace App\Services\Outreach;

use App\Models\ProspectEmail;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Cache\Lock;
use Illuminate\Contracts\Mail\Mailer;
use Illuminate\Mail\Message;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Mail;
use RuntimeException;

/**
 * Sends prospect emails from the configured outreach mailboxes while keeping
 * each mailbox inside its daily limit, minimum gap and business-hours window.
 */
class OutreachSender
{
    /** @return array<int, array> */
    public function mailboxes(): array
    {
        $mailboxes = config('outreach.mailboxes', []);

        if (!$mailboxes && $this->usesLocalFallback()) {
            return [['name' => 'local-log', 'default' => true]];
        }

        return $mailboxes;
    }

    public function isConfigured(): bool
    {
        return $this->mailboxes() !== [];
    }

    public function dailyCapacity(): int
    {
        return count($this->mailboxes()) * $this->dailyLimit();
    }

    /** Seconds until sending is allowed (0 = now): weekdays, business hours, recipients' timezone. */
    public function secondsUntilWindow(): int
    {
        if ($this->usesLocalFallback()) {
            return 0;
        }

        $now   = $this->now();
        $start = $now->setTimeFromTimeString(config('outreach.window_start'));
        $end   = $now->setTimeFromTimeString(config('outreach.window_end'));

        if ($this->isSendingDay($now) && $now->betweenIncluded($start, $end)) {
            return 0;
        }

        $next = $now->lt($start) ? $start : $start->addDay();
        while (!$this->isSendingDay($next)) {
            $next = $next->addDay();
        }

        return max(60, $now->diffInSeconds($next, true));
    }

    /**
     * Lock and return a mailbox that may send right now, least-used first.
     *
     * @return array{0: array, 1: Lock}|null
     */
    public function acquireMailbox(): ?array
    {
        $mailboxes = $this->mailboxes();
        usort($mailboxes, fn ($a, $b) => $this->sentToday($a['name']) <=> $this->sentToday($b['name']));

        foreach ($mailboxes as $mailbox) {
            $lock = Cache::lock('outreach-mailbox:' . $mailbox['name'], 120);
            if (!$lock->get()) {
                continue;
            }
            if ($this->hasCapacity($mailbox['name'])) {
                return [$mailbox, $lock];
            }
            $lock->release();
        }

        return null;
    }

    /** How long to wait before any mailbox can send again. */
    public function secondsUntilCapacity(): int
    {
        $waits = [];
        foreach ($this->mailboxes() as $mailbox) {
            if ($this->sentToday($mailbox['name']) >= $this->dailyLimit()) {
                $waits[] = $this->now()->diffInSeconds($this->now()->addDay()->startOfDay(), true);
                continue;
            }
            $last = ProspectEmail::where('mailbox', $mailbox['name'])->max('sent_at');
            $waits[] = $last
                ? max(15, (int) config('outreach.min_gap_seconds') - (int) CarbonImmutable::parse($last)->diffInSeconds(now(), true))
                : 15;
        }

        return $waits ? (int) min($waits) + random_int(5, 30) : 300;
    }

    public function send(ProspectEmail $email, array $mailbox, ?string $overrideRecipient = null): void
    {
        $campaign = $email->campaign;
        $unsubscribeUrl = $email->unsubscribeUrl();

        $this->mailer($mailbox)->send('emails.marketing', [
            'body'            => $email->body,
            'offer_text'      => $campaign->offer_text,
            'cta_text'        => $campaign->cta_text,
            'cta_url'         => $campaign->cta_url,
            'image_url'       => $campaign->image_url,
            'unsubscribe_url' => $unsubscribeUrl,
        ], function (Message $message) use ($email, $mailbox, $overrideRecipient, $unsubscribeUrl) {
            if (empty($mailbox['default'])) {
                $message->from($mailbox['username'], $mailbox['from_name'])
                    ->replyTo($mailbox['username'], $mailbox['from_name']);
            }
            $message->to($overrideRecipient ?? $email->email)
                ->subject(($overrideRecipient ? '[TEST] ' : '') . $email->subject);

            // Lets Gmail/Outlook show their own one-click "Unsubscribe" button.
            $headers = $message->getSymfonyMessage()->getHeaders();
            $headers->addTextHeader('List-Unsubscribe', "<{$unsubscribeUrl}>");
            $headers->addTextHeader('List-Unsubscribe-Post', 'List-Unsubscribe=One-Click');
        });
    }

    /** Send one draft to the user's own inbox to check how it looks. */
    public function sendTest(ProspectEmail $email, string $to): void
    {
        $mailbox = $this->mailboxes()[0] ?? throw new RuntimeException('No outreach mailbox is configured.');
        $this->send($email, $mailbox, $to);
    }

    public function sentToday(string $mailbox): int
    {
        return ProspectEmail::where('mailbox', $mailbox)
            ->where('sent_at', '>=', $this->now()->startOfDay()->utc())
            ->count();
    }

    private function hasCapacity(string $mailbox): bool
    {
        if ($this->sentToday($mailbox) >= $this->dailyLimit()) {
            return false;
        }
        $last = ProspectEmail::where('mailbox', $mailbox)->max('sent_at');

        return !$last || CarbonImmutable::parse($last)->diffInSeconds(now(), true) >= (int) config('outreach.min_gap_seconds');
    }

    private function mailer(array $mailbox): Mailer
    {
        if (!empty($mailbox['default'])) {
            return Mail::mailer();
        }

        return Mail::build([
            'transport' => 'smtp',
            'host'      => $mailbox['host'],
            'port'      => $mailbox['port'],
            'username'  => $mailbox['username'],
            'password'  => $mailbox['password'],
            'timeout'   => 30,
        ]);
    }

    private function dailyLimit(): int
    {
        return max(1, (int) config('outreach.daily_limit'));
    }

    private function usesLocalFallback(): bool
    {
        return !config('outreach.mailboxes')
            && config('outreach.use_default_mailer_locally')
            && app()->environment('local', 'testing');
    }

    private function isSendingDay(CarbonImmutable $day): bool
    {
        return !config('outreach.weekdays_only') || $day->isWeekday();
    }

    private function now(): CarbonImmutable
    {
        return CarbonImmutable::now(config('outreach.timezone'));
    }
}
