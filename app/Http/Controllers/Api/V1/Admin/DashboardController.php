<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Article;
use App\Models\Award;
use App\Models\Cluster;
use App\Models\CompanyProfile;
use App\Models\Facility;
use App\Models\Faq;
use App\Models\GalleryItem;
use App\Models\Inquiry;
use App\Models\MapPoint;
use App\Models\MarketingContact;
use App\Models\Milestone;
use App\Models\Testimonial;
use App\Models\UnitType;
use App\Models\User;
use App\Models\VirtualTourScene;
use Illuminate\Http\JsonResponse;

class DashboardController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $profile = CompanyProfile::query()->first();

        $stats = [
            'clusters' => Cluster::query()->count(),
            'unit_types' => UnitType::query()->count(),
            'facilities' => Facility::query()->count(),
            'gallery_items' => GalleryItem::query()->count(),
            'milestones' => Milestone::query()->count(),
            'awards' => Award::query()->count(),
            'testimonials' => Testimonial::query()->count(),
            'virtual_tours' => VirtualTourScene::query()->count(),
            'articles' => Article::query()->count(),
            'faqs' => Faq::query()->count(),
            'users' => User::query()->count(),
            'marketing_contacts' => MarketingContact::query()->count(),
            'map_points' => MapPoint::query()->count(),
            'inquiries_total' => Inquiry::query()->count(),
            'inquiries_new' => Inquiry::query()->where('status', 'new')->count(),
            'active_theme_preset' => $profile?->active_theme_preset ?? 'limestone',
        ];

        $recentInquiries = Inquiry::query()
            ->with(['cluster:id,name,slug', 'unitType:id,name,slug'])
            ->latest()
            ->limit(10)
            ->get();

        return response()->json([
            'stats' => $stats,
            'recent_inquiries' => $recentInquiries,
        ]);
    }
}
