<?php
namespace App\Http\Controllers\Api;
use App\Http\Controllers\Controller;
use App\Models\PotentialLead;
use App\Models\MarketingCampaign;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;

class MarketingController extends Controller
{
    public function subscribe(Request $request)
    {
        $validated = $request->validate([
            'email' => 'required|email',
            'phone' => 'nullable|string|max:20',
        ]);
        PotentialLead::updateOrCreate(
            ['email' => $validated['email']],
            // The footer form has no phone field; keep the number saved earlier.
            array_filter(['phone' => $validated['phone'] ?? null])
        );
        return response()->json(['message' => 'Subscribed successfully!'], 201);
    }

    public function index()
    {
        return response()->json(PotentialLead::latest()->get());
    }

    public function destroy($id)
    {
        PotentialLead::findOrFail($id)->delete();
        return response()->json(['message' => 'Lead removed']);
    }

    public function campaigns()
    {
        return response()->json(MarketingCampaign::latest()->get());
    }

    public function uploadImage(Request $request)
    {
        $request->validate([
            'image' => 'required|image|max:5120',
        ]);
        $path = $request->file('image')->store('marketing', 'public');
        return response()->json([
            'url' => url(Storage::url($path)),
        ]);
    }

    public function send(Request $request)
    {
        $validated = $request->validate([
            'lead_ids'   => 'required|array|min:1',
            'lead_ids.*' => 'exists:potential_leads,id',
            'subject'    => 'required|string',
            'body'       => 'required|string',
            'offer_text' => 'nullable|string',
            'cta_text'   => 'nullable|string',
            'cta_url'    => 'nullable|string',
            'image_url'  => 'nullable|string',
        ]);

        $leads     = PotentialLead::whereIn('id', $validated['lead_ids'])->get();
        $subject   = $validated['subject'];
        $body      = $validated['body'];
        $offerText = $validated['offer_text'] ?? null;
        $ctaText   = $validated['cta_text'] ?? 'Call Us';
        $ctaUrl    = $validated['cta_url'] ?? 'tel:+16477122074';
        $imageUrl  = $validated['image_url'] ?? null;

        foreach ($leads as $lead) {
            Mail::send('emails.marketing', [
                'body'       => $body,
                'offer_text' => $offerText,
                'cta_text'   => $ctaText,
                'cta_url'    => $ctaUrl,
                'image_url'  => $imageUrl,
            ], function ($message) use ($lead, $subject) {
                $message->to($lead->email)->subject($subject);
            });
            $lead->update(['last_emailed_at' => now()]);
        }

        MarketingCampaign::create([
            'subject'          => $subject,
            'body'             => $body,
            'offer_text'       => $offerText,
            'cta_text'         => $ctaText,
            'cta_url'          => $ctaUrl,
            'image_url'        => $imageUrl,
            'recipients_count' => $leads->count(),
            'sent_at'          => now(),
        ]);

        return response()->json(['message' => "Email sent to {$leads->count()} subscribers."]);
    }
public function deleteCampaign($id)
{
    \App\Models\MarketingCampaign::findOrFail($id)->delete();
    return response()->json(['message' => 'Campaign deleted']);
}
}
