<?php

namespace App\Http\Controllers\Api\V1\Public;

use App\Http\Controllers\Controller;
use App\Models\VirtualTourScene;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class VirtualTourController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = VirtualTourScene::query()
            ->published()
            ->with('unitType:id,name,slug,cluster_id')
            ->ordered();

        if ($request->filled('unit_type_id')) {
            $unitId = (int) $request->query('unit_type_id');
            $specific = (clone $query)->where('unit_type_id', $unitId)->get();
            if ($specific->isNotEmpty()) {
                return response()->json(['data' => $specific]);
            }
        }

        return response()->json([
            'data' => $query->get(),
        ]);
    }
}
