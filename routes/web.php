<?php

use App\Models\CompanyProfile;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;

Route::get('/previews', fn () => redirect('/previews/index.html'));

Route::get('/previews/{file}', function (string $file) {
    $safe = basename($file);
    $path = public_path('previews/'.$safe);

    if (! is_file($path) || ! str_ends_with($safe, '.html')) {
        abort(404);
    }

    return response()->file($path, [
        'Content-Type' => 'text/html; charset=UTF-8',
    ]);
})->where('file', '[A-Za-z0-9._-]+');

Route::get('/media/{path}', function (string $path) {
    $clean = ltrim($path, '/');

    if (
        $clean === ''
        || str_contains($clean, "\0")
        || str_contains($clean, '..')
        || str_contains($clean, '\\')
    ) {
        abort(404);
    }

    $diskRoot = (string) config('filesystems.disks.public.root', storage_path('app/public'));
    $root = realpath($diskRoot);
    $full = realpath($diskRoot.DIRECTORY_SEPARATOR.str_replace('/', DIRECTORY_SEPARATOR, $clean));

    if ($root === false || $full === false || ! is_file($full)) {
        abort(404);
    }

    $normRoot = rtrim(str_replace('\\', '/', $root), '/').'/';
    $normFull = str_replace('\\', '/', $full);

    if (! str_starts_with(strtolower($normFull), strtolower($normRoot))) {
        abort(404);
    }

    $mimeMap = [
        'svg' => 'image/svg+xml',
        'png' => 'image/png',
        'jpg' => 'image/jpeg',
        'jpeg' => 'image/jpeg',
        'webp' => 'image/webp',
        'ico' => 'image/x-icon',
    ];

    $ext = strtolower(pathinfo($full, PATHINFO_EXTENSION));

    if (! isset($mimeMap[$ext])) {
        abort(404);
    }

    return response()->file($full, [
        'Content-Type' => $mimeMap[$ext],
        'X-Content-Type-Options' => 'nosniff',
        'Cache-Control' => 'public, max-age=3600',
    ]);
})->where('path', '.*');

Route::get('/{any?}', function () {
    $profile = null;
    try {
        $profile = CompanyProfile::query()->first();
    } catch (\Throwable) {
        $profile = null;
    }

    return response()
        ->view('app', ['profile' => $profile])
        ->header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        ->header('Pragma', 'no-cache')
        ->header('Expires', '0');
})->where('any', '^(?!api|media|previews|up|assets|build).*$');
