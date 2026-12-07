export interface LandingContent {
    header: {
        nav_hunian: string;
        nav_tour: string;
        nav_lokasi: string;
        nav_berita: string;
        cta_label: string;
    };
    hero_kpis: {
        units_title: string;
        units_suffix: string;
        units_description: string;
        land_title: string;
        land_suffix: string;
        land_description: string;
        green_title: string;
        green_suffix: string;
        green_description: string;
    };
    sections: {
        hunian_eyebrow: string;
        hunian_title: string;
        galeri_eyebrow: string;
        galeri_title: string;
        tour_eyebrow: string;
        tour_title: string;
        lokasi_eyebrow: string;
        lokasi_title: string;
        berita_eyebrow: string;
        berita_title: string;
        kontak_eyebrow: string;
        kontak_title: string;
        kontak_marketing_heading: string;
    };
    unit_card: {
        marketing_heading: string;
        wa_button_label: string;
        wa_message_template: string;
        tour_button_label: string;
        kpr_button_label: string;
    };
    location: {
        tab_gmaps: string;
        tab_access: string;
        tab_masterplan: string;
        route_button_label: string;
        route_inline_label: string;
        access_scale_label: string;
        masterplan_scale_label: string;
        sidebar_access_heading: string;
        sidebar_masterplan_heading: string;
    };
    journal: {
        search_placeholder: string;
        empty_message: string;
        read_more_label: string;
    };
    faq: {
        eyebrow: string;
        title: string;
        subtitle: string;
        search_placeholder: string;
        cta_title: string;
        cta_description: string;
        cta_schedule_label: string;
        cta_whatsapp_label: string;
    };
    kpr_modal: {
        simulator_eyebrow: string;
        simulator_subtitle: string;
        marketing_heading: string;
        tour_button_label: string;
        schedule_button_label: string;
        default_highlights: string[];
    };
    inquiry_form: {
        default_subject: string;
        message_placeholder: string;
        submit_label: string;
        success_title: string;
        success_reset_label: string;
    };
    floating_wa: {
        label: string;
        message_template: string;
    };
    footer: {
        nav_heading: string;
        social_heading: string;
        nav_hunian: string;
        nav_tour: string;
        nav_lokasi: string;
        nav_berita: string;
        nav_faq: string;
    };
}

export interface CompanyProfile {
    id: number;
    company_name: string;
    brand_name: string;
    logo_url?: string | null;
    favicon_url?: string | null;
    seo_title?: string | null;
    seo_description?: string | null;
    tagline: string;
    hero_eyebrow: string | null;
    hero_title: string;
    hero_subtitle: string;
    hero_cta_label: string;
    hero_secondary_cta_label: string | null;
    hero_image: string | null;
    about_title: string;
    about_summary: string;
    philosophy_title: string | null;
    philosophy_body: string | null;
    vision: string;
    mission: string;
    principal_architect_name: string | null;
    principal_architect_role: string | null;
    principal_architect_quote: string | null;
    established_year: number;
    total_land_area_sqm: number;
    total_units_count: number;
    green_ratio_percent: number;
    office_address: string;
    marketing_gallery_address: string | null;
    marketing_hours: string | null;
    google_maps_lat?: string | null;
    google_maps_lng?: string | null;
    google_maps_zoom?: number | null;
    google_maps_url?: string | null;
    phone: string;
    whatsapp: string | null;
    email: string;
    instagram_url?: string | null;
    facebook_url?: string | null;
    tiktok_url?: string | null;
    youtube_url?: string | null;
    linkedin_url?: string | null;
    nib_number: string | null;
    legal_entity_name: string | null;
    active_theme_preset: string;
    show_unit_availability?: boolean;
    kpr_interest_rate?: number;
    kpr_min_dp?: number;
    kpr_max_dp?: number;
    kpr_default_dp?: number;
    kpr_default_tenor?: number;
    landing_content?: Partial<{
        [K in keyof LandingContent]: Partial<LandingContent[K]>;
    }> | null;
    updated_at?: string;
}

export interface MarketingContact {
    id: number;
    name: string;
    role_label: string;
    phone_display: string;
    whatsapp_number: string;
    avatar_url: string | null;
    sort_order: number;
    is_active: boolean;
}

export interface MapPoint {
    id: number;
    name: string;
    map_layer: 'access' | 'masterplan';
    category: string;
    distance_label: string | null;
    description: string | null;
    x_percent: number;
    y_percent: number;
    sort_order: number;
    is_published: boolean;
}

export type TourHotspotKind = 'walk' | 'door' | 'stairs_up' | 'stairs_down' | 'info';

export interface UnitTourHotspot {
    id: string;
    label: string;
    target_room_id: string;
    yaw: number;
    pitch: number;
    x?: number | null;
    y?: number | null;
    kind?: TourHotspotKind;
    target_yaw?: number | null;
}

export interface GpanoMetadata {
    projection_type: string;
    full_width: number;
    full_height: number;
    cropped_width: number;
    cropped_height: number;
    cropped_left: number;
    cropped_top: number;
    pose_heading?: number | null;
    is_partial: boolean;
}

export interface UnitTourRoom {
    id: string;
    name: string;
    description: string;
    initial_yaw: number;
    panorama_image: string;
    view_mode?: 'equirectangular' | 'curved' | 'flat' | null;
    gpano?: GpanoMetadata | null;
    floor_level?: number;
    floor_label?: string;
    zone?: 'outdoor' | 'indoor';
    floorplan_x?: number;
    floorplan_y?: number;
    floorplan_image?: string | null;
    hotspots: UnitTourHotspot[];
}

export interface UnitType {
    id: number;
    cluster_id: number;
    name: string;
    type_label?: string | null;
    slug: string;
    price: number;
    land_area_sqm: number;
    building_area_sqm: number;
    floors: number;
    bedrooms: number;
    bathrooms: number;
    carports: number;
    electricity_va: number | null;
    water_source: string | null;
    orientation: string | null;
    specifications_summary: string | null;
    finishing_materials: string[] | null;
    floorplan_image: string | null;
    cover_image: string | null;
    gallery_images?: string[] | null;
    tour_rooms?: UnitTourRoom[] | null;
    status: string;
    is_featured?: boolean;
    sort_order: number;
    is_published: boolean;
    cluster?: {
        id: number;
        name: string;
        slug: string;
    };
}

export interface GalleryItem {
    id: number;
    cluster_id: number | null;
    title: string;
    slug: string;
    category: string;
    caption: string | null;
    story_body: string | null;
    image_path: string;
    is_featured: boolean;
    sort_order: number;
    is_published: boolean;
    cluster?: {
        id: number;
        name: string;
        slug: string;
    } | null;
}

export interface Cluster {
    id: number;
    name: string;
    slug: string;
    tagline: string | null;
    description: string;
    architectural_style: string | null;
    location_zone: string | null;
    starting_price: number;
    total_units: number;
    available_units: number;
    status: string;
    cover_image: string | null;
    siteplan_zone_code: string | null;
    is_featured: boolean;
    sort_order: number;
    is_published: boolean;
    unit_types_count?: number;
    min_price?: number;
    unit_types?: UnitType[];
    gallery_items?: GalleryItem[];
}

export interface Facility {
    id: number;
    name: string;
    slug: string;
    category: string;
    summary: string;
    description: string | null;
    icon_name: string | null;
    image_path: string | null;
    highlight_metric: string | null;
    is_featured: boolean;
    sort_order: number;
    is_published: boolean;
}

export interface Milestone {
    id: number;
    year: string;
    title: string;
    description: string;
    location: string | null;
    project_scale: string | null;
    sort_order: number;
    is_published: boolean;
}

export interface Award {
    id: number;
    title: string;
    issuer: string;
    year: string;
    category: string | null;
    description: string | null;
    sort_order: number;
    is_published: boolean;
}

export interface Testimonial {
    id: number;
    author_name: string;
    author_role: string | null;
    cluster_name: string | null;
    quote: string;
    rating: number;
    is_featured: boolean;
    sort_order: number;
    is_published: boolean;
}

export interface VirtualTourScene {
    id: number;
    unit_type_id: number | null;
    room_code: string;
    title: string;
    description: string | null;
    panorama_image: string;
    hotspot_label: string | null;
    hotspot_target_code: string | null;
    hotspot_yaw: number;
    hotspot_pitch: number;
    floorplan_x: number;
    floorplan_y: number;
    sort_order: number;
    is_published: boolean;
    unit_type?: {
        id: number;
        name: string;
        slug: string;
    } | null;
}

export interface Article {
    id: number;
    title: string;
    slug: string;
    category: string;
    author_name: string;
    read_time_minutes: number;
    excerpt: string;
    body: string;
    cover_image: string | null;
    published_at: string | null;
    is_featured: boolean;
    is_published: boolean;
}

export interface Faq {
    id: number;
    category: string;
    question: string;
    answer: string;
    sort_order: number;
    is_published: boolean;
}

export interface Inquiry {
    id: number;
    cluster_id: number | null;
    unit_type_id: number | null;
    full_name: string;
    email: string;
    phone: string;
    preferred_visit_date: string | null;
    subject: string;
    message: string;
    status: 'new' | 'contacted' | 'scheduled' | 'closed' | string;
    admin_notes: string | null;
    created_at: string;
    cluster?: { id: number; name: string; slug: string } | null;
    unit_type?: { id: number; name: string; slug: string } | null;
}

export interface HomePayload {
    profile: CompanyProfile;
    featured_clusters: Cluster[];
    featured_facilities: Facility[];
    featured_gallery: GalleryItem[];
    gallery_items?: GalleryItem[];
    milestones: Milestone[];
    awards: Award[];
    testimonials: Testimonial[];
    tour_scenes: VirtualTourScene[];
    articles: Article[];
    faqs: Faq[];
    marketing_contacts?: MarketingContact[];
    map_points?: MapPoint[];
}

export interface TrackRecordPayload {
    milestones: Milestone[];
    awards: Award[];
    testimonials: Testimonial[];
}

export interface DashboardPayload {
    stats: {
        clusters: number;
        unit_types: number;
        facilities: number;
        gallery_items: number;
        milestones: number;
        awards: number;
        testimonials: number;
        virtual_tours: number;
        articles: number;
        faqs: number;
        users?: number;
        marketing_contacts?: number;
        map_points?: number;
        inquiries_total: number;
        inquiries_new: number;
        active_theme_preset: string;
    };
    recent_inquiries: Inquiry[];
}

export interface AdminUser {
    id: number;
    name: string;
    email: string;
    role: string;
    created_at?: string;
}
