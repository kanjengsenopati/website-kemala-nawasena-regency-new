<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\UploadedFile;

class UploadMediaRequest extends FormRequest
{
    private const ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'svg', 'ico'];

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $fileRules = ['required', 'file', 'max:15360'];

        // Use native mimes rule when PHP fileinfo extension is enabled;
        // always reinforce with extension + content validation below so
        // VPS environments without php_fileinfo never throw HTTP 500.
        if (extension_loaded('fileinfo')) {
            $fileRules[] = 'mimes:jpg,jpeg,png,webp,svg,ico';
        }

        $fileRules[] = function (string $attribute, mixed $value, \Closure $fail): void {
            if (! $value instanceof UploadedFile) {
                $fail('Berkas gambar tidak valid.');

                return;
            }

            $ext = strtolower($value->getClientOriginalExtension());
            if (! in_array($ext, self::ALLOWED_EXTENSIONS, true)) {
                $fail('Format gambar harus JPG, JPEG, PNG, WEBP, SVG, atau ICO.');

                return;
            }

            if ($ext === 'svg') {
                $raw = @file_get_contents($value->getRealPath());
                if ($raw === false || stripos($raw, '<svg') === false) {
                    $fail('Berkas SVG tidak valid.');
                }
            }
        };

        return [
            'file' => $fileRules,
        ];
    }

    public function messages(): array
    {
        return [
            'file.required' => 'Pilih file gambar terlebih dahulu.',
            'file.file' => 'Berkas gagal diunggah (cek batas upload_max_filesize / post_max_size di server).',
            'file.uploaded' => 'Berkas gagal diunggah ke server. Pastikan ukuran file tidak melebihi batas PHP server.',
            'file.mimes' => 'Format gambar harus JPG, JPEG, PNG, WEBP, SVG, atau ICO.',
            'file.max' => 'Ukuran file maksimal 15 MB.',
        ];
    }
}
