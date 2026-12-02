<?php

namespace App\Http\Controllers\Api\V1\Public;

use App\Http\Controllers\Controller;
use App\Models\Facility;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FacilityController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Facility::query()
            ->published()
            ->ordered();

        $category = $request->query('category');
        if (is_string($category) && $category !== '' && $category !== 'all') {
            $query->where('category', $category);
        }

        return response()->json([
            'data' => $query->get(),
        ]);
    }
}
