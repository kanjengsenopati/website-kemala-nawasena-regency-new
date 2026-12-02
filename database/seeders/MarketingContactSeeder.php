<?php

namespace Database\Seeders;

use App\Models\MarketingContact;
use Illuminate\Database\Seeder;

class MarketingContactSeeder extends Seeder
{
    public function run(): void
    {
        $agents = [
            [
                'name' => 'Admin Kemala Nawasena',
                'role_label' => 'Official Marketing Gallery',
                'phone_display' => '0811-2577-800',
                'whatsapp_number' => '628112577800',
                'avatar_url' => null,
                'sort_order' => 1,
                'is_active' => true,
            ],
            [
                'name' => 'Isnaini',
                'role_label' => 'Senior Property Consultant',
                'phone_display' => '0811-2577-801',
                'whatsapp_number' => '628112577800',
                'avatar_url' => null,
                'sort_order' => 2,
                'is_active' => true,
            ],
            [
                'name' => 'Evy Juliyana',
                'role_label' => 'KPR & Financing Advisor',
                'phone_display' => '0811-2577-802',
                'whatsapp_number' => '628112577800',
                'avatar_url' => null,
                'sort_order' => 3,
                'is_active' => true,
            ],
        ];

        foreach ($agents as $agent) {
            MarketingContact::updateOrCreate(['name' => $agent['name']], $agent);
        }
    }
}
