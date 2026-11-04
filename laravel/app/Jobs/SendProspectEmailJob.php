<?php

namespace App\Jobs;

use App\Models\MarketingSuppression;
use App\Models\ProspectEmail;
use App\Services\Outreach\OutreachSender;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Symfony\Component\Mailer\Exception\UnexpectedResponseException;
use Throwable;

/**
 * Sends one approved prospect email. If no mailbox may send right now
 * (outside business hours, daily limit reached, or too soon after the last
 * email) the job puts itself back on the queue for later.
 */
class SendProspectEmailJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $maxExceptions = 3;
    public int $timeout = 60;

    public function __construct(public int $prospectEmailId) {}

    public function retryUntil(): \DateTime
    {
        return now()->addDays(30);
    }

    public function backoff(): int
    {
        return 300;
    }

    public function handle(OutreachSender $sender): void
    {
        $email = ProspectEmail::with('campaign', 'prospect')->find($this->prospectEmailId);
        if (!$email || $email->status !== 'approved') {
            return;
        }

        if ($email->campaign->status === 'paused') {
            $this->release(900);
            return;
        }

        if (MarketingSuppression::where('email', $email->email)->exists()) {
            $this->finish($email, 'skipped', 'Unsubscribed before sending');
            return;
        }

        if (($wait = $sender->secondsUntilWindow()) > 0) {
            $this->release($wait + random_int(0, 600));
            return;
        }

        $acquired = $sender->acquireMailbox();
        if (!$acquired) {
            $this->release($sender->secondsUntilCapacity());
            return;
        }

        [$mailbox, $lock] = $acquired;
        try {
            $sender->send($email, $mailbox);
            $email->mailbox = $mailbox['name'];
            $email->sent_at = now();
            $this->finish($email, 'sent');
            $email->prospect?->update(['last_contacted_at' => now()]);
        } catch (UnexpectedResponseException $e) {
            // 5xx = the address doesn't exist or refuses mail: never try it again.
            if ($e->getCode() >= 500) {
                MarketingSuppression::firstOrCreate(['email' => $email->email], ['reason' => 'bounced']);
                $this->finish($email, 'failed', mb_substr($e->getMessage(), 0, 255));
                return;
            }
            throw $e;
        } finally {
            $lock->release();
        }
    }

    public function failed(?Throwable $e): void
    {
        $email = ProspectEmail::with('campaign')->find($this->prospectEmailId);
        if ($email && $email->status === 'approved') {
            $this->finish($email, 'failed', mb_substr($e?->getMessage() ?? 'Sending failed', 0, 255));
        }
    }

    private function finish(ProspectEmail $email, string $status, ?string $error = null): void
    {
        $email->status = $status;
        $email->error  = $error;
        $email->save();

        $campaign = $email->campaign;
        if ($campaign && $campaign->status === 'sending' && !$campaign->emails()->where('status', 'approved')->exists()) {
            $campaign->update(['status' => 'completed']);
        }
    }
}
