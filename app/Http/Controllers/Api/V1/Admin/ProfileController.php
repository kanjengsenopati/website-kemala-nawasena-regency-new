<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateProfileRequest;
use App\Models\CompanyProfile;
use Illuminate\Http\JsonResponse;

class ProfileController extends Controller
{
    public function show(): JsonResponse
    {
        $profile = CompanyProfile::query()->firstOrFail();

        return response()->json([
            'data' => $profile,
        ]);
    }

    public function update(UpdateProfileRequest $request): JsonResponse
    {
        $profile = CompanyProfile::query()->firstOrFail();
        $profile->update($request->validated());

        return response()->json([
            'message' => 'Profil perusahaan berhasil diperbarui.',
            'data' => $profile->fresh(),
        ]);
    }
}
