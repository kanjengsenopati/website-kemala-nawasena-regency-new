<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateInquiryRequest;
use App\Models\Inquiry;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InquiryController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Inquiry::query()
            ->with(['cluster:id,name,slug', 'unitType:id,name,slug'])
            ->latest();

        $status = $request->query('status');
        if (is_string($status) && $status !== '' && $status !== 'all') {
            $query->where('status', $status);
        }

        return response()->json([
            'data' => $query->get(),
        ]);
    }

    public function show(Inquiry $inquiry): JsonResponse
    {
        $inquiry->load(['cluster:id,name,slug', 'unitType:id,name,slug']);

        return response()->json([
            'data' => $inquiry,
        ]);
    }

    public function update(UpdateInquiryRequest $request, Inquiry $inquiry): JsonResponse
    {
        $inquiry->update($request->validated());

        return response()->json([
            'message' => 'Status pesan prospek berhasil diperbarui.',
            'data' => $inquiry->fresh()->load(['cluster:id,name,slug', 'unitType:id,name,slug']),
        ]);
    }

    public function destroy(Inquiry $inquiry): JsonResponse
    {
        $inquiry->delete();

        return response()->json([
            'message' => 'Pesan prospek berhasil dihapus.',
        ]);
    }
}
