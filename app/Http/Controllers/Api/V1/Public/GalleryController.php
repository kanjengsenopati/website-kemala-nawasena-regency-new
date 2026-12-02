<?php

namespace App\Http\Controllers\Api\V1\Public;

use App\Http\Controllers\Controller;
use App\Models\GalleryItem;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class GalleryController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = GalleryItem::query()
            ->published()
            ->with('cluster:id,name,slug')
            ->ordered();

        $category = $request->query('category');
        if (is_string($category) && $category !== '' && $category !== 'all') {
            $query->where('category', $category);
        }

        $clusterId = $request->query('cluster_id');
        if ($clusterId !== null && $clusterId !== '' && is_numeric($clusterId)) {
            $query->where('cluster_id', (int) $clusterId);
        }

        return response()->json([
            'data' => $query->get(),
        ]);
    }
}
