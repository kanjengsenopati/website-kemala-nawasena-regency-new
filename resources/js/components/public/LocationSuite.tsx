import { useState } from 'react';
import { ExternalLink, MapPin, Navigation, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import {
    DEFAULT_GOOGLE_MAPS_LAT,
    DEFAULT_GOOGLE_MAPS_LNG,
    DEFAULT_GOOGLE_MAPS_ZOOM,
    DEFAULT_LANDING_CONTENT,
} from '../../lib/landingContent';
import type { CompanyProfile, LandingContent, MapPoint } from '../../types/domain';

const FALLBACK_POINTS: MapPoint[] = [
    { id: 1, name: 'Kemala Nawasena Residence', map_layer: 'access', category: 'Klaster', distance_label: '0 menit (Lokasi)', description: 'Jl. Merak 74C, Mangunsari, Sidomukti, Kota Salatiga.', x_percent: 48, y_percent: 52, sort_order: 1, is_published: true },
    { id: 2, name: 'Gerbang Tol Salatiga (Tingkir)', map_layer: 'access', category: 'Transportasi', distance_label: '9 menit · 4,8 km', description: 'Akses langsung Tol Trans-Jawa Semarang–Solo.', x_percent: 78, y_percent: 34, sort_order: 2, is_published: true },
    { id: 3, name: 'Zona TYPE TANAKA', map_layer: 'masterplan', category: 'Klaster', distance_label: '15 Unit · 95/70', description: 'Hunian 2 lantai minimalis elegan.', x_percent: 28, y_percent: 35, sort_order: 1, is_published: true },
];

export function LocationSuite({
    mapPoints = [],
    address,
    profile,
    content,
}: {
    mapPoints?: MapPoint[];
    address?: string | null;
    profile?: CompanyProfile | null;
    content?: LandingContent['location'];
}) {
    const copy = content ?? DEFAULT_LANDING_CONTENT.location;
    const mapLat = profile?.google_maps_lat?.trim() || DEFAULT_GOOGLE_MAPS_LAT;
    const mapLng = profile?.google_maps_lng?.trim() || DEFAULT_GOOGLE_MAPS_LNG;
    const mapZoom = profile?.google_maps_zoom ?? DEFAULT_GOOGLE_MAPS_ZOOM;
    const mapRouteUrl = profile?.google_maps_url?.trim() || `https://maps.google.com/?q=${mapLat},${mapLng}`;
    const mapEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(`${mapLat},${mapLng}`)}&z=${mapZoom}&output=embed`;
    const coordsDisplay = `${Number(mapLat).toFixed(6)}, ${Number(mapLng).toFixed(6)}`;
    const brandName = profile?.brand_name ?? 'Kemala Nawasena Residence';

    const allPoints = mapPoints.length > 0 ? mapPoints : FALLBACK_POINTS;
    const accessPoints = allPoints.filter((p) => p.map_layer === 'access');
    const masterplanPoints = allPoints.filter((p) => p.map_layer === 'masterplan');

    const [activeTab, setActiveTab] = useState<'gmaps' | 'access' | 'masterplan'>('gmaps');
    const [poiCategory, setPoiCategory] = useState<string>('Semua');
    const [zoom, setZoom] = useState(1);
    const [selectedId, setSelectedId] = useState<number | null>(null);

    const activePool = activeTab === 'masterplan' ? masterplanPoints : accessPoints;
    const filtered = poiCategory === 'Semua' ? activePool : activePool.filter((p) => p.category === poiCategory);
    const selectedPoint = filtered.find((p) => p.id === selectedId) ?? filtered[0] ?? activePool[0];
    const categories = ['Semua', ...Array.from(new Set(activePool.map((p) => p.category)))];

    return (
        <div className="space-y-6">
            {/* Segmented Tab Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex max-w-full flex-nowrap sm:flex-wrap gap-1 overflow-x-auto no-scrollbar rounded-xl border border-[#E3DDD3] bg-[#F2EFE9] p-1">
                    {[
                        { key: 'gmaps', label: copy.tab_gmaps },
                        { key: 'access', label: copy.tab_access },
                        { key: 'masterplan', label: copy.tab_masterplan },
                    ].map((t) => (
                        <button
                            key={t.key}
                            type="button"
                            onClick={() => {
                                setActiveTab(t.key as 'gmaps' | 'access' | 'masterplan');
                                setPoiCategory('Semua');
                                setSelectedId(null);
                                setZoom(1);
                            }}
                            className={`shrink-0 whitespace-nowrap rounded-lg px-4 py-2 text-[13px] font-semibold transition cursor-pointer ${
                                activeTab === t.key
                                    ? 'bg-[#1C1B18] text-[#FAF8F4]'
                                    : 'text-[#666159] hover:text-[#1C1B18]'
                            }`}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>
                <a
                    href={mapRouteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#9A6B3F] hover:text-[#1C1B18]"
                >
                    <Navigation className="h-3.5 w-3.5" />
                    {copy.route_button_label}
                    <ExternalLink className="h-3.5 w-3.5" />
                </a>
            </div>

            {/* 12-Column Split: Map Canvas (8) + Synced Sidebar (4) */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-8">
                    {activeTab === 'gmaps' ? (
                        <div className="overflow-hidden rounded-2xl border border-[#E3DDD3] bg-[#FAF8F4]">
                            <iframe
                                title={`Lokasi ${brandName}`}
                                src={mapEmbedUrl}
                                className="min-h-[300px] md:min-h-[430px] w-full border-0"
                                loading="lazy"
                                referrerPolicy="no-referrer-when-downgrade"
                            />
                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E3DDD3] px-5 py-3.5 text-[12px]">
                                <div>
                                    <span className="font-mono-tech text-[#9A6B3F]">
                                        {Number.isNaN(Number(mapLat)) || Number.isNaN(Number(mapLng))
                                            ? `${mapLat}, ${mapLng}`
                                            : coordsDisplay}
                                    </span>
                                    <span className="mx-2 text-[#E3DDD3]">·</span>
                                    <span className="text-[#666159]">
                                        {address ?? 'Jl. Merak 74C, Mangunsari, Sidomukti, Kota Salatiga'}
                                    </span>
                                </div>
                                <a
                                    href={mapRouteUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="font-semibold text-[#9A6B3F] hover:underline"
                                >
                                    {copy.route_inline_label}
                                </a>
                            </div>
                        </div>
                    ) : (
                        <div className="rounded-2xl border border-[#E3DDD3] bg-[#F2EFE9] p-4 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap gap-1.5">
                                    {categories.map((c) => (
                                        <button
                                            key={c}
                                            type="button"
                                            onClick={() => setPoiCategory(c)}
                                            className={`rounded-full px-3 py-1 text-[11px] font-semibold transition cursor-pointer ${
                                                poiCategory === c
                                                    ? 'bg-[#1C1B18] text-[#FAF8F4]'
                                                    : 'border border-[#E3DDD3] bg-white text-[#666159] hover:border-[#9A6B3F]'
                                            }`}
                                        >
                                            {c}
                                        </button>
                                    ))}
                                </div>
                                <div className="flex items-center gap-1">
                                    <button type="button" onClick={() => setZoom((z) => Math.min(1.5, z + 0.15))} className="rounded-lg border border-[#E3DDD3] bg-white p-1.5 shadow-sm"><ZoomIn className="h-3.5 w-3.5" /></button>
                                    <button type="button" onClick={() => setZoom((z) => Math.max(0.85, z - 0.15))} className="rounded-lg border border-[#E3DDD3] bg-white p-1.5 shadow-sm"><ZoomOut className="h-3.5 w-3.5" /></button>
                                    <button type="button" onClick={() => setZoom(1)} className="rounded-lg border border-[#E3DDD3] bg-white p-1.5 shadow-sm"><RotateCcw className="h-3.5 w-3.5" /></button>
                                </div>
                            </div>

                            <div className="relative h-[360px] overflow-hidden rounded-xl border border-[#E3DDD3] bg-[#FAF8F4]">
                                <span className="pointer-events-none absolute left-3 top-3 z-20 rounded-lg border border-[#E3DDD3] bg-[#FAF8F4]/95 px-2.5 py-1 font-mono-tech text-[10px] text-[#666159]">
                                    {activeTab === 'access' ? copy.access_scale_label : copy.masterplan_scale_label}
                                </span>
                                <div style={{ transform: `scale(${zoom})` }} className="relative h-full w-full transition-transform duration-200">
                                    {activeTab === 'access' ? (
                                        <svg viewBox="0 0 800 360" className="h-full w-full">
                                            <path d="M0 190 Q240 160 400 185 T800 140" stroke="#E5DFD4" strokeWidth="14" fill="none" />
                                            <path d="M370 0 Q390 180 420 360" stroke="#E5DFD4" strokeWidth="10" fill="none" />
                                            <path d="M580 0 L670 360" stroke="#C4D6C0" strokeWidth="8" fill="none" />
                                            <circle cx="384" cy="187" r="95" stroke="#9A6B3F" strokeOpacity="0.25" strokeDasharray="4 4" fill="none" />
                                            <circle cx="384" cy="187" r="165" stroke="#9A6B3F" strokeOpacity="0.16" strokeDasharray="4 4" fill="none" />
                                        </svg>
                                    ) : (
                                        <svg viewBox="0 0 800 360" className="h-full w-full">
                                            <rect x="36" y="28" width="728" height="304" rx="18" fill="#EAE4D8" stroke="#C9BFA9" strokeWidth="2" />
                                            <path d="M36 185 Q400 155 764 190" stroke="#DFE9DC" strokeWidth="32" fill="none" />
                                            <rect x="84" y="56" width="245" height="100" rx="10" fill="#FAF8F4" stroke="#C9BFA9" />
                                            <rect x="440" y="56" width="265" height="105" rx="10" fill="#FAF8F4" stroke="#C9BFA9" />
                                            <rect x="108" y="210" width="265" height="96" rx="10" fill="#FAF8F4" stroke="#C9BFA9" />
                                            <rect x="460" y="210" width="235" height="96" rx="10" fill="#DFE9DC" stroke="#B4C7AE" />
                                        </svg>
                                    )}

                                    {filtered.map((pt) => {
                                        const isActive = selectedPoint?.id === pt.id;
                                        return (
                                            <button
                                                key={pt.id}
                                                type="button"
                                                onClick={() => setSelectedId(pt.id)}
                                                style={{ left: `${pt.x_percent}%`, top: `${pt.y_percent}%` }}
                                                className={`absolute -translate-x-1/2 -translate-y-1/2 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow transition cursor-pointer ${
                                                    isActive
                                                        ? 'bg-[#9A6B3F] text-[#FAF8F4] ring-4 ring-[#9A6B3F]/25 z-20'
                                                        : 'bg-[#1C1B18] text-[#FAF8F4] hover:bg-[#9A6B3F] z-10'
                                                }`}
                                            >
                                                <MapPin className="h-3 w-3 shrink-0" />
                                                <span className="whitespace-nowrap">{pt.name}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Right Synced POI Sidebar */}
                <div className="lg:col-span-4 rounded-2xl border border-[#E3DDD3] bg-[#FAF8F4] p-5 flex flex-col justify-between space-y-4">
                    <div className="space-y-3">
                        <div>
                            <div className="font-mono-tech text-[11px] uppercase text-[#9A6B3F]">
                                {activeTab === 'masterplan' ? copy.sidebar_masterplan_heading : copy.sidebar_access_heading}
                            </div>
                            <h3 className="mt-1 font-display text-2xl font-semibold text-[#1C1B18]">
                                {selectedPoint?.name ?? brandName}
                            </h3>
                            {selectedPoint?.distance_label && (
                                <div className="mt-0.5 font-mono-tech text-xs text-[#9A6B3F]">
                                    {selectedPoint.distance_label}
                                </div>
                            )}
                            {selectedPoint?.description && (
                                <p className="mt-1.5 text-[12px] leading-relaxed text-[#666159]">
                                    {selectedPoint.description}
                                </p>
                            )}
                        </div>

                        <div className="max-h-[260px] space-y-1.5 overflow-y-auto border-t border-[#E3DDD3] pt-3 pr-1">
                            {filtered.map((pt) => (
                                <button
                                    key={pt.id}
                                    type="button"
                                    onClick={() => setSelectedId(pt.id)}
                                    className={`w-full flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-[12px] transition cursor-pointer ${
                                        selectedPoint?.id === pt.id
                                            ? 'border-[#9A6B3F] bg-[#F2EFE9] font-semibold text-[#1C1B18]'
                                            : 'border-[#E3DDD3] bg-white/70 text-[#666159] hover:bg-[#F2EFE9]'
                                    }`}
                                >
                                    <span className="truncate">{pt.name}</span>
                                    <span className="font-mono-tech shrink-0 text-[10px] text-[#9A6B3F]">
                                        {pt.distance_label?.split('·')[0] ?? pt.category}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-[#E3DDD3] pt-3 font-mono-tech text-[11px] text-[#666159]">
                        <span>Total titik terdata</span>
                        <span className="font-semibold text-[#1C1B18]">{filtered.length} Lokasi</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
