<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreClusterRequest;
use App\Http\Requests\Admin\UpdateClusterRequest;
use App\Models\Cluster;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Str;

class ClusterController extends Controller
{
    public function index(): JsonResponse
    {
        $clusters = Cluster::query()
            ->withCount('unitTypes')
            ->withMin('unitTypes as min_price', 'price')
            ->ordered()
            ->get()
            ->each(function (Cluster $cluster): void {
                $cluster->unit_types_count = (int) ($cluster->unit_types_count ?? 0);
                $cluster->min_price = (int) ($cluster->min_price ?? $cluster->starting_price);
            });

        return response()->json([
            'data' => $clusters,
        ]);
    }

    public function store(StoreClusterRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['slug'] = $this->resolveUniqueSlug($data['slug'] ?? null, $data['name']);
        $data['is_featured'] = $data['is_featured'] ?? false;
        $data['sort_order'] = $data['sort_order'] ?? 0;
        $data['is_published'] = $data['is_published'] ?? true;

        $cluster = Cluster::create($data);
        $cluster->unit_types_count = 0;
        $cluster->min_price = (int) $cluster->starting_price;

        return response()->json([
            'message' => 'Klaster berhasil ditambahkan.',
            'data' => $cluster,
        ], 201);
    }

    public function show(Cluster $cluster): JsonResponse
    {
        $cluster->loadCount('unitTypes')
            ->load([
                'unitTypes' => fn ($q) => $q->ordered(),
                'galleryItems' => fn ($q) => $q->ordered(),
            ]);

        return response()->json([
            'data' => $cluster,
        ]);
    }

    public function update(UpdateClusterRequest $request, Cluster $cluster): JsonResponse
    {
        $data = $request->validated();

        if (array_key_exists('slug', $data) && empty($data['slug'])) {
            unset($data['slug']);
        }

        $cluster->update($data);

        return response()->json([
            'message' => 'Klaster berhasil diperbarui.',
            'data' => $cluster->fresh()->loadCount('unitTypes'),
        ]);
    }

    public function destroy(Cluster $cluster): JsonResponse
    {
        $cluster->delete();

        return response()->json([
            'message' => 'Klaster berhasil dihapus.',
        ]);
    }

    private function resolveUniqueSlug(?string $requestedSlug, string $name): string
    {
        $base = Str::slug($requestedSlug ?: $name) ?: 'klaster';
        $slug = $base;
        $suffix = 2;

        while (Cluster::query()->where('slug', $slug)->exists()) {
            $slug = $base.'-'.$suffix;
            $suffix++;
        }

        return $slug;
    }
}
