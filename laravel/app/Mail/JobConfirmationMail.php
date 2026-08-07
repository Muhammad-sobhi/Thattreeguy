<?php
namespace App\Mail;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class JobConfirmationMail extends Mailable
{
    use Queueable, SerializesModels;

    public $job;

    public function __construct($job)
    {
        $this->job = $job;
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Your Appointment is Confirmed!');
    }

    public function content(): Content
    {
        return new Content(view: 'emails.job_confirmation');
    }

    public function attachments(): array { return []; }
}
