<?php

namespace App\Http\Controllers\Api\V1\Public;

use App\Http\Controllers\Controller;
use App\Models\Cluster;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ClusterController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Cluster::query()
            ->published()
            ->withCount(['unitTypes as unit_types_count' => fn ($q) => $q->where('is_published', true)])
            ->withMin(['unitTypes as min_price' => fn ($q) => $q->where('is_published', true)], 'price')
            ->ordered();

        $status = $request->query('status');
        if (is_string($status) && $status !== '' && $status !== 'all') {
            $query->where('status', $status);
        }

        if ($request->has('featured') && $request->query('featured') !== '') {
            $featured = filter_var($request->query('featured'), FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
            if ($featured !== null) {
                $query->where('is_featured', $featured);
            }
        }

        $bedrooms = $request->query('bedrooms');
        if ($bedrooms !== null && $bedrooms !== '' && is_numeric($bedrooms) && (int) $bedrooms > 0) {
            $minBedrooms = (int) $bedrooms;
            $query->whereHas('unitTypes', function ($q) use ($minBedrooms): void {
                $q->where('is_published', true)
                    ->where('bedrooms', '>=', $minBedrooms);
            });
        }

        $maxPrice = $request->query('max_price');
        if ($maxPrice !== null && $maxPrice !== '' && is_numeric($maxPrice) && (int) $maxPrice > 0) {
            $ceiling = (int) $maxPrice;
            $query->where(function ($q) use ($ceiling): void {
                $q->where('starting_price', '<=', $ceiling)
                    ->orWhereHas('unitTypes', function ($uq) use ($ceiling): void {
                        $uq->where('is_published', true)
                            ->where('price', '<=', $ceiling);
                    });
            });
        }

        $clusters = $query->get()->each(function (Cluster $cluster): void {
            $cluster->unit_types_count = (int) ($cluster->unit_types_count ?? 0);
            $cluster->min_price = (int) ($cluster->min_price ?? $cluster->starting_price);
        });

        return response()->json([
            'data' => $clusters,
        ]);
    }

    public function show(string $slug): JsonResponse
    {
        $cluster = Cluster::query()
            ->published()
            ->where('slug', $slug)
            ->withCount(['unitTypes as unit_types_count' => fn ($q) => $q->where('is_published', true)])
            ->withMin(['unitTypes as min_price' => fn ($q) => $q->where('is_published', true)], 'price')
            ->with([
                'unitTypes' => fn ($q) => $q->published()->ordered(),
                'galleryItems' => fn ($q) => $q->published()->ordered(),
            ])
            ->first();

        if (! $cluster) {
            return response()->json([
                'message' => 'Klaster tidak ditemukan.',
            ], 404);
        }

        $cluster->unit_types_count = (int) ($cluster->unit_types_count ?? 0);
        $cluster->min_price = (int) ($cluster->min_price ?? $cluster->starting_price);

        return response()->json([
            'data' => $cluster,
        ]);
    }
}
