<?php

use App\Http\Controllers\Api\V1\Admin\ArticleController as AdminArticleController;
use App\Http\Controllers\Api\V1\Admin\AuthController;
use App\Http\Controllers\Api\V1\Admin\AwardController as AdminAwardController;
use App\Http\Controllers\Api\V1\Admin\ClusterController as AdminClusterController;
use App\Http\Controllers\Api\V1\Admin\DashboardController;
use App\Http\Controllers\Api\V1\Admin\FacilityController as AdminFacilityController;
use App\Http\Controllers\Api\V1\Admin\FaqController as AdminFaqController;
use App\Http\Controllers\Api\V1\Admin\GalleryController as AdminGalleryController;
use App\Http\Controllers\Api\V1\Admin\InquiryController as AdminInquiryController;
use App\Http\Controllers\Api\V1\Admin\MapPointController as AdminMapPointController;
use App\Http\Controllers\Api\V1\Admin\MarketingContactController as AdminMarketingContactController;
use App\Http\Controllers\Api\V1\Admin\MediaController;
use App\Http\Controllers\Api\V1\Admin\MilestoneController as AdminMilestoneController;
use App\Http\Controllers\Api\V1\Admin\ProfileController as AdminProfileController;
use App\Http\Controllers\Api\V1\Admin\TestimonialController as AdminTestimonialController;
use App\Http\Controllers\Api\V1\Admin\UnitTypeController as AdminUnitTypeController;
use App\Http\Controllers\Api\V1\Admin\UserController as AdminUserController;
use App\Http\Controllers\Api\V1\Admin\VirtualTourController as AdminVirtualTourController;
use App\Http\Controllers\Api\V1\Public\ArticleController as PublicArticleController;
use App\Http\Controllers\Api\V1\Public\ClusterController as PublicClusterController;
use App\Http\Controllers\Api\V1\Public\FacilityController as PublicFacilityController;
use App\Http\Controllers\Api\V1\Public\FaqController as PublicFaqController;
use App\Http\Controllers\Api\V1\Public\GalleryController as PublicGalleryController;
use App\Http\Controllers\Api\V1\Public\HealthController;
use App\Http\Controllers\Api\V1\Public\HomeController;
use App\Http\Controllers\Api\V1\Public\InquiryController as PublicInquiryController;
use App\Http\Controllers\Api\V1\Public\ProfileController as PublicProfileController;
use App\Http\Controllers\Api\V1\Public\TrackRecordController;
use App\Http\Controllers\Api\V1\Public\VirtualTourController as PublicVirtualTourController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    // Public endpoints
    Route::get('/health', HealthController::class);
    Route::get('/home', HomeController::class);
    Route::get('/profile', PublicProfileController::class);
    Route::get('/clusters', [PublicClusterController::class, 'index']);
    Route::get('/clusters/{slug}', [PublicClusterController::class, 'show']);
    Route::get('/facilities', [PublicFacilityController::class, 'index']);
    Route::get('/gallery', [PublicGalleryController::class, 'index']);
    Route::get('/track-record', TrackRecordController::class);
    Route::get('/virtual-tours', [PublicVirtualTourController::class, 'index']);
    Route::get('/articles', [PublicArticleController::class, 'index']);
    Route::get('/articles/{slug}', [PublicArticleController::class, 'show']);
    Route::get('/faqs', [PublicFaqController::class, 'index']);
    Route::post('/inquiries', [PublicInquiryController::class, 'store']);

    // Admin authentication
    Route::post('/admin/login', [AuthController::class, 'login']);

    // Protected admin endpoints
    Route::prefix('admin')->middleware(['auth:sanctum', 'admin'])->group(function (): void {
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/me', [AuthController::class, 'me']);
        Route::get('/dashboard', DashboardController::class);

        Route::get('/profile', [AdminProfileController::class, 'show']);
        Route::put('/profile', [AdminProfileController::class, 'update']);

        Route::apiResource('/clusters', AdminClusterController::class);
        Route::put('/unit-types/reorder', [AdminUnitTypeController::class, 'reorder']);
        Route::apiResource('/unit-types', AdminUnitTypeController::class)->parameters([
            'unit-types' => 'unitType',
        ]);
        Route::apiResource('/facilities', AdminFacilityController::class);
        Route::apiResource('/gallery', AdminGalleryController::class)->parameters([
            'gallery' => 'galleryItem',
        ]);
        Route::apiResource('/milestones', AdminMilestoneController::class);
        Route::apiResource('/awards', AdminAwardController::class);
        Route::apiResource('/testimonials', AdminTestimonialController::class);
        Route::apiResource('/virtual-tours', AdminVirtualTourController::class)->parameters([
            'virtual-tours' => 'virtualTour',
        ]);
        Route::apiResource('/articles', AdminArticleController::class);
        Route::apiResource('/faqs', AdminFaqController::class);
        Route::apiResource('/marketing-contacts', AdminMarketingContactController::class)->parameters([
            'marketing-contacts' => 'marketingContact',
        ]);
        Route::apiResource('/map-points', AdminMapPointController::class)->parameters([
            'map-points' => 'mapPoint',
        ]);
        Route::apiResource('/users', AdminUserController::class);

        Route::get('/inquiries', [AdminInquiryController::class, 'index']);
        Route::get('/inquiries/{inquiry}', [AdminInquiryController::class, 'show']);
        Route::patch('/inquiries/{inquiry}', [AdminInquiryController::class, 'update']);
        Route::delete('/inquiries/{inquiry}', [AdminInquiryController::class, 'destroy']);

        Route::post('/media/upload', [MediaController::class, 'upload']);
    });
});
