<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreMilestoneRequest;
use App\Http\Requests\Admin\UpdateMilestoneRequest;
use App\Models\Milestone;
use Illuminate\Http\JsonResponse;

class MilestoneController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'data' => Milestone::query()->ordered()->get(),
        ]);
    }

    public function store(StoreMilestoneRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['sort_order'] = $data['sort_order'] ?? 0;
        $data['is_published'] = $data['is_published'] ?? true;

        $milestone = Milestone::create($data);

        return response()->json([
            'message' => 'Milestone berhasil ditambahkan.',
            'data' => $milestone,
        ], 201);
    }

    public function show(Milestone $milestone): JsonResponse
    {
        return response()->json([
            'data' => $milestone,
        ]);
    }

    public function update(UpdateMilestoneRequest $request, Milestone $milestone): JsonResponse
    {
        $milestone->update($request->validated());

        return response()->json([
            'message' => 'Milestone berhasil diperbarui.',
            'data' => $milestone->fresh(),
        ]);
    }

    public function destroy(Milestone $milestone): JsonResponse
    {
        $milestone->delete();

        return response()->json([
            'message' => 'Milestone berhasil dihapus.',
        ]);
    }
}
