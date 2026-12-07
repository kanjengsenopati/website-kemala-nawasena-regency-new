<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreUnitTypeRequest;
use App\Http\Requests\Admin\UpdateUnitTypeRequest;
use App\Models\Cluster;
use App\Models\UnitType;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class UnitTypeController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = UnitType::query()
            ->with('cluster:id,name,slug')
            ->ordered();

        $clusterId = $request->query('cluster_id');
        if ($clusterId !== null && $clusterId !== '' && is_numeric($clusterId)) {
            $query->where('cluster_id', (int) $clusterId);
        }

        return response()->json([
            'data' => $query->get(),
        ]);
    }

    public function store(StoreUnitTypeRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['slug'] = $this->resolveUniqueSlug($data['slug'] ?? null, $data['name']);
        $data['type_label'] = $data['type_label'] ?? ('Tipe '.$data['land_area_sqm'].'/'.$data['building_area_sqm']);
        $data['floors'] = $data['floors'] ?? 2;
        $data['electricity_va'] = $data['electricity_va'] ?? 2200;
        $data['water_source'] = $data['water_source'] ?? 'PDAM & Sumur Bor Kawasan';
        $data['orientation'] = $data['orientation'] ?? 'Utara – Selatan';
        $data['specifications_summary'] = $data['specifications_summary'] ?? '';
        $data['finishing_materials'] = $data['finishing_materials'] ?? [];
        $data['cover_image'] = $data['cover_image'] ?? '/assets/production/type-tanaka.jpg';
        $data['floorplan_image'] = $data['floorplan_image'] ?? ($data['gallery_images'][0] ?? $data['cover_image']);
        $data['gallery_images'] = $data['gallery_images'] ?? [$data['cover_image']];
        $data['tour_rooms'] = $data['tour_rooms'] ?? [];
        $data['is_featured'] = $data['is_featured'] ?? true;
        $data['sort_order'] = $data['sort_order'] ?? 0;
        $data['is_published'] = $data['is_published'] ?? true;

        $unitType = UnitType::create($data);
        $unitType->load('cluster:id,name,slug');

        return response()->json([
            'message' => 'Tipe unit berhasil ditambahkan.',
            'data' => $unitType,
        ], 201);
    }

    public function show(UnitType $unitType): JsonResponse
    {
        $unitType->load('cluster:id,name,slug');

        return response()->json([
            'data' => $unitType,
        ]);
    }

    public function update(UpdateUnitTypeRequest $request, UnitType $unitType): JsonResponse
    {
        $data = $request->validated();

        if (array_key_exists('slug', $data) && empty($data['slug'])) {
            unset($data['slug']);
        }

        foreach (['specifications_summary', 'water_source', 'orientation', 'floorplan_image', 'cover_image'] as $stringField) {
            if (array_key_exists($stringField, $data)) {
                $data[$stringField] = $data[$stringField] ?? '';
            }
        }

        if (array_key_exists('finishing_materials', $data)) {
            $data['finishing_materials'] = $data['finishing_materials'] ?? [];
        }

        if (array_key_exists('electricity_va', $data) && $data['electricity_va'] === null) {
            unset($data['electricity_va']);
        }

        $unitType->update($data);

        return response()->json([
            'message' => 'Tipe unit berhasil diperbarui.',
            'data' => $unitType->fresh()->load('cluster:id,name,slug'),
        ]);
    }

    public function destroy(UnitType $unitType): JsonResponse
    {
        $unitType->delete();

        return response()->json([
            'message' => 'Tipe unit berhasil dihapus.',
        ]);
    }

    public function reorder(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['required', 'integer', 'distinct', 'exists:unit_types,id'],
        ]);

        $orderedIds = array_values(array_map('intval', $validated['ids']));

        DB::transaction(function () use ($orderedIds): void {
            $unitClusterMap = UnitType::query()
                ->whereIn('id', $orderedIds)
                ->pluck('cluster_id', 'id');

            $orderedClusterIds = [];
            foreach ($orderedIds as $index => $unitId) {
                UnitType::query()
                    ->where('id', $unitId)
                    ->update(['sort_order' => $index + 1]);

                $clusterId = $unitClusterMap->get($unitId);
                if ($clusterId !== null && ! in_array((int) $clusterId, $orderedClusterIds, true)) {
                    $orderedClusterIds[] = (int) $clusterId;
                }
            }

            // Sinkronkan urutan klaster agar urutan kartu & tab Tur 360° di Beranda publik ikut berubah
            foreach ($orderedClusterIds as $cIndex => $clusterId) {
                Cluster::query()
                    ->where('id', $clusterId)
                    ->update(['sort_order' => $cIndex + 1]);
            }

            if (count($orderedClusterIds) > 0) {
                $remainingClusters = Cluster::query()
                    ->whereNotIn('id', $orderedClusterIds)
                    ->ordered()
                    ->pluck('id');

                $offset = count($orderedClusterIds);
                foreach ($remainingClusters as $rIndex => $clusterId) {
                    Cluster::query()
                        ->where('id', $clusterId)
                        ->update(['sort_order' => $offset + $rIndex + 1]);
                }
            }
        });

        return response()->json([
            'message' => 'Urutan unit berhasil diperbarui.',
            'data' => UnitType::query()
                ->with('cluster:id,name,slug')
                ->ordered()
                ->get(),
        ]);
    }

    private function resolveUniqueSlug(?string $requestedSlug, string $name): string
    {
        $base = Str::slug($requestedSlug ?: $name) ?: 'unit-type';
        $slug = $base;
        $suffix = 2;

        while (UnitType::query()->where('slug', $slug)->exists()) {
            $slug = $base.'-'.$suffix;
            $suffix++;
        }

        return $slug;
    }
}
