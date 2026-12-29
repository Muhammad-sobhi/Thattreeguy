<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Testimonial;
use App\Models\Lead;
use App\Models\Job;
use App\Mail\RequestStoryMail;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\Mail;

class TestimonialController extends Controller
{
    public function index()
    {
        return Testimonial::with('lead')->orderBy('created_at', 'desc')->get();
    }

    public function sendRequest(Request $request, $job)
    {
        // Handle both ID and Job model
        if (is_numeric($job)) {
            $job = Job::findOrFail($job);
        }

        if (!$job->lead) {
            return response()->json(['message' => 'Job has no associated lead'], 400);
        }

        $token = Str::random(40);
        $beforePhotoPath = $job->before_photo_path;
        $afterPhotoPath = $job->after_photo_path;

        $existingTestimonial = Testimonial::where('job_id', $job->id)->first();
        if ($existingTestimonial) {
            return response()->json(['message' => 'Testimonial request already sent for this job'], 400);
        }

        Testimonial::create([
            'lead_id' => $job->lead_id,
            'job_id' => $job->id,
            'token' => $token,
            'content' => '',
            'status' => 'pending'
        ]);

        Mail::to($job->lead->email)->send(
            new RequestStoryMail($job->lead, $token, $beforePhotoPath, $afterPhotoPath)
        );

        return response()->json([
            'message' => 'Story request email sent successfully with before/after photos',
            'token' => $token
        ]);
    }

    public function submitStory(Request $request)
    {
        $request->validate([
            'token' => 'required|exists:testimonials,token',
            'content' => 'required|min:10',
            'rating' => 'required|integer|min:1|max:5',
        ]);

        $testimonial = Testimonial::where('token', $request->token)->firstOrFail();

        if ($testimonial->content !== '') {
            return response()->json([
                'message' => 'This story has already been submitted.'
            ], 400);
        }

        $testimonial->update([
            'content' => $request->content,
            'rating' => $request->rating,
            'status' => 'pending'
        ]);

        return response()->json(['message' => 'Story submitted successfully!']);
    }

    public function approve($id)
    {
        $testimonial = Testimonial::findOrFail($id);

        if (empty($testimonial->content)) {
            return response()->json([
                'message' => 'Cannot approve an empty testimonial.'
            ], 400);
        }

        $testimonial->update(['status' => 'approved']);

        return response()->json([
            'message' => 'Story approved successfully!',
            'testimonial' => $testimonial
        ]);
    }

    public function getApproved()
    {
        // Public: only what the website shows, never the customer's contact details or the job.
        return Testimonial::with('lead:id,full_name')
            ->where('status', 'approved')
            ->whereNotNull('content')
            ->latest()
            ->get(['id', 'lead_id', 'content', 'rating']);
    }

    public function destroy($id)
    {
        $testimonial = Testimonial::findOrFail($id);
        $testimonial->delete();

        return response()->json(['message' => 'Story removed']);
    }
}
