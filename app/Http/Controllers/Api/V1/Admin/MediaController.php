<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UploadMediaRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

class MediaController extends Controller
{
    public function upload(UploadMediaRequest $request): JsonResponse
    {
        $file = $request->file('file');

        if (! $file || ! $file->isValid()) {
            $errCode = $file ? $file->getError() : UPLOAD_ERR_NO_FILE;
            $message = match ($errCode) {
                UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE => 'Ukuran file melebihi batas maksimal server PHP (upload_max_filesize).',
                UPLOAD_ERR_PARTIAL => 'File hanya terunggah sebagian. Silakan coba lagi.',
                UPLOAD_ERR_NO_TMP_DIR => 'Direktori sementara PHP (tmp) tidak tersedia di server.',
                UPLOAD_ERR_CANT_WRITE => 'Server gagal menulis file sementara ke disk (cek permission tmp/disk).',
                default => 'File gambar gagal diterima oleh server.',
            };

            return response()->json(['message' => $message], 422);
        }

        $folder = 'uploads/'.now()->format('Y/m');
        $ext = strtolower($file->getClientOriginalExtension()) ?: 'jpg';
        $filename = Str::random(40).'.'.$ext;

        try {
            $disk = Storage::disk('public');
            $disk->makeDirectory($folder);

            $storedPath = $disk->putFileAs($folder, $file, $filename);

            if (! is_string($storedPath) || $storedPath === '' || ! $disk->exists($storedPath)) {
                Log::error('Media upload failed to persist on public disk', [
                    'folder' => $folder,
                    'filename' => $filename,
                    'root' => $disk->path(''),
                ]);

                return response()->json([
                    'message' => 'Gagal menyimpan gambar ke folder storage/app/public. Pastikan permission folder storage dapat ditulisi oleh user web server (www).',
                ], 500);
            }

            return response()->json([
                'path' => $storedPath,
                'url' => '/media/'.$storedPath,
            ], 201);
        } catch (Throwable $e) {
            Log::error('Media upload exception: '.$e->getMessage(), [
                'exception' => $e::class,
                'folder' => $folder,
            ]);

            return response()->json([
                'message' => 'Gagal menyimpan gambar di server: periksa permission folder storage/app/public pada VPS.',
            ], 500);
        }
    }
}
