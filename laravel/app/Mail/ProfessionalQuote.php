<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

class ProfessionalQuote extends Mailable
{
    use Queueable, SerializesModels;

    public $offer;
    public $settings;
    protected $pdfContent;

    public function __construct($offer, $settings, $pdfContent = null)
    {
        $this->offer = $offer;
        $this->settings = $settings;
        $this->pdfContent = $pdfContent;
    }

    public function build()
    {
        $nameSetting = $this->settings->firstWhere('key', 'project_name');
        $appName = $nameSetting ? $nameSetting->value : config('app.name');

        $mail = $this->subject("Quote #{$this->offer->quote_number} from {$appName}")
                     ->view('emails.quote');

        if ($this->pdfContent) {
            $mail->attachData(
                $this->pdfContent,
                "Quote_{$this->offer->quote_number}.pdf",
                ['mime' => 'application/pdf']
            );
        }

        return $mail;
    }
}