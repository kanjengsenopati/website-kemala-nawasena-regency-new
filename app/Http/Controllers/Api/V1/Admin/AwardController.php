<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreAwardRequest;
use App\Http\Requests\Admin\UpdateAwardRequest;
use App\Models\Award;
use Illuminate\Http\JsonResponse;

class AwardController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'data' => Award::query()->ordered()->get(),
        ]);
    }

    public function store(StoreAwardRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['sort_order'] = $data['sort_order'] ?? 0;
        $data['is_published'] = $data['is_published'] ?? true;

        $award = Award::create($data);

        return response()->json([
            'message' => 'Penghargaan berhasil ditambahkan.',
            'data' => $award,
        ], 201);
    }

    public function show(Award $award): JsonResponse
    {
        return response()->json([
            'data' => $award,
        ]);
    }

    public function update(UpdateAwardRequest $request, Award $award): JsonResponse
    {
        $award->update($request->validated());

        return response()->json([
            'message' => 'Penghargaan berhasil diperbarui.',
            'data' => $award->fresh(),
        ]);
    }

    public function destroy(Award $award): JsonResponse
    {
        $award->delete();

        return response()->json([
            'message' => 'Penghargaan berhasil dihapus.',
        ]);
    }
}
