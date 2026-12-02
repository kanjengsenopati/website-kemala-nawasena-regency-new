<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\VirtualTourScene;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class VirtualTourController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'data' => VirtualTourScene::query()
                ->with('unitType:id,name,slug')
                ->ordered()
                ->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'unit_type_id' => ['nullable', 'integer', 'exists:unit_types,id'],
            'room_code' => ['required', 'string', 'max:10'],
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'panorama_image' => ['required', 'string', 'max:500'],
            'hotspot_label' => ['nullable', 'string', 'max:255'],
            'hotspot_target_code' => ['nullable', 'string', 'max:10'],
            'hotspot_yaw' => ['nullable', 'numeric'],
            'hotspot_pitch' => ['nullable', 'numeric'],
            'floorplan_x' => ['nullable', 'integer', 'min:0', 'max:100'],
            'floorplan_y' => ['nullable', 'integer', 'min:0', 'max:100'],
            'sort_order' => ['nullable', 'integer'],
            'is_published' => ['nullable', 'boolean'],
        ]);

        $scene = VirtualTourScene::create($data);

        return response()->json([
            'message' => 'Ruangan Tur 360° berhasil ditambahkan.',
            'data' => $scene->load('unitType:id,name,slug'),
        ], 201);
    }

    public function update(Request $request, VirtualTourScene $virtualTour): JsonResponse
    {
        $data = $request->validate([
            'unit_type_id' => ['nullable', 'integer', 'exists:unit_types,id'],
            'room_code' => ['sometimes', 'required', 'string', 'max:10'],
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'panorama_image' => ['sometimes', 'required', 'string', 'max:500'],
            'hotspot_label' => ['nullable', 'string', 'max:255'],
            'hotspot_target_code' => ['nullable', 'string', 'max:10'],
            'hotspot_yaw' => ['nullable', 'numeric'],
            'hotspot_pitch' => ['nullable', 'numeric'],
            'floorplan_x' => ['nullable', 'integer', 'min:0', 'max:100'],
            'floorplan_y' => ['nullable', 'integer', 'min:0', 'max:100'],
            'sort_order' => ['nullable', 'integer'],
            'is_published' => ['nullable', 'boolean'],
        ]);

        $virtualTour->update($data);

        return response()->json([
            'message' => 'Ruangan Tur 360° berhasil diperbarui.',
            'data' => $virtualTour->fresh()->load('unitType:id,name,slug'),
        ]);
    }

    public function destroy(VirtualTourScene $virtualTour): JsonResponse
    {
        $virtualTour->delete();

        return response()->json([
            'message' => 'Ruangan Tur 360° berhasil dihapus.',
        ]);
    }
}
