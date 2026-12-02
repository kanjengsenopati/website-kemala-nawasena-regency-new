<?php

namespace App\Http\Controllers\Api\V1\Public;

use App\Http\Controllers\Controller;
use App\Models\Award;
use App\Models\Milestone;
use App\Models\Testimonial;
use Illuminate\Http\JsonResponse;

class TrackRecordController extends Controller
{
    public function __invoke(): JsonResponse
    {
        return response()->json([
            'milestones' => Milestone::query()->published()->ordered()->get(),
            'awards' => Award::query()->published()->ordered()->get(),
            'testimonials' => Testimonial::query()->published()->ordered()->get(),
        ]);
    }
}
