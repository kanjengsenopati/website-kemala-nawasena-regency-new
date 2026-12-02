<?php

namespace App\Http\Controllers\Api\V1\Public;

use App\Http\Controllers\Controller;
use App\Http\Requests\Public\StoreInquiryRequest;
use App\Models\Inquiry;
use Illuminate\Http\JsonResponse;

class InquiryController extends Controller
{
    public function store(StoreInquiryRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $inquiry = Inquiry::create([
            'cluster_id' => $validated['cluster_id'] ?? null,
            'unit_type_id' => $validated['unit_type_id'] ?? null,
            'full_name' => $validated['full_name'],
            'email' => $validated['email'],
            'phone' => $validated['phone'],
            'preferred_visit_date' => $validated['preferred_visit_date'] ?? null,
            'subject' => $validated['subject'],
            'message' => $validated['message'],
            'status' => 'new',
            'admin_notes' => null,
        ]);

        $inquiry->load(['cluster:id,name,slug', 'unitType:id,name,slug']);

        return response()->json([
            'message' => 'Permintaan kunjungan & konsultasi Anda telah kami terima.',
            'data' => $inquiry,
        ], 201);
    }
}
