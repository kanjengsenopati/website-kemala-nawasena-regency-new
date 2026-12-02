<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\MarketingContact;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MarketingContactController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'data' => MarketingContact::query()->ordered()->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'role_label' => ['nullable', 'string', 'max:150'],
            'phone_display' => ['required', 'string', 'max:40'],
            'whatsapp_number' => ['required', 'string', 'max:30'],
            'avatar_url' => ['nullable', 'string', 'max:500'],
            'sort_order' => ['nullable', 'integer'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $contact = MarketingContact::create($data);

        return response()->json([
            'message' => 'Agen marketing berhasil ditambahkan.',
            'data' => $contact,
        ], 201);
    }

    public function update(Request $request, MarketingContact $marketingContact): JsonResponse
    {
        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:150'],
            'role_label' => ['nullable', 'string', 'max:150'],
            'phone_display' => ['sometimes', 'required', 'string', 'max:40'],
            'whatsapp_number' => ['sometimes', 'required', 'string', 'max:30'],
            'avatar_url' => ['nullable', 'string', 'max:500'],
            'sort_order' => ['nullable', 'integer'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $marketingContact->update($data);

        return response()->json([
            'message' => 'Agen marketing berhasil diperbarui.',
            'data' => $marketingContact->fresh(),
        ]);
    }

    public function destroy(MarketingContact $marketingContact): JsonResponse
    {
        $marketingContact->delete();

        return response()->json([
            'message' => 'Agen marketing berhasil dihapus.',
        ]);
    }
}
