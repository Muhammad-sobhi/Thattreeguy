<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\MarketingSuppression;
use App\Models\ProspectEmail;

class UnsubscribeController extends Controller
{
    /** Confirmation page, so link scanners that open URLs don't unsubscribe people by accident. */
    public function show(string $token)
    {
        $email = ProspectEmail::where('unsubscribe_token', $token)->first();

        return response()->view('marketing.unsubscribe', [
            'email' => $email?->email,
            'done'  => $email && MarketingSuppression::where('email', $email->email)->exists(),
            'token' => $token,
        ], $email ? 200 : 404);
    }

    /** Button on the page, and Gmail/Outlook one-click unsubscribe (RFC 8058). */
    public function store(string $token)
    {
        $email = ProspectEmail::where('unsubscribe_token', $token)->first();
        if (!$email) {
            return response()->view('marketing.unsubscribe', ['email' => null, 'done' => false, 'token' => $token], 404);
        }

        MarketingSuppression::firstOrCreate(['email' => $email->email], ['reason' => 'unsubscribed']);

        // Cancel anything still waiting to be sent to this address.
        ProspectEmail::where('email', $email->email)
            ->whereIn('status', ['draft', 'approved'])
            ->update(['status' => 'skipped', 'error' => 'Unsubscribed']);

        return response()->view('marketing.unsubscribe', ['email' => $email->email, 'done' => true, 'token' => $token]);
    }
}
