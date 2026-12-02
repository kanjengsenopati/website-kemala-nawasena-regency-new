<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\MapPoint;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MapPointController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'data' => MapPoint::query()->ordered()->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:180'],
            'map_layer' => ['required', 'in:access,masterplan'],
            'category' => ['required', 'string', 'max:60'],
            'distance_label' => ['nullable', 'string', 'max:120'],
            'description' => ['nullable', 'string'],
            'x_percent' => ['required', 'integer', 'min:5', 'max:95'],
            'y_percent' => ['required', 'integer', 'min:5', 'max:95'],
            'sort_order' => ['nullable', 'integer'],
            'is_published' => ['nullable', 'boolean'],
        ]);

        $point = MapPoint::create($data);

        return response()->json([
            'message' => 'Titik peta berhasil ditambahkan.',
            'data' => $point,
        ], 201);
    }

    public function update(Request $request, MapPoint $mapPoint): JsonResponse
    {
        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:180'],
            'map_layer' => ['sometimes', 'required', 'in:access,masterplan'],
            'category' => ['sometimes', 'required', 'string', 'max:60'],
            'distance_label' => ['nullable', 'string', 'max:120'],
            'description' => ['nullable', 'string'],
            'x_percent' => ['sometimes', 'integer', 'min:5', 'max:95'],
            'y_percent' => ['sometimes', 'integer', 'min:5', 'max:95'],
            'sort_order' => ['nullable', 'integer'],
            'is_published' => ['nullable', 'boolean'],
        ]);

        $mapPoint->update($data);

        return response()->json([
            'message' => 'Titik peta berhasil diperbarui.',
            'data' => $mapPoint->fresh(),
        ]);
    }

    public function destroy(MapPoint $mapPoint): JsonResponse
    {
        $mapPoint->delete();

        return response()->json([
            'message' => 'Titik peta berhasil dihapus.',
        ]);
    }
}
