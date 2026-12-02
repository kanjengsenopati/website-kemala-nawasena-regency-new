<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UploadMediaRequest;
use Illuminate\Http\JsonResponse;

class MediaController extends Controller
{
    public function upload(UploadMediaRequest $request): JsonResponse
    {
        $path = $request->file('file')->store('uploads/'.now()->format('Y/m'), 'public');

        return response()->json([
            'path' => $path,
            'url' => '/media/'.$path,
        ], 201);
    }
}
