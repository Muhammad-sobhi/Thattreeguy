<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\LeadController;
use App\Http\Controllers\Api\OfferController;
use App\Http\Controllers\Api\JobController;
use App\Http\Controllers\Api\JobEmployeeController;
use App\Http\Controllers\Api\InvoiceController;
use App\Http\Controllers\Api\EarningController;
use App\Http\Controllers\Api\ClientController;
use App\Http\Controllers\Api\AnalyticsController;
use App\Http\Controllers\Api\AdminUserController;
use App\Http\Controllers\Api\ExpenseController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\SettingController;
use App\Http\Controllers\Api\UserController;
use App\Http\Controllers\Api\PortfolioItemController;
use App\Http\Controllers\Api\ServiceController;
use App\Http\Controllers\Api\TestimonialController;
use App\Http\Controllers\Api\MarketingController;
use App\Http\Controllers\Api\ProspectController;
use App\Http\Controllers\Api\ProspectCampaignController;
use App\Http\Controllers\Api\UnsubscribeController;
use App\Http\Controllers\Api\EstimateController;
use App\Http\Controllers\Api\BlogPostController;
use App\Http\Middleware\IgnoreBotSubmissions;
use App\Models\BlogPost;
Route::post('/login', [AuthController::class, 'login']);
// Opened from the quote email; both only work with the signature in that link (see Offer::approvalUrl).
Route::get('/offers/{id}/approve', [OfferController::class, 'showApproval'])->name('offers.approve');
Route::post('/offers/{id}/approve', [OfferController::class, 'approve']);
Route::get('/public/landing-page', [SettingController::class, 'getLandingPageData']);

// Website forms. 'forms' keeps their count apart from the other limits below.
Route::middleware([IgnoreBotSubmissions::class, 'throttle:10,1,forms'])->group(function () {
    Route::post('/leads', [LeadController::class, 'store']);
    Route::post('/marketing/subscribe', [MarketingController::class, 'subscribe']);
});

Route::get('/settings', [SettingController::class, 'index']);
Route::get('/portfolio', [PortfolioItemController::class, 'index']);
Route::get('/services', [ServiceController::class, 'index']);

// Public testimonial routes
Route::get('/public/testimonials', [TestimonialController::class, 'getApproved']); 
Route::post('/submit-story', [TestimonialController::class, 'submitStory']);
Route::middleware('throttle:30,1')->group(function () {
    Route::get('/marketing/unsubscribe/{token}', [UnsubscribeController::class, 'show']);
    Route::post('/marketing/unsubscribe/{token}', [UnsubscribeController::class, 'store']);
});

// Public blog. The website's server makes these requests for all visitors from one IP,
// so they get their own limit instead of the 60/min per-IP one.
Route::withoutMiddleware('throttle:api')->middleware('throttle:600,1')->group(function () {
    Route::get('/public/blog', [BlogPostController::class, 'published']);
    Route::get('/public/blog/{slug}', [BlogPostController::class, 'showPublished']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/users', [UserController::class, 'index']);
    Route::post('/users', [UserController::class, 'store']);
    Route::delete('/users/{user}', [UserController::class, 'destroy']);

    Route::get('/dashboard/operations', [DashboardController::class, 'index']);

    Route::get('/analytics/stats', [AnalyticsController::class, 'dashboard']);
    Route::get('/analytics/employee/{user}', [AnalyticsController::class, 'employeePerformance']);
    Route::get('/analytics/website', [AnalyticsController::class, 'websiteStats']);
    Route::get('/leads', [LeadController::class, 'index']);
    Route::get('/leads/{lead}', [LeadController::class, 'show']);
    Route::patch('/leads/{lead}', [LeadController::class, 'update']);
    Route::delete('/leads/{lead}', [LeadController::class, 'destroy']);
    
   Route::get('/estimates', [EstimateController::class, 'index']);
   Route::get('/estimates/{estimate}', [EstimateController::class, 'show']);
   Route::post('/estimates', [EstimateController::class, 'store']);
   Route::patch('/estimates/{estimate}', [EstimateController::class, 'update']);
   Route::delete('/estimates/{estimate}', [EstimateController::class, 'destroy']);

    Route::get('/marketing/leads', [MarketingController::class, 'index']);
    Route::delete('/marketing/leads/{id}', [MarketingController::class, 'destroy']);
    Route::get('/marketing/campaigns', [MarketingController::class, 'campaigns']);
    Route::post('/marketing/send', [MarketingController::class, 'send']);
    Route::post('/marketing/upload-image', [MarketingController::class, 'uploadImage']);
    Route::delete('/marketing/campaigns/{id}', [MarketingController::class, 'deleteCampaign']);

    Route::get('/marketing/prospects', [ProspectController::class, 'index']);
    Route::get('/marketing/prospects/imports', [ProspectController::class, 'imports']);
    Route::get('/marketing/prospects/export', [ProspectController::class, 'export']);
    Route::post('/marketing/prospects/import', [ProspectController::class, 'import']);
    Route::post('/marketing/prospects/import-directory', [ProspectController::class, 'importDirectory']);
    Route::post('/marketing/prospects/imports/{id}/stop', [ProspectController::class, 'stopImport']);
    Route::post('/marketing/prospects/classify', [ProspectController::class, 'classify']);
    Route::post('/marketing/prospects/{id}/retry', [ProspectController::class, 'retry']);
    Route::delete('/marketing/prospects/{id}', [ProspectController::class, 'destroy']);

    Route::get('/marketing/outreach-campaigns', [ProspectCampaignController::class, 'index']);
    Route::post('/marketing/outreach-campaigns', [ProspectCampaignController::class, 'store']);
    Route::post('/marketing/outreach-campaigns/ai-template', [ProspectCampaignController::class, 'aiTemplate']);
    Route::get('/marketing/outreach-campaigns/{id}', [ProspectCampaignController::class, 'show']);
    Route::put('/marketing/outreach-campaigns/{id}', [ProspectCampaignController::class, 'update']);
    Route::delete('/marketing/outreach-campaigns/{id}', [ProspectCampaignController::class, 'destroy']);
    Route::post('/marketing/outreach-campaigns/{id}/test', [ProspectCampaignController::class, 'sendTest']);
    Route::post('/marketing/outreach-campaigns/{id}/approve', [ProspectCampaignController::class, 'approve']);
    Route::post('/marketing/outreach-campaigns/{id}/pause', [ProspectCampaignController::class, 'pause']);
    Route::post('/marketing/outreach-campaigns/{id}/resume', [ProspectCampaignController::class, 'resume']);
    Route::put('/marketing/outreach-emails/{id}', [ProspectCampaignController::class, 'updateEmail']);
    Route::delete('/marketing/outreach-emails/{id}', [ProspectCampaignController::class, 'destroyEmail']);
    Route::get('/marketing/outreach-emails/{id}/preview', [ProspectCampaignController::class, 'preview']);

    Route::get('/offers', [OfferController::class, 'allOffers']);
    Route::get('/offers/{offer}', [OfferController::class, 'show']);
    Route::post('/offers', [OfferController::class, 'store']);
    Route::post('/offers/{offer}/convert', [OfferController::class, 'convertToJob']);
    Route::get('/leads/{lead}/offers', [OfferController::class, 'index']);
    Route::patch('/offers/{offer}', [OfferController::class, 'update']);
    Route::delete('/offers/{offer}', [OfferController::class, 'destroy']);
    Route::post('/offers/{offer}/send-email', [OfferController::class, 'sendEmail']);
    Route::get('offers/{offer}/download-pdf', [OfferController::class, 'downloadPdf']);

    Route::get('/jobs', [JobController::class, 'index']);
    Route::get('/jobs/{id}', [JobController::class, 'show']);
    Route::post('/jobs', [JobController::class, 'store']);
    Route::put('/jobs/{job}', [JobController::class, 'update']);
    Route::post('/jobs/{job}/photos', [JobController::class, 'uploadPhotos']);
    Route::delete('/jobs/{job}', [JobController::class, 'destroy']);
    Route::post('/jobs/{job}/assign-employees', [JobEmployeeController::class, 'assign']);
    Route::post('/jobs/{job}/assign', [JobController::class, 'assignCrew']);
    Route::post('/jobs/{job}/send-confirmation', [JobController::class, 'sendConfirmation']);

    Route::get('/earnings', [EarningController::class, 'index']);
    Route::get('/me/earnings', [EarningController::class, 'myEarnings']);
    Route::post('/earnings', [EarningController::class, 'store']);
    Route::patch('/earnings/{earning}', [EarningController::class, 'update']);
    Route::delete('/earnings/{earning}', [EarningController::class, 'destroy']);

    Route::get('/invoices', [InvoiceController::class, 'index']);
    Route::get('/invoices/{invoice}/download', [InvoiceController::class, 'download']);
    Route::post('/invoices/{invoice}/send', [InvoiceController::class, 'send']);
    Route::post('/jobs/{job}/invoice', [InvoiceController::class, 'store']);
    Route::post('/invoices/{invoice}/pay', [InvoiceController::class, 'pay']);
    Route::post('/invoices/{invoice}/unpay', [InvoiceController::class, 'unpay']);
    Route::put('/invoices/{invoice}', [InvoiceController::class, 'update']);
    Route::patch('/invoices/{invoice}', [InvoiceController::class, 'update']);
    Route::delete('/invoices/{invoice}', [InvoiceController::class, 'destroy']);

    Route::get('/clients', [ClientController::class, 'index']);
    Route::get('/clients/{client}', [ClientController::class, 'show']);

    Route::post('/admins', [AdminUserController::class, 'store']);

    Route::post('/expenses', [ExpenseController::class, 'store']);
    Route::get('/expenses', [ExpenseController::class, 'index']); 
    Route::get('/jobs/{job}/expenses', [ExpenseController::class, 'getByJob']);
    Route::patch('/expenses/{expense}', [ExpenseController::class, 'update']);
    Route::delete('/expenses/{expense}', [ExpenseController::class, 'destroy']);
    Route::post('/jobs/{job}/expenses', [ExpenseController::class, 'store']);

    Route::post('/settings', [SettingController::class, 'update']);
    Route::put('/settings', [SettingController::class, 'update']);

    Route::post('services', [ServiceController::class, 'store']);
    Route::match(['post', 'put'], 'services/{service}', [ServiceController::class, 'update']);
    Route::delete('services/{service}', [ServiceController::class, 'destroy']);

    Route::post('portfolio', [PortfolioItemController::class, 'store']);
    Route::match(['post', 'put'], 'portfolio/{id}', [PortfolioItemController::class, 'update']);
    Route::delete('portfolio/{id}', [PortfolioItemController::class, 'destroy']);

    // Testimonial routes
    Route::get('/testimonials', [TestimonialController::class, 'index']);
    Route::put('/testimonials/{id}/approve', [TestimonialController::class, 'approve']);
    Route::delete('/testimonials/{id}', [TestimonialController::class, 'destroy']);
    Route::post('/jobs/{job}/send-story-request', [TestimonialController::class, 'sendRequest']);

    // Blog routes (super admin only, see BlogPostPolicy)
    Route::middleware('can:manage,' . BlogPost::class)->group(function () {
        Route::get('/blog', [BlogPostController::class, 'index']);
        Route::post('/blog', [BlogPostController::class, 'store']);
        Route::post('/blog/images', [BlogPostController::class, 'uploadImage']);
        Route::get('/blog/{post}', [BlogPostController::class, 'show']);
        Route::put('/blog/{post}', [BlogPostController::class, 'update']);
        Route::delete('/blog/{post}', [BlogPostController::class, 'destroy']);
    });
});
