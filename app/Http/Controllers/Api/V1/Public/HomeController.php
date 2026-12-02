<?php

namespace App\Http\Controllers\Api\V1\Public;

use App\Http\Controllers\Controller;
use App\Models\Article;
use App\Models\Award;
use App\Models\Cluster;
use App\Models\CompanyProfile;
use App\Models\Facility;
use App\Models\Faq;
use App\Models\GalleryItem;
use App\Models\MapPoint;
use App\Models\MarketingContact;
use App\Models\Milestone;
use App\Models\Testimonial;
use App\Models\VirtualTourScene;
use Illuminate\Http\JsonResponse;

class HomeController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $profile = CompanyProfile::query()->first();

        $featuredClusters = Cluster::query()
            ->published()
            ->featured()
            ->withCount(['unitTypes as unit_types_count' => fn ($q) => $q->where('is_published', true)])
            ->withMin(['unitTypes as min_price' => fn ($q) => $q->where('is_published', true)], 'price')
            ->with(['unitTypes' => fn ($q) => $q->published()->ordered()])
            ->ordered()
            ->get()
            ->each(function (Cluster $cluster): void {
                $cluster->unit_types_count = (int) ($cluster->unit_types_count ?? 0);
                $cluster->min_price = (int) ($cluster->min_price ?? $cluster->starting_price);
            });

        $featuredFacilities = Facility::query()
            ->published()
            ->featured()
            ->ordered()
            ->get();

        $featuredGallery = GalleryItem::query()
            ->published()
            ->featured()
            ->with('cluster:id,name,slug')
            ->ordered()
            ->get();

        $milestones = Milestone::query()->published()->ordered()->get();
        $awards = Award::query()->published()->ordered()->get();
        $testimonials = Testimonial::query()->published()->ordered()->get();
        $tourScenes = VirtualTourScene::query()->published()->ordered()->get();
        $articles = Article::query()->published()->ordered()->limit(6)->get();
        $faqs = Faq::query()->published()->ordered()->get();
        $marketingContacts = MarketingContact::query()->active()->ordered()->get();
        $mapPoints = MapPoint::query()->published()->ordered()->get();
        $allGallery = GalleryItem::query()->published()->with('cluster:id,name,slug')->ordered()->get();

        return response()->json([
            'profile' => $profile,
            'featured_clusters' => $featuredClusters,
            'featured_facilities' => $featuredFacilities,
            'featured_gallery' => $featuredGallery,
            'gallery_items' => $allGallery,
            'milestones' => $milestones,
            'awards' => $awards,
            'testimonials' => $testimonials,
            'tour_scenes' => $tourScenes,
            'articles' => $articles,
            'faqs' => $faqs,
            'marketing_contacts' => $marketingContacts,
            'map_points' => $mapPoints,
        ]);
    }
}
