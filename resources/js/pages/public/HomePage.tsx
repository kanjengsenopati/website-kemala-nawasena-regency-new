import { useEffect, useState } from 'react';
import {
    ArrowRight,
    Calculator,
    Clock,
    Compass,
    Mail,
    MapPin,
    MessageCircle,
    Phone,
    X,
} from 'lucide-react';
import { formatRupiah, formatThousands, publicApi, resolveAssetUrl } from '../../lib/api';
import { interpolateTemplate, resolveLandingContent } from '../../lib/landingContent';
import type { GalleryItem, HomePayload, UnitType } from '../../types/domain';
import { InquiryForm } from '../../components/public/InquiryForm';
import { VirtualTour360 } from '../../components/public/VirtualTour360';
import { KprSimulatorModal } from '../../components/public/KprSimulatorModal';
import { LocationSuite } from '../../components/public/LocationSuite';
import { JournalSection } from '../../components/public/JournalSection';
import { FaqSection } from '../../components/public/FaqSection';

function getInitials(name: string): string {
    return name
        .split(' ')
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
}

export function HomePage() {
    const [data, setData] = useState<HomePayload | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Interactive filters & modals
    const [statusFilter, setStatusFilter] = useState('all');
    const [clusterFilter, setClusterFilter] = useState('all');
    const [galleryCategory, setGalleryCategory] = useState('Semua');
    const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);
    const [kprUnit, setKprUnit] = useState<{ unit: UnitType; clusterName: string } | null>(null);
    const [tourUnitLabel, setTourUnitLabel] = useState<string>('TYPE TANAKA');

    useEffect(() => {
        publicApi
            .getHome()
            .then((res) => {
                setData(res);
                const firstName = res.featured_clusters[0]?.name;
                if (firstName) setTourUnitLabel(firstName);
            })
            .catch((err) => setError(err.message || 'Gagal memuat data beranda.'))
            .finally(() => setLoading(false));
    }, []);

    if (loading) {
        return (
            <div className="mx-auto max-w-[1280px] px-5 py-24 md:px-8">
                <div className="animate-pulse space-y-6">
                    <div className="h-4 w-48 bg-[#E3DDD3]" />
                    <div className="h-14 w-3/4 bg-[#E3DDD3]" />
                    <div className="h-72 w-full rounded-2xl bg-[#F2EFE9]" />
                </div>
            </div>
        );
    }

    if (error || !data) {
        return (
            <div className="mx-auto max-w-3xl px-5 py-24 text-center">
                <p className="text-[15px] text-red-700">{error ?? 'Data tidak tersedia.'}</p>
            </div>
        );
    }

    const {
        profile,
        featured_clusters,
        gallery_items,
        featured_gallery,
        tour_scenes,
        articles,
        faqs,
        marketing_contacts = [],
        map_points = [],
    } = data;

    const allGallery = gallery_items && gallery_items.length > 0 ? gallery_items : featured_gallery;
    const galleryCategories = ['Semua', ...Array.from(new Set(allGallery.map((g) => g.category)))];
    const filteredGallery =
        galleryCategory === 'Semua'
            ? allGallery
            : allGallery.filter((g) => g.category.toLowerCase() === galleryCategory.toLowerCase());

    const showAvailability = profile.show_unit_availability ?? true;
    const landing = resolveLandingContent(profile);

    const filteredClusters = featured_clusters.filter((c) => {
        const primaryStatus = c.unit_types?.[0]?.status ?? c.status;
        const matchStatus = !showAvailability || statusFilter === 'all' || primaryStatus === statusFilter;
        const matchCluster = clusterFilter === 'all' || c.slug === clusterFilter;
        return matchStatus && matchCluster;
    });

    const selectedTourCluster =
        featured_clusters.find((c) => c.name === tourUnitLabel) ?? featured_clusters[0];
    const selectedTourUnit = selectedTourCluster?.unit_types?.[0];
    const customTourRooms = selectedTourUnit?.tour_rooms ?? null;

    const scrollTo = (id: string) => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    };

    return (
        <div>
            {/* HERO — 12-Col Split (6/6) + 3-Col KPI Bar */}
            <section id="hero" className="bg-[#FAF8F4] pt-10 pb-16 md:pt-14 md:pb-20">
                <div className="mx-auto max-w-[1280px] px-5 md:px-8">
                    <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
                        <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
                            <div>
                                <span className="inline-flex items-center rounded-full bg-[#9A6B3F]/12 px-3.5 py-1 text-[12px] font-semibold uppercase tracking-[-0.015em] text-[#9A6B3F]">
                                    {profile.hero_eyebrow ?? 'Modern Living In Salatiga'}
                                </span>
                            </div>
                            <h1 className="font-display text-[34px] sm:text-[42px] lg:text-[48px] font-extrabold leading-[1.12] tracking-[-0.025em] text-[#1C1B18]">
                                {profile.hero_title}
                            </h1>
                            <p className="max-w-xl text-[15.5px] md:text-[17px] leading-[1.65] text-[#524E46]">
                                {profile.hero_subtitle}
                            </p>
                            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 pt-1">
                                <button
                                    type="button"
                                    onClick={() => scrollTo('hunian')}
                                    className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#9A6B3F] px-6 py-3.5 text-sm font-semibold text-[#FAF8F4] transition hover:bg-[#7D5530] cursor-pointer"
                                >
                                    {profile.hero_cta_label || 'Jelajahi Koleksi Unit'}
                                    <ArrowRight className="h-4 w-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => scrollTo('tur-360')}
                                    className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-[#E3DDD3] bg-[#F2EFE9] px-6 py-3.5 text-sm font-semibold text-[#1C1B18] transition hover:bg-[#EAE4D8] cursor-pointer"
                                >
                                    <Compass className="h-4 w-4 text-[#9A6B3F]" />
                                    {profile.hero_secondary_cta_label || 'Coba Tur 360°'}
                                </button>
                            </div>
                        </div>

                        <div className="lg:col-span-6">
                            <div className="h-full min-h-[320px] md:min-h-[420px] overflow-hidden rounded-2xl border border-[#E3DDD3] bg-[#EFECE6]">
                                <img
                                    src={resolveAssetUrl(profile.hero_image, '/assets/production/hero-entrance.jpeg')}
                                    alt={profile.brand_name}
                                    className="h-full w-full object-cover"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Bottom 3-Column Compact KPI Strip */}
                    <div className="mt-10 sm:mt-12 grid grid-cols-3 gap-3 sm:gap-6 border-t border-[#E3DDD3] pt-6 sm:pt-8">
                        <div className="min-w-0">
                            <div className="text-[11px] sm:text-[13px] font-semibold text-[#524E46] truncate">{landing.hero_kpis.units_title}</div>
                            <div className="mt-1 font-display text-[18px] sm:text-[24px] md:text-[28px] font-extrabold tracking-[-0.025em] text-[#1C1B18]">
                                {formatThousands(profile.total_units_count)} {landing.hero_kpis.units_suffix}
                            </div>
                            <p className="mt-1 hidden sm:block text-[13.5px] leading-[1.55] text-[#666159]">
                                {landing.hero_kpis.units_description}
                            </p>
                        </div>
                        <div className="min-w-0">
                            <div className="text-[11px] sm:text-[13px] font-semibold text-[#524E46] truncate">{landing.hero_kpis.land_title}</div>
                            <div className="mt-1 font-display text-[18px] sm:text-[24px] md:text-[28px] font-extrabold tracking-[-0.025em] text-[#1C1B18]">
                                {(profile.total_land_area_sqm / 10000).toFixed(1).replace('.', ',')} {landing.hero_kpis.land_suffix}
                            </div>
                            <p className="mt-1 hidden sm:block text-[13.5px] leading-[1.55] text-[#666159]">
                                {landing.hero_kpis.land_description}
                            </p>
                        </div>
                        <div className="min-w-0">
                            <div className="text-[11px] sm:text-[13px] font-semibold text-[#524E46] truncate">{landing.hero_kpis.green_title}</div>
                            <div className="mt-1 font-display text-[18px] sm:text-[24px] md:text-[28px] font-extrabold tracking-[-0.025em] text-[#1C1B18]">
                                {profile.green_ratio_percent}{landing.hero_kpis.green_suffix}
                            </div>
                            <p className="mt-1 hidden sm:block text-[13.5px] leading-[1.55] text-[#666159]">
                                {landing.hero_kpis.green_description}
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* 01. KOLEKSI UNIT & KLASTER HUNIAN — 2-Column Spacious Cards + Marketing WA */}
            <section id="hunian" className="border-t border-[#E3DDD3] bg-[#FAF8F4] py-20 md:py-24">
                <div className="mx-auto max-w-[1280px] px-5 md:px-8 space-y-10">
                    <div className="flex flex-wrap items-end justify-between gap-6">
                        <div className="max-w-2xl space-y-2.5">
                            <span className="inline-flex items-center rounded-full bg-[#9A6B3F]/12 px-3 py-1 text-[12px] font-semibold uppercase tracking-[-0.015em] text-[#9A6B3F]">
                                {landing.sections.hunian_eyebrow}
                            </span>
                            <h2 className="font-display text-[28px] md:text-[34px] font-extrabold leading-[1.2] tracking-[-0.025em] text-[#1C1B18]">
                                {landing.sections.hunian_title}
                            </h2>
                        </div>
                        <div className="flex w-full sm:w-auto items-center gap-2.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
                            {showAvailability && (
                                <div className="inline-flex shrink-0 rounded-xl border border-[#E3DDD3] bg-[#F2EFE9] p-1">
                                    {[
                                        { v: 'all', l: 'Semua' },
                                        { v: 'available', l: 'Tersedia' },
                                        { v: 'limited', l: 'Terbatas' },
                                        { v: 'sold_out', l: 'Terjual' },
                                    ].map((st) => (
                                        <button
                                            key={st.v}
                                            type="button"
                                            onClick={() => setStatusFilter(st.v)}
                                            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                                                statusFilter === st.v
                                                    ? 'bg-[#1C1B18] text-[#FAF8F4]'
                                                    : 'text-[#666159] hover:text-[#1C1B18]'
                                            }`}
                                        >
                                            {st.l}
                                        </button>
                                    ))}
                                </div>
                            )}
                            <select
                                aria-label="Filter tipe hunian"
                                value={clusterFilter}
                                onChange={(e) => setClusterFilter(e.target.value)}
                                className="shrink-0 rounded-xl border border-[#E3DDD3] bg-white px-3.5 py-2 text-xs font-semibold text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                            >
                                <option value="all">Semua Tipe</option>
                                {featured_clusters.map((c) => (
                                    <option key={c.id} value={c.slug}>{c.name}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-7 md:grid-cols-2">
                        {filteredClusters.map((cluster) => {
                            const primaryUnit = cluster.unit_types?.[0] ?? null;
                            return (
                                <article
                                    key={cluster.id}
                                    className="group flex flex-col overflow-hidden rounded-2xl border border-[#E3DDD3] bg-[#FAF8F4] transition hover:border-[#C7BCAA]"
                                >
                                    <button
                                        type="button"
                                        onClick={() => primaryUnit && setKprUnit({ unit: primaryUnit, clusterName: cluster.name })}
                                        className="block overflow-hidden bg-[#EFECE6] text-left cursor-pointer"
                                    >
                                        <img
                                            src={resolveAssetUrl(
                                                primaryUnit?.cover_image || cluster.cover_image,
                                                '/assets/production/type-tanaka.jpg',
                                            )}
                                            alt={cluster.name}
                                            className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                                        />
                                    </button>

                                    <div className="flex flex-1 flex-col p-6 space-y-4">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="min-w-0">
                                                <div className="font-mono-tech text-[11px] text-[#666159]">
                                                    {primaryUnit?.type_label ?? cluster.architectural_style ?? '2 Lantai'}
                                                    {showAvailability
                                                        ? ` · ${cluster.available_units} unit ${primaryUnit?.status ?? cluster.status}`
                                                        : ''}
                                                </div>
                                                <h3 className="mt-1 font-display text-[22px] md:text-[24px] font-bold leading-[1.25] tracking-[-0.02em] text-[#1C1B18]">
                                                    {cluster.name}
                                                </h3>
                                            </div>
                                            <div className="font-display shrink-0 text-[17px] md:text-[18px] font-bold text-[#9A6B3F]">
                                                {formatRupiah(cluster.min_price ?? cluster.starting_price)}
                                            </div>
                                        </div>

                                        <p className="text-[14px] leading-[1.6] text-[#524E46]">{cluster.description}</p>

                                        {/* 4-Column Spec Strip */}
                                        <div className="grid grid-cols-4 gap-2 border-y border-[#E3DDD3] py-3 text-center">
                                            <div>
                                                <div className="text-[11px] text-[#666159]">Luas Tanah</div>
                                                <div className="font-mono-tech text-xs font-semibold text-[#1C1B18]">
                                                    {primaryUnit?.land_area_sqm ?? 70} m²
                                                </div>
                                            </div>
                                            <div>
                                                <div className="text-[11px] text-[#666159]">Bangunan</div>
                                                <div className="font-mono-tech text-xs font-semibold text-[#1C1B18]">
                                                    {primaryUnit?.building_area_sqm ?? 95} m²
                                                </div>
                                            </div>
                                            <div>
                                                <div className="text-[11px] text-[#666159]">Kamar</div>
                                                <div className="font-mono-tech text-xs font-semibold text-[#1C1B18]">
                                                    {primaryUnit?.bedrooms ?? 3} KT · {primaryUnit?.bathrooms ?? 3} KM
                                                </div>
                                            </div>
                                            <div>
                                                <div className="text-[11px] text-[#666159]">Tur 360°</div>
                                                <div className="font-mono-tech text-xs font-semibold text-[#9A6B3F]">
                                                    {primaryUnit?.tour_rooms?.length ?? tour_scenes.length} Ruang
                                                </div>
                                            </div>
                                        </div>

                                        {/* Hubungi Marketing Unit */}
                                        {marketing_contacts.length > 0 && (
                                            <div className="space-y-2">
                                                <div className="text-[12px] font-semibold uppercase tracking-[-0.015em] text-[#9A6B3F]">
                                                    {landing.unit_card.marketing_heading}
                                                </div>
                                                <div className="space-y-1.5">
                                                    {marketing_contacts.slice(0, 3).map((agent) => {
                                                        const msg = encodeURIComponent(
                                                            interpolateTemplate(landing.unit_card.wa_message_template, {
                                                                agent: agent.name,
                                                                unit: cluster.name,
                                                                price: formatRupiah(
                                                                    cluster.min_price ?? cluster.starting_price,
                                                                ),
                                                                brand: profile.brand_name,
                                                            }),
                                                        );
                                                        return (
                                                            <div
                                                                key={agent.id}
                                                                className="flex items-center justify-between gap-2 rounded-xl border border-[#E3DDD3] bg-white px-3 py-2"
                                                            >
                                                                <div className="flex items-center gap-2.5 min-w-0">
                                                                    {agent.avatar_url ? (
                                                                        <img
                                                                            src={resolveAssetUrl(agent.avatar_url)}
                                                                            alt={agent.name}
                                                                            className="h-7 w-7 rounded-full object-cover shrink-0"
                                                                        />
                                                                    ) : (
                                                                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#9A6B3F]/15 font-mono-tech text-[10px] font-semibold text-[#9A6B3F]">
                                                                            {getInitials(agent.name)}
                                                                        </span>
                                                                    )}
                                                                    <div className="min-w-0">
                                                                        <div className="text-xs font-semibold text-[#1C1B18] truncate">
                                                                            {agent.name}
                                                                        </div>
                                                                        <div className="font-mono-tech text-[10px] text-[#666159]">
                                                                            {agent.phone_display}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <a
                                                                    href={`https://wa.me/${agent.whatsapp_number.replace(/[^\d]/g, '')}?text=${msg}`}
                                                                    target="_blank"
                                                                    rel="noreferrer"
                                                                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#1C1B18] px-3 py-1 text-[11px] font-semibold text-[#FAF8F4] hover:bg-[#9A6B3F] transition"
                                                                >
                                                                    <MessageCircle className="h-3 w-3" />
                                                                    {landing.unit_card.wa_button_label}
                                                                </a>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        )}

                                        {/* Bottom 2-Button Action Row */}
                                        <div className="mt-auto grid grid-cols-2 gap-2.5 pt-2">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setTourUnitLabel(cluster.name);
                                                    scrollTo('tur-360');
                                                }}
                                                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#9A6B3F] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#FAF8F4] transition hover:bg-[#7D5530] cursor-pointer"
                                            >
                                                <Compass className="h-4 w-4" />
                                                {landing.unit_card.tour_button_label}
                                            </button>
                                            {primaryUnit && (
                                                <button
                                                    type="button"
                                                    onClick={() => setKprUnit({ unit: primaryUnit, clusterName: cluster.name })}
                                                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E3DDD3] bg-[#F2EFE9] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#1C1B18] transition hover:bg-[#EAE4D8] cursor-pointer"
                                                >
                                                    <Calculator className="h-4 w-4 text-[#9A6B3F]" />
                                                    {landing.unit_card.kpr_button_label}
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* GALERI VISUAL KAWASAN — Bento Grid + Dark Lightbox */}
            {allGallery.length > 0 && (
                <section id="galeri" className="border-t border-[#E3DDD3] bg-[#F2EFE9]/55 py-20 md:py-24">
                    <div className="mx-auto max-w-[1280px] px-5 md:px-8 space-y-8">
                        <div className="flex flex-wrap items-end justify-between gap-4">
                            <div className="space-y-2.5">
                                <span className="inline-flex items-center rounded-full bg-[#9A6B3F]/12 px-3 py-1 text-[12px] font-semibold uppercase tracking-[-0.015em] text-[#9A6B3F]">
                                    {landing.sections.galeri_eyebrow}
                                </span>
                                <h2 className="font-display text-[28px] md:text-[34px] font-extrabold leading-[1.2] tracking-[-0.025em] text-[#1C1B18]">
                                    {landing.sections.galeri_title}
                                </h2>
                            </div>
                            <div className="flex w-full sm:w-auto flex-nowrap sm:flex-wrap gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
                                {galleryCategories.map((cat) => (
                                    <button
                                        key={cat}
                                        type="button"
                                        onClick={() => setGalleryCategory(cat)}
                                        className={`shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold capitalize transition cursor-pointer ${
                                            galleryCategory === cat
                                                ? 'border-[#1C1B18] bg-[#1C1B18] text-[#FAF8F4]'
                                                : 'border-[#E3DDD3] bg-white text-[#666159] hover:border-[#9A6B3F]'
                                        }`}
                                    >
                                        {cat}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="flex overflow-x-auto snap-x snap-mandatory gap-4 no-scrollbar pb-2 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-5 sm:overflow-visible sm:pb-0">
                            {filteredGallery.slice(0, 7).map((item, idx) => (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => setLightboxItem(item)}
                                    className={`group relative shrink-0 w-[82vw] snap-start sm:w-auto overflow-hidden rounded-2xl border border-[#E3DDD3] bg-[#EFECE6] text-left cursor-pointer aspect-[4/3] ${
                                        idx === 0 ? 'sm:col-span-2 sm:row-span-2 sm:aspect-auto sm:min-h-[420px]' : ''
                                    }`}
                                >
                                    <img
                                        src={resolveAssetUrl(item.image_path)}
                                        alt={item.title}
                                        className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-[#1C1B18]/85 via-[#1C1B18]/20 to-transparent" />
                                    <div className="absolute inset-x-0 bottom-0 p-4 text-[#FAF8F4]">
                                        <div className="font-mono-tech text-[10px] uppercase text-[#D6C2A8]">
                                            {item.category}
                                        </div>
                                        <div className="mt-0.5 font-display text-lg md:text-xl font-semibold leading-tight">
                                            {item.title}
                                        </div>
                                        {idx === 0 && item.caption && (
                                            <p className="mt-1 text-xs text-[#E5DFD5] line-clamp-2">{item.caption}</p>
                                        )}
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>
                </section>
            )}

            {/* 02. INSPEKSI RUANG VIRTUAL 360° */}
            <section id="tur-360" className="border-t border-[#E3DDD3] bg-[#FAF8F4] py-20 md:py-24">
                <div className="mx-auto max-w-[1280px] px-5 md:px-8 space-y-8">
                    <div className="flex flex-wrap items-end justify-between gap-4">
                        <div className="space-y-2.5">
                            <span className="inline-flex items-center rounded-full bg-[#9A6B3F]/12 px-3 py-1 text-[12px] font-semibold uppercase tracking-[-0.015em] text-[#9A6B3F]">
                                {landing.sections.tour_eyebrow}
                            </span>
                            <h2 className="font-display text-[28px] md:text-[34px] font-extrabold leading-[1.2] tracking-[-0.025em] text-[#1C1B18]">
                                {landing.sections.tour_title}
                            </h2>
                        </div>
                        <div className="inline-flex max-w-full flex-nowrap sm:flex-wrap gap-1 overflow-x-auto no-scrollbar rounded-xl border border-[#E3DDD3] bg-[#F2EFE9] p-1">
                            {featured_clusters.map((c) => (
                                <button
                                    key={c.id}
                                    type="button"
                                    onClick={() => setTourUnitLabel(c.name)}
                                    className={`shrink-0 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                                        tourUnitLabel === c.name
                                            ? 'bg-[#1C1B18] text-[#FAF8F4]'
                                            : 'text-[#666159] hover:text-[#1C1B18]'
                                    }`}
                                >
                                    {c.name}
                                </button>
                            ))}
                        </div>
                    </div>

                    <VirtualTour360
                        rooms={customTourRooms}
                        scenes={tour_scenes}
                        unitLabel={selectedTourUnit?.name ?? tourUnitLabel}
                        floorplanImage={selectedTourUnit?.floorplan_image ?? null}
                        shareSlug={selectedTourUnit?.slug}
                        onScheduleClick={() => scrollTo('kontak')}
                    />
                </div>
            </section>

            {/* 03. LOKASI & AKSESIBILITAS KAWASAN */}
            <section id="lokasi" className="border-t border-[#E3DDD3] bg-[#FAF8F4] py-20 md:py-24">
                <div className="mx-auto max-w-[1280px] px-5 md:px-8 space-y-8">
                    <div className="space-y-2.5">
                        <span className="inline-flex items-center rounded-full bg-[#9A6B3F]/12 px-3 py-1 text-[12px] font-semibold uppercase tracking-[-0.015em] text-[#9A6B3F]">
                            {landing.sections.lokasi_eyebrow}
                        </span>
                        <h2 className="font-display text-[28px] md:text-[34px] font-extrabold leading-[1.2] tracking-[-0.025em] text-[#1C1B18]">
                            {landing.sections.lokasi_title}
                        </h2>
                    </div>
                    <LocationSuite
                        mapPoints={map_points}
                        address={profile.marketing_gallery_address ?? profile.office_address}
                        profile={profile}
                        content={landing.location}
                    />
                </div>
            </section>

            {/* 04. JURNAL PROYEK & EDUKASI PROPERTI */}
            {articles.length > 0 && (
                <section id="berita" className="border-t border-[#E3DDD3] bg-[#FAF8F4] py-20 md:py-24">
                    <div className="mx-auto max-w-[1280px] px-5 md:px-8 space-y-8">
                        <div className="space-y-2.5">
                            <span className="inline-flex items-center rounded-full bg-[#9A6B3F]/12 px-3 py-1 text-[12px] font-semibold uppercase tracking-[-0.015em] text-[#9A6B3F]">
                                {landing.sections.berita_eyebrow}
                            </span>
                            <h2 className="font-display text-[28px] md:text-[34px] font-extrabold leading-[1.2] tracking-[-0.025em] text-[#1C1B18]">
                                {landing.sections.berita_title}
                            </h2>
                        </div>
                        <JournalSection articles={articles} content={landing.journal} />
                    </div>
                </section>
            )}

            {/* 05. PERTANYAAN UMUM CALON PEMBELI (STICKY FAQ) */}
            {faqs.length > 0 && (
                <section id="faq" className="border-t border-[#E3DDD3] bg-[#FAF8F4] py-20 md:py-24">
                    <div className="mx-auto max-w-[1280px] px-5 md:px-8">
                        <FaqSection
                            faqs={faqs}
                            whatsapp={profile.whatsapp ?? profile.phone}
                            onScheduleClick={() => scrollTo('kontak')}
                            content={landing.faq}
                        />
                    </div>
                </section>
            )}

            {/* 06. SISTEM KONTAK CEPAT & KUNJUNGAN */}
            <section id="kontak" className="border-t border-[#E3DDD3] bg-[#F2EFE9]/70 py-20 md:py-24">
                <div className="mx-auto max-w-[1280px] px-5 md:px-8">
                    <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
                        <div className="lg:col-span-5 space-y-6">
                            <div className="space-y-3">
                                <span className="inline-flex items-center rounded-full bg-[#9A6B3F]/12 px-3 py-1 text-[12px] font-semibold uppercase tracking-[-0.015em] text-[#9A6B3F]">
                                    {landing.sections.kontak_eyebrow}
                                </span>
                                <h2 className="font-display text-[28px] md:text-[34px] font-extrabold leading-[1.2] tracking-[-0.025em] text-[#1C1B18]">
                                    {landing.sections.kontak_title}
                                </h2>
                            </div>

                            <div className="space-y-3 text-[14.5px] text-[#524E46]">
                                <div className="flex items-start gap-3">
                                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#9A6B3F]" />
                                    <span>{profile.marketing_gallery_address ?? profile.office_address}</span>
                                </div>
                                <div className="flex items-center gap-3">
                                    <Clock className="h-4 w-4 shrink-0 text-[#9A6B3F]" />
                                    <span>{profile.marketing_hours ?? 'Setiap Hari · 09.00 – 17.30 WIB'}</span>
                                </div>
                                <div className="flex items-center gap-3">
                                    <Phone className="h-4 w-4 shrink-0 text-[#9A6B3F]" />
                                    <span className="font-mono-tech text-[#1C1B18]">{profile.phone}</span>
                                </div>
                                <div className="flex items-center gap-3">
                                    <Mail className="h-4 w-4 shrink-0 text-[#9A6B3F]" />
                                    <span className="font-mono-tech text-[#1C1B18]">{profile.email}</span>
                                </div>
                            </div>

                            {marketing_contacts.length > 0 && (
                                <div className="space-y-2.5 pt-2">
                                    <div className="text-[12px] font-semibold uppercase tracking-[-0.015em] text-[#9A6B3F]">
                                        {landing.sections.kontak_marketing_heading}
                                    </div>
                                    <div className="space-y-2">
                                        {marketing_contacts.map((agent) => (
                                            <div
                                                key={agent.id}
                                                className="flex items-center justify-between gap-3 rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] px-3.5 py-2.5"
                                            >
                                                <div className="min-w-0">
                                                    <div className="text-xs font-semibold text-[#1C1B18]">{agent.name}</div>
                                                    <div className="text-[11px] text-[#666159]">
                                                        {agent.role_label} · <span className="font-mono-tech">{agent.phone_display}</span>
                                                    </div>
                                                </div>
                                                <a
                                                    href={`https://wa.me/${agent.whatsapp_number.replace(/[^\d]/g, '')}`}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="shrink-0 rounded-full bg-[#1C1B18] px-3 py-1 text-[11px] font-semibold text-[#FAF8F4] hover:bg-[#9A6B3F]"
                                                >
                                                    {landing.unit_card.wa_button_label}
                                                </a>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="lg:col-span-7 rounded-2xl border border-[#E3DDD3] bg-[#FAF8F4] p-6 md:p-8">
                            <InquiryForm compact content={landing.inquiry_form} />
                        </div>
                    </div>
                </div>
            </section>

            {/* Gallery Full-Screen Lightbox */}
            {lightboxItem && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1B18]/92 p-4 backdrop-blur-sm"
                    onClick={() => setLightboxItem(null)}
                >
                    <div
                        className="w-full max-w-5xl rounded-2xl border border-white/15 bg-[#1C1B18] p-4 sm:p-6 text-[#FAF8F4] space-y-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between gap-4">
                            <div className="min-w-0">
                                <div className="font-mono-tech text-[11px] uppercase text-[#D6C2A8]">
                                    {lightboxItem.category}
                                </div>
                                <h3 className="font-display text-2xl font-semibold truncate">{lightboxItem.title}</h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setLightboxItem(null)}
                                className="rounded-lg border border-white/15 bg-white/10 p-2 hover:bg-white/20"
                                aria-label="Tutup lightbox"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>
                        <div className="overflow-hidden rounded-xl bg-black">
                            <img
                                src={resolveAssetUrl(lightboxItem.image_path)}
                                alt={lightboxItem.title}
                                className="aspect-[16/10] w-full object-contain"
                            />
                        </div>
                        {lightboxItem.caption && (
                            <p className="text-sm text-[#E5DFD5]">{lightboxItem.caption}</p>
                        )}
                    </div>
                </div>
            )}

            {/* Detail Unit + Enhanced KPR Simulator Modal */}
            <KprSimulatorModal
                unit={kprUnit?.unit ?? null}
                clusterName={kprUnit?.clusterName}
                profile={profile}
                marketingContacts={marketing_contacts}
                content={landing.kpr_modal}
                waMessageTemplate={landing.unit_card.wa_message_template}
                onClose={() => setKprUnit(null)}
                onOpenTour={() => {
                    if (kprUnit) setTourUnitLabel(kprUnit.clusterName);
                    scrollTo('tur-360');
                }}
                onScheduleVisit={() => scrollTo('kontak')}
            />
        </div>
    );
}
