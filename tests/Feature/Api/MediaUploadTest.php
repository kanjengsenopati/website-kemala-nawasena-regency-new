<?php

namespace Tests\Feature\Api;

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class MediaUploadTest extends TestCase
{
    use RefreshDatabase;

    private string $token;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        Storage::fake('public');

        $admin = User::where('email', 'admin@kemalanawasena.id')->firstOrFail();
        $this->token = $admin->createToken('media-test')->plainTextToken;
    }

    public function test_unauthenticated_media_upload_returns_401(): void
    {
        $this->postJson('/api/v1/admin/media/upload', [
            'file' => UploadedFile::fake()->image('site.png', 100, 100),
        ])->assertStatus(401);
    }

    public function test_admin_can_upload_png_and_svg_and_stream_via_media_route(): void
    {
        $pngUpload = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->post('/api/v1/admin/media/upload', [
                'file' => UploadedFile::fake()->image('facade.png', 120, 120),
            ]);

        $pngUpload->assertStatus(201)
            ->assertJsonStructure(['path', 'url']);

        $pngUrl = $pngUpload->json('url');
        $this->assertStringStartsWith('/media/uploads/', $pngUrl);

        $pngStream = $this->get($pngUrl);
        $pngStream->assertStatus(200);
        $this->assertStringContainsString('image/png', (string) $pngStream->headers->get('Content-Type'));

        $svgContent = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';
        $svgUpload = $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->post('/api/v1/admin/media/upload', [
                'file' => UploadedFile::fake()->createWithContent('plan.svg', $svgContent),
            ]);

        $svgUpload->assertStatus(201);
        $svgUrl = $svgUpload->json('url');

        $svgStream = $this->get($svgUrl);
        $svgStream->assertStatus(200);
        $this->assertStringContainsString('image/svg+xml', (string) $svgStream->headers->get('Content-Type'));
    }

    public function test_upload_rejects_oversized_or_disallowed_file_types(): void
    {
        // High-res 360° panorama (4 MB) should be accepted up to 15 MB
        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->postJson('/api/v1/admin/media/upload', [
                'file' => UploadedFile::fake()->create('pano-4k.jpg', 4096, 'image/jpeg'),
            ])->assertStatus(201);

        // Files exceeding 15 MB (15360 KB) must be rejected
        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->postJson('/api/v1/admin/media/upload', [
                'file' => UploadedFile::fake()->create('huge.png', 16000, 'image/png'),
            ])->assertStatus(422);

        $this->withHeader('Authorization', 'Bearer '.$this->token)
            ->postJson('/api/v1/admin/media/upload', [
                'file' => UploadedFile::fake()->create('document.pdf', 100, 'application/pdf'),
            ])->assertStatus(422);
    }

    public function test_media_route_blocks_path_traversal_missing_files_and_non_image_extensions(): void
    {
        Storage::disk('public')->put('uploads/notes.txt', 'secret');

        $this->get('/media/../../.env')->assertStatus(404);
        $this->get('/media/uploads/../../.env')->assertStatus(404);
        $this->get('/media/uploads/missing.png')->assertStatus(404);
        $this->get('/media/uploads/notes.txt')->assertStatus(404);
    }
}
