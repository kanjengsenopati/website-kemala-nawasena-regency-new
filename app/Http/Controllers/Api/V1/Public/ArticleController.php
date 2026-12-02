<?php

namespace App\Http\Controllers\Api\V1\Public;

use App\Http\Controllers\Controller;
use App\Models\Article;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ArticleController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Article::query()->published()->ordered();

        $category = $request->query('category');
        if (is_string($category) && $category !== '' && $category !== 'all') {
            $query->where('category', $category);
        }

        $q = $request->query('q');
        if (is_string($q) && trim($q) !== '') {
            $term = '%'.trim($q).'%';
            $query->where(function ($sub) use ($term): void {
                $sub->where('title', 'like', $term)
                    ->orWhere('excerpt', 'like', $term)
                    ->orWhere('category', 'like', $term);
            });
        }

        return response()->json([
            'data' => $query->get(),
        ]);
    }

    public function show(string $slug): JsonResponse
    {
        $article = Article::query()->published()->where('slug', $slug)->first();

        if (! $article) {
            return response()->json(['message' => 'Artikel tidak ditemukan.'], 404);
        }

        return response()->json(['data' => $article]);
    }
}
