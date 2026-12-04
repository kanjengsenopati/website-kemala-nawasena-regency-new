import type { CompanyProfile, LandingContent } from '../types/domain';

export const DEFAULT_GOOGLE_MAPS_LAT = '-7.333897104115691';
export const DEFAULT_GOOGLE_MAPS_LNG = '110.4804438267005';
export const DEFAULT_GOOGLE_MAPS_ZOOM = 16;

export const DEFAULT_LANDING_CONTENT: LandingContent = {
    header: {
        nav_hunian: 'Hunian',
        nav_tour: 'Tur 360°',
        nav_lokasi: 'Lokasi',
        nav_berita: 'Berita',
        cta_label: 'Jadwalkan Kunjungan',
    },
    hero_kpis: {
        units_title: 'Koleksi Hunian',
        units_suffix: 'Unit',
        units_description: 'Legalitas SHM terpecah & PBG siap akad dengan progres pembangunan terukur.',
        land_title: 'Masterplan Kawasan',
        land_suffix: 'Hektar',
        land_description: 'Klaster privat dengan gerbang one-gate 24 jam & akses strategis Kota Salatiga.',
        green_title: 'Ruang Terbuka Hijau',
        green_suffix: '% Area Hijau',
        green_description: 'Koridor hijau, taman komunal, dan kesejukan iklim alami Mangunsari, Sidomukti.',
    },
    sections: {
        hunian_eyebrow: '01. Koleksi Unit & Klaster Hunian',
        hunian_title: 'Pilihan Tipe Rumah Siap Huni & Pesan Bangun',
        galeri_eyebrow: 'Galeri Visual Kawasan',
        galeri_title: 'Kurasi Arsitektur, Lingkungan & Progres',
        tour_eyebrow: '02. Inspeksi Ruang Virtual 360°',
        tour_title: 'Jelajahi Interior Sebelum Berkunjung',
        lokasi_eyebrow: '03. Lokasi & Aksesibilitas Kawasan',
        lokasi_title: 'Peta Lokasi, Akses & Masterplan',
        berita_eyebrow: '04. Jurnal Proyek & Edukasi Properti',
        berita_title: 'Berita Pembangunan & Panduan Pembeli',
        kontak_eyebrow: '06. Sistem Kontak Cepat & Kunjungan',
        kontak_title: 'Jadwalkan Kunjungan Lokasi & Brosur',
        kontak_marketing_heading: 'Tim Marketing Resmi',
    },
    unit_card: {
        marketing_heading: 'Hubungi Marketing Unit',
        wa_button_label: 'Chat WA',
        wa_message_template: 'Halo {agent}, saya tertarik dengan {unit} ({price}) di {brand}.',
        tour_button_label: 'Mulai Tur 360°',
        kpr_button_label: 'Detail & KPR',
    },
    location: {
        tab_gmaps: 'Google Maps',
        tab_access: 'Peta Akses Kawasan',
        tab_masterplan: 'Masterplan Klaster',
        route_button_label: 'Buka Rute Google Maps',
        route_inline_label: 'Arahkan di Google Maps →',
        access_scale_label: 'Radius 5 km · Skala Interaktif',
        masterplan_scale_label: 'Masterplan Kawasan · Skala Interaktif',
        sidebar_access_heading: 'Akses Sekitar Kawasan',
        sidebar_masterplan_heading: 'Zona Masterplan',
    },
    journal: {
        search_placeholder: 'Cari artikel atau topik...',
        empty_message: 'Tidak ada artikel yang cocok dengan pencarian Anda.',
        read_more_label: 'Baca Selengkapnya →',
    },
    faq: {
        eyebrow: '05. Pertanyaan Umum Calon Pembeli',
        title: 'Informasi KPR, Legalitas & Kunjungan',
        subtitle: 'Jawaban ringkas seputar mekanisme booking, legalitas SHM & PBG, serta simulasi pembiayaan KPR.',
        search_placeholder: 'Cari KPR, DP, booking...',
        cta_title: 'Butuh perhitungan KPR khusus?',
        cta_description: 'Tim kami siap membantu simulasi DP, tenor, dan promo biaya akad terbaik sesuai kebutuhan keluarga Anda.',
        cta_schedule_label: 'Jadwalkan Survei',
        cta_whatsapp_label: 'WhatsApp',
    },
    kpr_modal: {
        simulator_eyebrow: 'Simulasi KPR Interaktif',
        simulator_subtitle: 'Sesuaikan uang muka (DP), suku bunga per tahun, dan pilihan tenor.',
        marketing_heading: 'Hubungi Marketing Unit',
        tour_button_label: 'Buka Tur Virtual 360° Unit Ini',
        schedule_button_label: 'Jadwalkan Kunjungan Lokasi',
        default_highlights: [
            'Konsultasi gratis dengan tim marketing resmi',
            'Simulasi KPR dan perhitungan cicilan fleksibel',
            'Kunjungan lokasi bersama marketing di Jl. Merak 74C Salatiga',
            'Legalitas SHM terpecah & PBG siap akad',
        ],
    },
    inquiry_form: {
        default_subject: 'Permintaan Private Viewing',
        message_placeholder:
            'Ceritakan tipe hunian, jadwal kunjungan, atau pertanyaan yang ingin Anda diskusikan dengan konsultan privat kami.',
        submit_label: 'Kirim Permintaan Kunjungan',
        success_title: 'Permintaan Diterima',
        success_reset_label: 'Kirim Permintaan Lain',
    },
    floating_wa: {
        label: 'Konsultasi Cepat',
        message_template:
            'Halo {brand}, saya ingin berkonsultasi mengenai koleksi hunian dan jadwal kunjungan lokasi.',
    },
    footer: {
        nav_heading: 'Navigasi',
        social_heading: 'Ikuti Kami',
        nav_hunian: 'Koleksi Hunian',
        nav_tour: 'Tur 360°',
        nav_lokasi: 'Peta Lokasi',
        nav_berita: 'Berita Properti',
        nav_faq: 'FAQ Pembeli',
        credit_label: 'Web Design by Senopati',
        credit_url: 'https://wa.me/6281225129109',
    },
};

function mergeSection<T extends Record<string, unknown>>(defaults: T, incoming?: Partial<T> | null): T {
    if (!incoming) return { ...defaults };
    const result: Record<string, unknown> = { ...defaults };
    for (const key of Object.keys(defaults)) {
        const val = incoming[key as keyof T];
        if (val !== undefined && val !== null) {
            if (Array.isArray(defaults[key])) {
                result[key] = Array.isArray(val) && val.length > 0 ? val : defaults[key];
            } else if (typeof val === 'string') {
                result[key] = val.trim() !== '' ? val : defaults[key];
            } else {
                result[key] = val;
            }
        }
    }
    return result as T;
}

export function resolveLandingContent(profile?: CompanyProfile | null): LandingContent {
    const raw = profile?.landing_content;
    return {
        header: mergeSection(DEFAULT_LANDING_CONTENT.header, raw?.header),
        hero_kpis: mergeSection(DEFAULT_LANDING_CONTENT.hero_kpis, raw?.hero_kpis),
        sections: mergeSection(DEFAULT_LANDING_CONTENT.sections, raw?.sections),
        unit_card: mergeSection(DEFAULT_LANDING_CONTENT.unit_card, raw?.unit_card),
        location: mergeSection(DEFAULT_LANDING_CONTENT.location, raw?.location),
        journal: mergeSection(DEFAULT_LANDING_CONTENT.journal, raw?.journal),
        faq: mergeSection(DEFAULT_LANDING_CONTENT.faq, raw?.faq),
        kpr_modal: mergeSection(DEFAULT_LANDING_CONTENT.kpr_modal, raw?.kpr_modal),
        inquiry_form: mergeSection(DEFAULT_LANDING_CONTENT.inquiry_form, raw?.inquiry_form),
        floating_wa: mergeSection(DEFAULT_LANDING_CONTENT.floating_wa, raw?.floating_wa),
        footer: mergeSection(DEFAULT_LANDING_CONTENT.footer, raw?.footer),
    };
}

export function interpolateTemplate(template: string, vars: Record<string, string>): string {
    return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}
