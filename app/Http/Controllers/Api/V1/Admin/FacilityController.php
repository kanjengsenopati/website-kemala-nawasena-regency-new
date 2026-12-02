<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreFacilityRequest;
use App\Http\Requests\Admin\UpdateFacilityRequest;
use App\Models\Facility;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Str;

class FacilityController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'data' => Facility::query()->ordered()->get(),
        ]);
    }

    public function store(StoreFacilityRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['slug'] = $this->resolveUniqueSlug($data['slug'] ?? null, $data['name']);
        $data['is_featured'] = $data['is_featured'] ?? false;
        $data['sort_order'] = $data['sort_order'] ?? 0;
        $data['is_published'] = $data['is_published'] ?? true;

        $facility = Facility::create($data);

        return response()->json([
            'message' => 'Fasilitas berhasil ditambahkan.',
            'data' => $facility,
        ], 201);
    }

    public function show(Facility $facility): JsonResponse
    {
        return response()->json([
            'data' => $facility,
        ]);
    }

    public function update(UpdateFacilityRequest $request, Facility $facility): JsonResponse
    {
        $data = $request->validated();

        if (array_key_exists('slug', $data) && empty($data['slug'])) {
            unset($data['slug']);
        }

        $facility->update($data);

        return response()->json([
            'message' => 'Fasilitas berhasil diperbarui.',
            'data' => $facility->fresh(),
        ]);
    }

    public function destroy(Facility $facility): JsonResponse
    {
        $facility->delete();

        return response()->json([
            'message' => 'Fasilitas berhasil dihapus.',
        ]);
    }

    private function resolveUniqueSlug(?string $requestedSlug, string $name): string
    {
        $base = Str::slug($requestedSlug ?: $name) ?: 'fasilitas';
        $slug = $base;
        $suffix = 2;

        while (Facility::query()->where('slug', $slug)->exists()) {
            $slug = $base.'-'.$suffix;
            $suffix++;
        }

        return $slug;
    }
}
