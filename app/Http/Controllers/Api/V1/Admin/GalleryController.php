<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreGalleryItemRequest;
use App\Http\Requests\Admin\UpdateGalleryItemRequest;
use App\Models\GalleryItem;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Str;

class GalleryController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'data' => GalleryItem::query()
                ->with('cluster:id,name,slug')
                ->ordered()
                ->get(),
        ]);
    }

    public function store(StoreGalleryItemRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['slug'] = $this->resolveUniqueSlug($data['slug'] ?? null, $data['title']);
        $data['is_featured'] = $data['is_featured'] ?? false;
        $data['sort_order'] = $data['sort_order'] ?? 0;
        $data['is_published'] = $data['is_published'] ?? true;

        $galleryItem = GalleryItem::create($data);
        $galleryItem->load('cluster:id,name,slug');

        return response()->json([
            'message' => 'Item galeri berhasil ditambahkan.',
            'data' => $galleryItem,
        ], 201);
    }

    public function show(GalleryItem $galleryItem): JsonResponse
    {
        $galleryItem->load('cluster:id,name,slug');

        return response()->json([
            'data' => $galleryItem,
        ]);
    }

    public function update(UpdateGalleryItemRequest $request, GalleryItem $galleryItem): JsonResponse
    {
        $data = $request->validated();

        if (array_key_exists('slug', $data) && empty($data['slug'])) {
            unset($data['slug']);
        }

        $galleryItem->update($data);

        return response()->json([
            'message' => 'Item galeri berhasil diperbarui.',
            'data' => $galleryItem->fresh()->load('cluster:id,name,slug'),
        ]);
    }

    public function destroy(GalleryItem $galleryItem): JsonResponse
    {
        $galleryItem->delete();

        return response()->json([
            'message' => 'Item galeri berhasil dihapus.',
        ]);
    }

    private function resolveUniqueSlug(?string $requestedSlug, string $title): string
    {
        $base = Str::slug($requestedSlug ?: $title) ?: 'galeri';
        $slug = $base;
        $suffix = 2;

        while (GalleryItem::query()->where('slug', $slug)->exists()) {
            $slug = $base.'-'.$suffix;
            $suffix++;
        }

        return $slug;
    }
}
