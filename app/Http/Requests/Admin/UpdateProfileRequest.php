<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class UpdateProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $nullableFields = [
            'logo_url',
            'favicon_url',
            'seo_title',
            'seo_description',
            'google_maps_lat',
            'google_maps_lng',
            'google_maps_url',
            'instagram_url',
            'facebook_url',
            'tiktok_url',
            'youtube_url',
            'linkedin_url',
        ];
        $normalized = [];
        foreach ($nullableFields as $field) {
            if ($this->has($field) && trim((string) $this->input($field)) === '') {
                $normalized[$field] = null;
            }
        }
        if ($normalized !== []) {
            $this->merge($normalized);
        }
    }

    public function rules(): array
    {
        return [
            'company_name' => ['sometimes', 'required', 'string', 'max:180'],
            'brand_name' => ['sometimes', 'required', 'string', 'max:180'],
            'logo_url' => ['sometimes', 'nullable', 'string', 'max:500'],
            'favicon_url' => ['sometimes', 'nullable', 'string', 'max:500'],
            'seo_title' => ['sometimes', 'nullable', 'string', 'max:255'],
            'seo_description' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'tagline' => ['sometimes', 'required', 'string', 'max:255'],
            'hero_eyebrow' => ['sometimes', 'required', 'string', 'max:255'],
            'hero_title' => ['sometimes', 'required', 'string', 'max:255'],
            'hero_subtitle' => ['sometimes', 'required', 'string', 'max:2000'],
            'hero_cta_label' => ['sometimes', 'required', 'string', 'max:100'],
            'hero_secondary_cta_label' => ['sometimes', 'nullable', 'string', 'max:100'],
            'hero_image' => ['sometimes', 'required', 'string', 'max:500'],
            'about_title' => ['sometimes', 'required', 'string', 'max:255'],
            'about_summary' => ['sometimes', 'required', 'string', 'max:5000'],
            'philosophy_title' => ['sometimes', 'required', 'string', 'max:255'],
            'philosophy_body' => ['sometimes', 'required', 'string', 'max:5000'],
            'vision' => ['sometimes', 'required', 'string', 'max:3000'],
            'mission' => ['sometimes', 'required', 'string', 'max:3000'],
            'principal_architect_name' => ['sometimes', 'required', 'string', 'max:180'],
            'principal_architect_role' => ['sometimes', 'required', 'string', 'max:180'],
            'principal_architect_quote' => ['sometimes', 'required', 'string', 'max:2000'],
            'established_year' => ['sometimes', 'required', 'integer', 'min:1900', 'max:2100'],
            'total_land_area_sqm' => ['sometimes', 'required', 'integer', 'min:1'],
            'total_units_count' => ['sometimes', 'required', 'integer', 'min:1'],
            'green_ratio_percent' => ['sometimes', 'required', 'integer', 'min:0', 'max:100'],
            'office_address' => ['sometimes', 'required', 'string', 'max:1000'],
            'marketing_gallery_address' => ['sometimes', 'required', 'string', 'max:1000'],
            'marketing_hours' => ['sometimes', 'required', 'string', 'max:180'],
            'google_maps_lat' => ['sometimes', 'nullable', 'string', 'max:40'],
            'google_maps_lng' => ['sometimes', 'nullable', 'string', 'max:40'],
            'google_maps_zoom' => ['sometimes', 'integer', 'min:1', 'max:21'],
            'google_maps_url' => ['sometimes', 'nullable', 'url', 'max:500'],
            'phone' => ['sometimes', 'required', 'string', 'max:50'],
            'whatsapp' => ['sometimes', 'required', 'string', 'max:50'],
            'email' => ['sometimes', 'required', 'email', 'max:150'],
            'instagram_url' => ['sometimes', 'nullable', 'url', 'max:255'],
            'facebook_url' => ['sometimes', 'nullable', 'url', 'max:255'],
            'tiktok_url' => ['sometimes', 'nullable', 'url', 'max:255'],
            'youtube_url' => ['sometimes', 'nullable', 'url', 'max:255'],
            'linkedin_url' => ['sometimes', 'nullable', 'url', 'max:255'],
            'nib_number' => ['sometimes', 'required', 'string', 'max:100'],
            'legal_entity_name' => ['sometimes', 'required', 'string', 'max:180'],
            'active_theme_preset' => ['sometimes', 'required', 'in:limestone,noir,pavilion'],
            'show_unit_availability' => ['sometimes', 'boolean'],
            'kpr_interest_rate' => ['sometimes', 'numeric', 'min:1', 'max:25'],
            'kpr_min_dp' => ['sometimes', 'integer', 'min:5', 'max:80'],
            'kpr_max_dp' => ['sometimes', 'integer', 'min:10', 'max:90'],
            'kpr_default_dp' => ['sometimes', 'integer', 'min:5', 'max:80'],
            'kpr_default_tenor' => ['sometimes', 'integer', 'in:5,10,15,20,25'],
            'landing_content' => ['sometimes', 'nullable', 'array'],
            'landing_content.*' => ['array'],
            'landing_content.*.*' => ['nullable'],
        ];
    }
}
