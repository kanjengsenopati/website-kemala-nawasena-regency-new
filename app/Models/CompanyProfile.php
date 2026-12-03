<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CompanyProfile extends Model
{
    protected $fillable = [
        'company_name',
        'brand_name',
        'tagline',
        'hero_eyebrow',
        'hero_title',
        'hero_subtitle',
        'hero_cta_label',
        'hero_secondary_cta_label',
        'hero_image',
        'about_title',
        'about_summary',
        'philosophy_title',
        'philosophy_body',
        'vision',
        'mission',
        'principal_architect_name',
        'principal_architect_role',
        'principal_architect_quote',
        'established_year',
        'total_land_area_sqm',
        'total_units_count',
        'green_ratio_percent',
        'office_address',
        'marketing_gallery_address',
        'marketing_hours',
        'phone',
        'whatsapp',
        'email',
        'instagram_url',
        'facebook_url',
        'tiktok_url',
        'youtube_url',
        'linkedin_url',
        'nib_number',
        'legal_entity_name',
        'active_theme_preset',
        'show_unit_availability',
        'kpr_interest_rate',
        'kpr_min_dp',
        'kpr_max_dp',
        'kpr_default_dp',
        'kpr_default_tenor',
    ];

    protected function casts(): array
    {
        return [
            'established_year' => 'integer',
            'total_land_area_sqm' => 'integer',
            'total_units_count' => 'integer',
            'green_ratio_percent' => 'integer',
            'show_unit_availability' => 'boolean',
            'kpr_interest_rate' => 'float',
            'kpr_min_dp' => 'integer',
            'kpr_max_dp' => 'integer',
            'kpr_default_dp' => 'integer',
            'kpr_default_tenor' => 'integer',
        ];
    }
}
