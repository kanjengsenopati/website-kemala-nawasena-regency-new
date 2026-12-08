<?php

use App\Models\CompanyProfile;
use App\Models\UnitType;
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

Route::get('/tour/{slug}', function (string $slug) {
    $profile = null;
    $ogMeta = null;

    try {
        $profile = CompanyProfile::query()->first();
        $unit = UnitType::query()->where('is_published', true)->where('slug', $slug)->first()
            ?? UnitType::query()->where('is_published', true)->where('slug', 'like', $slug.'%')->orderBy('sort_order')->first();
        if ($unit) {
            $rooms = is_array($unit->tour_rooms) ? $unit->tour_rooms : [];
            $requestedRoom = request()->query('room');
            $matchedRoom = null;
            if (is_string($requestedRoom) && $requestedRoom !== '') {
                foreach ($rooms as $r) {
                    if (is_array($r) && ($r['id'] ?? null) === $requestedRoom) {
                        $matchedRoom = $r;
                        break;
                    }
                }
            }
            $firstRoom = $matchedRoom ?? ($rooms[0] ?? null);
            $rawImage = (is_array($firstRoom) && ! empty($firstRoom['panorama_image']))
                ? (string) $firstRoom['panorama_image']
                : (string) ($unit->cover_image ?: '/assets/panoramas/real/pano-real-tamu.jpg');
            $absImage = str_starts_with($rawImage, 'http://') || str_starts_with($rawImage, 'https://')
                ? $rawImage
                : url('/'.ltrim($rawImage, '/'));

            $roomSuffix = is_array($matchedRoom) && ! empty($matchedRoom['name'])
                ? ' — '.$matchedRoom['name']
                : '';
            $priceText = $unit->price
                ? 'Mulai Rp '.number_format((float) $unit->price, 0, ',', '.')
                : 'Hunian Tropis Modern';
            $specParts = array_filter([
                $unit->building_area_sqm && $unit->land_area_sqm ? "Tipe {$unit->building_area_sqm}/{$unit->land_area_sqm} m²" : null,
                $unit->bedrooms ? "{$unit->bedrooms} KT" : null,
                $priceText,
            ]);

            $ogMeta = [
                'title' => "Virtual Tour 360° {$unit->name}{$roomSuffix} — Kemala Nawasena Residence",
                'description' => 'Jelajahi ruang interior 3D 360° '.implode(' · ', $specParts).' — Kemala Nawasena Residence, Salatiga.',
                'image' => $absImage,
                'url' => request()->fullUrl(),
            ];
        }
    } catch (\Throwable) {
        $ogMeta = null;
    }

    return response()
        ->view('app', ['profile' => $profile, 'ogMeta' => $ogMeta])
        ->header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        ->header('Pragma', 'no-cache')
        ->header('Expires', '0');
})->where('slug', '[A-Za-z0-9._-]+');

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
