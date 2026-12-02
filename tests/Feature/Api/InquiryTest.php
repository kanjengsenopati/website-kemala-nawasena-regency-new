<?php

namespace Tests\Feature\Api;

use App\Models\Cluster;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class InquiryTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_public_can_submit_inquiry_with_server_enforced_new_status(): void
    {
        $cluster = Cluster::where('slug', 'type-tanaka')->firstOrFail();

        $response = $this->postJson('/api/v1/inquiries', [
            'cluster_id' => $cluster->id,
            'full_name' => 'Siti Rahmawati',
            'email' => 'siti.rahma@example.id',
            'phone' => '081377889900',
            'preferred_visit_date' => '2026-12-15',
            'subject' => 'Kunjungan Akhir Pekan',
            'message' => 'Ingin melihat tipe Kirana Courtyard 210.',
            'status' => 'closed',
            'admin_notes' => 'Should be ignored',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.status', 'new')
            ->assertJsonPath('data.admin_notes', null)
            ->assertJsonPath('data.full_name', 'Siti Rahmawati');

        $this->assertDatabaseHas('inquiries', [
            'email' => 'siti.rahma@example.id',
            'status' => 'new',
            'admin_notes' => null,
        ]);
    }

    public function test_public_inquiry_rejects_invalid_payloads(): void
    {
        $this->postJson('/api/v1/inquiries', [
            'cluster_id' => 99999,
            'full_name' => 'A',
            'email' => 'bad-email',
            'phone' => '123',
            'subject' => 'Hi',
            'message' => 'No',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['cluster_id', 'full_name', 'email', 'phone', 'subject', 'message']);
    }

    public function test_admin_can_list_filter_update_and_delete_inquiries(): void
    {
        $admin = User::where('email', 'admin@kemalanawasena.id')->firstOrFail();
        $token = $admin->createToken('inquiry-test')->plainTextToken;

        $list = $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/v1/admin/inquiries?status=new');

        $list->assertStatus(200)->assertJsonCount(1, 'data');
        $inquiryId = $list->json('data.0.id');

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->patchJson('/api/v1/admin/inquiries/'.$inquiryId, [
                'status' => 'invalid',
            ])->assertStatus(422);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->patchJson('/api/v1/admin/inquiries/'.$inquiryId, [
                'status' => 'contacted',
                'admin_notes' => 'Sudah dihubungi via WhatsApp.',
            ])->assertStatus(200)
            ->assertJsonPath('data.status', 'contacted')
            ->assertJsonPath('data.admin_notes', 'Sudah dihubungi via WhatsApp.');

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->deleteJson('/api/v1/admin/inquiries/'.$inquiryId)
            ->assertStatus(200);

        $this->assertDatabaseMissing('inquiries', ['id' => $inquiryId]);
    }
}
