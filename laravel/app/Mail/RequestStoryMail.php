<?php
namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Storage;

class RequestStoryMail extends Mailable
{
    use Queueable, SerializesModels;

    public $lead;
    public $url;
    public $beforePhotoPath;
    public $afterPhotoPath;

    public function __construct($lead, $token, $beforePhotoPath = null, $afterPhotoPath = null)
    {
        $this->lead            = $lead;
        $this->url             = config('app.landing_page_url') . "/share-story?token=" . $token;
        $this->beforePhotoPath = $beforePhotoPath;
        $this->afterPhotoPath  = $afterPhotoPath;
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'We would love to hear your story!',
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.request_story',
        );
    }

    public function attachments(): array
    {
        $attachments = [];

        if ($this->beforePhotoPath) {
            $fullPath = storage_path('app/public/' . $this->beforePhotoPath);
            if (file_exists($fullPath)) {
                $attachments[] = Attachment::fromPath($fullPath)
                    ->as('Before_Photo.jpg')
                    ->withMime('image/jpeg');
            }
        }

        if ($this->afterPhotoPath) {
            $fullPath = storage_path('app/public/' . $this->afterPhotoPath);
            if (file_exists($fullPath)) {
                $attachments[] = Attachment::fromPath($fullPath)
                    ->as('After_Photo.jpg')
                    ->withMime('image/jpeg');
            }
        }

        return $attachments;
    }
}
