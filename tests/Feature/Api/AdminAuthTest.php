<?php

namespace Tests\Feature\Api;

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AdminAuthTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_admin_can_login_fetch_profile_and_logout_revoking_token(): void
    {
        $login = $this->postJson('/api/v1/admin/login', [
            'email' => 'admin@kemalanawasena.id',
            'password' => 'NawasenaAdmin!2026',
        ]);

        $login->assertStatus(200)
            ->assertJsonStructure(['token', 'user' => ['id', 'name', 'email', 'role']])
            ->assertJsonPath('user.role', 'admin');

        $token = $login->json('token');

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/v1/admin/me')
            ->assertStatus(200)
            ->assertJsonPath('user.email', 'admin@kemalanawasena.id');

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/v1/admin/logout')
            ->assertStatus(200);

        $this->assertDatabaseCount('personal_access_tokens', 0);

        $this->app['auth']->forgetGuards();

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/v1/admin/me')
            ->assertStatus(401);
    }

    public function test_invalid_credentials_and_validation_errors(): void
    {
        $this->postJson('/api/v1/admin/login', [
            'email' => 'admin@kemalanawasena.id',
            'password' => 'wrong-password',
        ])->assertStatus(401);

        $this->postJson('/api/v1/admin/login', [
            'email' => 'not-an-email',
        ])->assertStatus(422);
    }

    public function test_unauthenticated_api_requests_without_accept_header_return_401_json_not_redirect(): void
    {
        $response = $this->get('/api/v1/admin/clusters');

        $response->assertStatus(401)
            ->assertJsonStructure(['message']);

        $this->assertStringContainsString('no-store', (string) $response->headers->get('Cache-Control'));
    }

    public function test_non_admin_user_cannot_login_or_access_admin_endpoints(): void
    {
        $viewer = User::create([
            'name' => 'Viewer User',
            'email' => 'viewer@kemalanawasena.id',
            'password' => Hash::make('Secret!2026'),
            'role' => 'viewer',
        ]);

        $this->postJson('/api/v1/admin/login', [
            'email' => 'viewer@kemalanawasena.id',
            'password' => 'Secret!2026',
        ])->assertStatus(401);

        $token = $viewer->createToken('viewer-test')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/v1/admin/dashboard')
            ->assertStatus(403);
    }
}
