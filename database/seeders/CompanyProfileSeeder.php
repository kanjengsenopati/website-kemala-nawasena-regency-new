<?php

namespace Database\Seeders;

use App\Models\CompanyProfile;
use Illuminate\Database\Seeder;

class CompanyProfileSeeder extends Seeder
{
    public function run(): void
    {
        CompanyProfile::updateOrCreate(
            ['id' => 1],
            [
                'company_name' => 'PT Kemala Nawasena Propertindo',
                'brand_name' => 'Kemala Nawasena Residence',
                'logo_url' => '/assets/production/logo-kemala.png',
                'favicon_url' => '/assets/production/logo-kemala.png',
                'seo_title' => 'Kemala Nawasena Residence — Hunian Tropis Modern di Salatiga, Jawa Tengah',
                'seo_description' => 'Hunian arsitektural tropis modern persembahan PT Kemala Nawasena Propertindo — Kemala Nawasena Residence, Salatiga.',
                'tagline' => 'Hunian modern bernuansa tropis dengan arsitektur kontemporer, dirancang untuk kenyamanan keluarga dan nilai investasi di jantung Kota Salatiga.',
                'hero_eyebrow' => 'DEVELOPER REAL ESTATE · SALATIGA, JAWA TENGAH',
                'hero_title' => 'Mahesa Kemala Nawasena Residence',
                'hero_subtitle' => 'Hunian modern bernuansa tropis dengan arsitektur kontemporer, dirancang untuk kenyamanan keluarga dan nilai investasi di jantung Kota Salatiga.',
                'hero_cta_label' => 'Jelajahi Tipe Hunian',
                'hero_secondary_cta_label' => 'Coba Tur 360°',
                'hero_image' => '/assets/production/hero-entrance.jpeg',
                'about_title' => 'Hunian Modern & Nyaman di Jantung Kota Salatiga',
                'about_summary' => 'Kemala Nawasena Residence menghadirkan koleksi hunian dua lantai berdesain minimalis elegan — TYPE TANAKA, TYPE GHANIA, dan TYPE RAFANDRA — di koridor sejuk Mangunsari, Sidomukti, Kota Salatiga dengan akses strategis, utilitas rapi, dan legalitas terjamin.',
                'philosophy_title' => 'Arsitektur Tropis Kontemporer untuk Keluarga Modern',
                'philosophy_body' => 'Setiap unit di Kemala Nawasena Residence dirancang dengan tata ruang efisien, pencahayaan alami optimal, sirkulasi udara silang, dan kualitas bangunan terbaik agar menjadi rumah tinggal yang nyaman sekaligus aset investasi bernilai tinggi di Salatiga.',
                'vision' => 'Menjadi pengembang perumahan terpercaya di Salatiga dan Jawa Tengah yang menghadirkan hunian modern, nyaman, asri, dan bernilai investasi jangka panjang.',
                'mission' => 'Menghadirkan desain minimalis elegan berkualitas tinggi, layanan konsultasi KPR & booking yang transparan, fasilitas kawasan tertata, serta legalitas SHM dan PBG yang terjamin.',
                'principal_architect_name' => 'Tim Arsitektur Kemala Nawasena',
                'principal_architect_role' => 'Design & Development Division — Salatiga',
                'principal_architect_quote' => 'Hunian terbaik memadukan fungsi ruang keluarga modern, keindahan fasad minimalis elegan, dan kesejukan lingkungan alami Kota Salatiga.',
                'established_year' => 2022,
                'total_land_area_sqm' => 24000,
                'total_units_count' => 50,
                'green_ratio_percent' => 42,
                'office_address' => 'Jl. Merak 74C, Mangunsari, Sidomukti, Kota Salatiga, Jawa Tengah',
                'marketing_gallery_address' => 'Jl. Merak 74C, Mangunsari, Sidomukti, Kota Salatiga, Jawa Tengah',
                'marketing_hours' => 'Setiap Hari, 09.00 – 17.30 WIB',
                'google_maps_lat' => '-7.333897104115691',
                'google_maps_lng' => '110.4804438267005',
                'google_maps_zoom' => 16,
                'google_maps_url' => 'https://maps.google.com/?q=-7.333897104115691,110.4804438267005',
                'phone' => '0811-2577-800',
                'whatsapp' => '628112577800',
                'email' => 'kemalanawasenaresidence@gmail.com',
                'nib_number' => '0220108471923',
                'legal_entity_name' => 'PT Kemala Nawasena Propertindo',
                'active_theme_preset' => 'limestone',
                'landing_content' => CompanyProfile::defaultLandingContent(),
            ]
        );
    }
}
