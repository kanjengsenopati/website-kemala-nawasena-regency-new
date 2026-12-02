<?php

namespace App\Http\Controllers\Api\V1\Public;

use App\Http\Controllers\Controller;
use App\Models\CompanyProfile;
use Illuminate\Http\JsonResponse;

class ProfileController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $profile = CompanyProfile::query()->firstOrFail();

        return response()->json([
            'data' => $profile,
        ]);
    }
}
