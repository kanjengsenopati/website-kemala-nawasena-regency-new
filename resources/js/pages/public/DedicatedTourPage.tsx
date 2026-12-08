import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
    ArrowLeft,
    Bath,
    BedDouble,
    Car,
    Check,
    ChevronDown,
    ChevronUp,
    Copy,
    ExternalLink,
    Home,
    Info,
    Layers,
    Maximize,
    MessageCircle,
    Share2,
    X,
} from 'lucide-react';
import { VirtualTour360 } from '../../components/public/VirtualTour360';
import { formatRupiah, publicApi, resolveAssetUrl } from '../../lib/api';
import type { Cluster, HomePayload, MarketingContact, UnitTourRoom, UnitType } from '../../types/domain';

function sanitizeWaNumber(phone: string | null | undefined): string {
    const digits = (phone ?? '').replace(/[^\d]/g, '');
    if (!digits) return '628112577800';
    if (digits.startsWith('0')) return `62${digits.slice(1)}`;
    return digits;
}

export function DedicatedTourPage() {
    const { slug } = useParams<{ slug: string }>();
    const [searchParams, setSearchParams] = useSearchParams();
    const navigate = useNavigate();

    const [home, setHome] = useState<HomePayload | null>(null);
    const [allClusters, setAllClusters] = useState<Cluster[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [drawerOpen, setDrawerOpen] = useState(false);
    const [drawerFloor, setDrawerFloor] = useState<'all' | number>('all');
    const [shareMenuOpen, setShareMenuOpen] = useState(false);
    const [infoOpen, setInfoOpen] = useState(false);
    const [copiedMode, setCopiedMode] = useState<'room' | 'unit' | null>(null);

    useEffect(() => {
        let active = true;
        setLoading(true);
        Promise.all([publicApi.getHome(), publicApi.getClusters().catch(() => [] as Cluster[])])
            .then(async ([homeData, clustersData]) => {
                if (!active) return;
                setHome(homeData);
                const merged: Cluster[] = [...(homeData.featured_clusters ?? [])];
                const featuredIds = new Set(merged.map((c) => c.id));
                const extraClusters = clustersData.filter((c) => !featuredIds.has(c.id));

                // Muat detail klaster non-featured (mis. Ruko Kemala) agar unit_types & tour_rooms tersedia lengkap
                if (extraClusters.length > 0) {
                    const detailedExtras = await Promise.all(
                        extraClusters.map((c) => publicApi.getCluster(c.slug).catch(() => c)),
                    );
                    if (!active) return;
                    merged.push(...detailedExtras);
                }
                setAllClusters(merged);
                setError(null);
            })
            .catch(() => {
                if (!active) return;
                setError('Gagal memuat data Virtual Tour 360°.');
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, []);

    const units: UnitType[] = useMemo(() => {
        const sourceClusters = allClusters.length > 0 ? allClusters : (home?.featured_clusters ?? []);
        const seen = new Set<number>();
        const list: UnitType[] = [];
        for (const c of sourceClusters) {
            if (Array.isArray(c.unit_types)) {
                for (const u of c.unit_types) {
                    if (seen.has(u.id)) continue;
                    seen.add(u.id);
                    list.push({
                        ...u,
                        cluster: u.cluster ?? { id: c.id, name: c.name, slug: c.slug },
                    });
                }
            }
        }
        return list.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    }, [allClusters, home]);

    const activeUnit = useMemo(() => {
        if (!units.length) return null;
        if (!slug) return units[0];
        const lower = slug.toLowerCase();
        const byExact = units.find((u) => u.slug.toLowerCase() === lower);
        if (byExact) return byExact;
        const byClusterOrPrefix = units.find(
            (u) => u.slug.toLowerCase().startsWith(lower) || u.cluster?.slug?.toLowerCase() === lower,
        );
        return byClusterOrPrefix ?? null;
    }, [units, slug]);

    const rooms: UnitTourRoom[] = useMemo(() => {
        if (activeUnit?.tour_rooms && activeUnit.tour_rooms.length > 0) {
            return activeUnit.tour_rooms;
        }
        if (home?.tour_scenes && home.tour_scenes.length > 0) {
            return home.tour_scenes.map((s) => ({
                id: String(s.id),
                name: s.title,
                description: s.description ?? '',
                initial_yaw: 0,
                panorama_image: s.panorama_image,
                hotspots: [],
            }));
        }
        return [];
    }, [activeUnit, home]);

    const requestedRoomId = searchParams.get('room') ?? '';
    const activeRoomId = useMemo(() => {
        if (requestedRoomId && rooms.some((r) => r.id === requestedRoomId)) {
            return requestedRoomId;
        }
        return rooms[0]?.id ?? '';
    }, [requestedRoomId, rooms]);

    const activeRoom = useMemo(
        () => rooms.find((r) => r.id === activeRoomId) ?? rooms[0] ?? null,
        [rooms, activeRoomId],
    );

    const floorLevels = useMemo(() => {
        const set = new Set<number>();
        rooms.forEach((r, idx) => set.add(r.floor_level ?? (idx >= 5 ? 2 : 1)));
        return Array.from(set).sort((a, b) => a - b);
    }, [rooms]);

    const filteredDrawerRooms = useMemo(() => {
        if (drawerFloor === 'all') return rooms;
        return rooms.filter((r, idx) => (r.floor_level ?? (idx >= 5 ? 2 : 1)) === drawerFloor);
    }, [rooms, drawerFloor]);

    const marketingContacts: MarketingContact[] = useMemo(() => {
        return (home?.marketing_contacts ?? []).filter((m) => m.is_active !== false);
    }, [home]);

    useEffect(() => {
        if (!activeUnit) return;
        const roomPart = activeRoom ? ` — ${activeRoom.name}` : '';
        document.title = `Virtual Tour 360° ${activeUnit.name}${roomPart} | Kemala Nawasena Residence`;
    }, [activeUnit, activeRoom]);

    const handleRoomChange = (nextRoomId: string) => {
        setSearchParams(
            (prev) => {
                const next = new URLSearchParams(prev);
                next.set('room', nextRoomId);
                return next;
            },
            { replace: true },
        );
    };

    const handleSwitchUnit = (nextSlug: string) => {
        setDrawerFloor('all');
        setShareMenuOpen(false);
        navigate(`/tour/${encodeURIComponent(nextSlug)}`);
    };

    const getShareUrl = (includeRoom: boolean) => {
        const base = `${window.location.origin}/tour/${encodeURIComponent(activeUnit?.slug ?? slug ?? '')}`;
        if (includeRoom && activeRoom?.id) {
            return `${base}?room=${encodeURIComponent(activeRoom.id)}`;
        }
        return base;
    };

    const copyLink = async (mode: 'room' | 'unit') => {
        const url = getShareUrl(mode === 'room');
        try {
            await navigator.clipboard.writeText(url);
            setCopiedMode(mode);
            window.setTimeout(() => setCopiedMode(null), 2200);
        } catch {
            window.prompt('Salin tautan Virtual Tour 360°:', url);
        }
    };

    const shareToWhatsApp = () => {
        const url = getShareUrl(true);
        const unitName = activeUnit?.name ?? 'Kemala Nawasena Residence';
        const roomLabel = activeRoom ? ` (${activeRoom.name})` : '';
        const text = `Lihat Virtual Tour 3D 360° ${unitName}${roomLabel} di Kemala Nawasena Residence:\n${url}`;
        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
    };

    const openMarketingWa = (contact?: MarketingContact) => {
        const waNum = sanitizeWaNumber(
            contact?.whatsapp_number || contact?.phone_display || home?.profile?.whatsapp || home?.profile?.phone,
        );
        const unitName = activeUnit?.name ?? 'Kemala Nawasena Residence';
        const roomPart = activeRoom ? ` (ruangan ${activeRoom.name})` : '';
        const text = `Halo ${contact?.name || 'Tim Marketing Kemala Nawasena Residence'}, saya baru saja melihat Virtual Tour 360° ${unitName}${roomPart} dan ingin berkonsultasi mengenai ketersediaan unit & jadwal survei.`;
        window.open(`https://wa.me/${waNum}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
    };

    if (loading) {
        return (
            <div className="flex h-[100dvh] w-screen flex-col items-center justify-center gap-3 bg-[#141311] text-[#FAF8F4]">
                <div className="h-9 w-9 animate-spin rounded-full border-2 border-[#9A6B3F] border-t-transparent" />
                <div className="text-xs font-medium tracking-[-0.015em] text-[#C7BCAA]">
                    Menyiapkan Virtual Tour 3D 360°...
                </div>
            </div>
        );
    }

    if (error || !activeUnit || rooms.length === 0) {
        return (
            <div className="flex h-[100dvh] w-screen items-center justify-center bg-[#141311] p-5 text-[#FAF8F4]">
                <div className="w-full max-w-md rounded-3xl border border-white/15 bg-[#1C1B18] p-6 text-center shadow-2xl space-y-4">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#9A6B3F]/20 text-[#E8C9A4]">
                        <Home className="h-6 w-6" />
                    </div>
                    <h1 className="font-display text-xl font-bold">Virtual Tour 360° Tidak Ditemukan</h1>
                    <p className="text-xs text-[#C7BCAA]">
                        {error || 'Tautan tur 360° yang Anda buka belum memiliki ruangan atau sudah dipindahkan.'}
                    </p>
                    <div className="flex flex-wrap justify-center gap-2 pt-2">
                        {units.map((u) => (
                            <button
                                key={u.id}
                                type="button"
                                onClick={() => handleSwitchUnit(u.slug)}
                                className="rounded-xl bg-[#9A6B3F] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#7D5530] cursor-pointer"
                            >
                                {u.name}
                            </button>
                        ))}
                        <Link
                            to="/"
                            className="rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-[#FAF8F4] hover:bg-white/20"
                        >
                            Kembali ke Beranda
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#141311] text-[#FAF8F4] select-none">
            {/* Fullscreen 3D WebGL Pannini Architectural 360° Canvas */}
            <VirtualTour360
                rooms={rooms}
                unitLabel={activeUnit.name}
                floorplanImage={activeUnit.floorplan_image}
                immersiveMode
                controlledRoomId={activeRoomId}
                onRoomChange={handleRoomChange}
            />

            {/* TOP-LEFT FLOATING HUD: Brand + Unit Switcher */}
            <div className="pointer-events-none absolute left-4 top-4 right-4 z-30 flex items-start justify-between gap-2">
                <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-white/15 bg-[#1C1B18]/75 px-3 py-2 shadow-2xl backdrop-blur-md max-w-[65%] sm:max-w-md">
                    <Link
                        to={activeUnit.cluster?.slug ? `/hunian/${encodeURIComponent(activeUnit.cluster.slug)}` : '/hunian'}
                        title="Kembali ke halaman detail unit"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-[#FAF8F4] hover:bg-[#9A6B3F] transition"
                    >
                        <ArrowLeft className="h-4 w-4" />
                    </Link>

                    <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                            <span className="hidden sm:inline text-[10px] font-bold uppercase tracking-[-0.015em] text-[#E8C9A4]">
                                Kemala Nawasena
                            </span>
                            <span className="hidden sm:inline text-white/30">·</span>
                            {units.length > 1 ? (
                                <select
                                    aria-label="Pilih tipe unit"
                                    value={activeUnit.slug}
                                    onChange={(e) => handleSwitchUnit(e.target.value)}
                                    className="max-w-[155px] truncate rounded-md bg-transparent font-display text-sm font-bold text-[#FAF8F4] focus:outline-none cursor-pointer"
                                >
                                    {units.map((u) => (
                                        <option key={u.id} value={u.slug} className="bg-[#1C1B18] text-[#FAF8F4]">
                                            {u.name}
                                        </option>
                                    ))}
                                </select>
                            ) : (
                                <span className="font-display text-sm font-bold truncate">{activeUnit.name}</span>
                            )}
                        </div>
                        {activeRoom && (
                            <div className="text-[11px] text-[#C7BCAA] truncate">
                                {activeRoom.floor_label || 'Lantai 1'} · {activeRoom.name}
                            </div>
                        )}
                    </div>
                </div>

                {/* TOP-RIGHT FLOATING HUD: Share Link + Info Unit & WA */}
                <div className="pointer-events-auto relative flex items-center gap-2 shrink-0">
                    {/* Share Button & Dropdown */}
                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => {
                                setShareMenuOpen((v) => !v);
                                setInfoOpen(false);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-2xl border border-white/15 bg-[#1C1B18]/75 px-3 py-2 text-xs font-semibold text-[#FAF8F4] shadow-2xl backdrop-blur-md hover:bg-[#1C1B18]/95 transition cursor-pointer"
                        >
                            {copiedMode ? (
                                <>
                                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                                    <span className="text-emerald-300">Tersalin</span>
                                </>
                            ) : (
                                <>
                                    <Share2 className="h-3.5 w-3.5 text-[#E8C9A4]" />
                                    <span className="hidden sm:inline">Bagikan</span>
                                </>
                            )}
                        </button>

                        {shareMenuOpen && (
                            <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-white/15 bg-[#1C1B18]/95 p-2 text-xs text-[#FAF8F4] shadow-2xl backdrop-blur-xl space-y-1">
                                <button
                                    type="button"
                                    onClick={() => {
                                        void copyLink('room');
                                        setShareMenuOpen(false);
                                    }}
                                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left hover:bg-white/10 transition cursor-pointer"
                                >
                                    <Copy className="h-3.5 w-3.5 text-[#E8C9A4]" />
                                    <span className="truncate">Salin Link Ruangan Ini</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        void copyLink('unit');
                                        setShareMenuOpen(false);
                                    }}
                                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left hover:bg-white/10 transition cursor-pointer"
                                >
                                    <Copy className="h-3.5 w-3.5 text-[#C7BCAA]" />
                                    <span className="truncate">Salin Link Unit ({activeUnit.name})</span>
                                </button>
                                <div className="my-1 h-px bg-white/10" />
                                <button
                                    type="button"
                                    onClick={() => {
                                        shareToWhatsApp();
                                        setShareMenuOpen(false);
                                    }}
                                    className="flex w-full items-center gap-2 rounded-xl bg-emerald-600/20 px-3 py-2 text-left font-semibold text-emerald-300 hover:bg-emerald-600/35 transition cursor-pointer"
                                >
                                    <MessageCircle className="h-3.5 w-3.5" />
                                    <span>Bagikan via WhatsApp</span>
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Info Unit & WA Button */}
                    <button
                        type="button"
                        onClick={() => {
                            setInfoOpen((v) => !v);
                            setShareMenuOpen(false);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-2xl border border-[#E8C9A4]/35 bg-[#9A6B3F]/90 px-3.5 py-2 text-xs font-semibold text-white shadow-2xl backdrop-blur-md hover:bg-[#7D5530] transition cursor-pointer"
                    >
                        <Info className="h-3.5 w-3.5" />
                        <span>Info Unit &amp; WA</span>
                    </button>
                </div>
            </div>

            {/* GLASSMORPHIC INFO UNIT & WA DRAWER/POPOVER */}
            {infoOpen && (
                <div className="fixed inset-0 z-40 flex items-center justify-end bg-black/45 p-4 backdrop-blur-[2px]" onClick={() => setInfoOpen(false)}>
                    <div
                        className="w-full max-w-sm rounded-3xl border border-white/15 bg-[#1C1B18]/95 p-5 text-[#FAF8F4] shadow-2xl backdrop-blur-xl space-y-4 max-h-[90dvh] overflow-y-auto"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
                            <div className="min-w-0">
                                <div className="text-[11px] font-bold uppercase tracking-[-0.015em] text-[#E8C9A4]">
                                    Kemala Nawasena Residence
                                </div>
                                <h2 className="font-display text-xl font-bold truncate">{activeUnit.name}</h2>
                                {activeUnit.price ? (
                                    <div className="mt-1 text-base font-bold text-emerald-400 tabular-nums">
                                        {formatRupiah(activeUnit.price)}
                                    </div>
                                ) : null}
                            </div>
                            <button
                                type="button"
                                onClick={() => setInfoOpen(false)}
                                aria-label="Tutup info unit"
                                className="rounded-xl border border-white/15 bg-white/10 p-1.5 text-[#C7BCAA] hover:text-white cursor-pointer"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        {/* Spesifikasi Ringkas */}
                        <div className="grid grid-cols-2 gap-2 text-xs">
                            <div className="rounded-2xl border border-white/10 bg-white/5 p-2.5">
                                <div className="text-[10px] font-semibold uppercase text-[#C7BCAA]">Luas Tanah / Bangunan</div>
                                <div className="mt-1 inline-flex items-center gap-1.5 font-semibold text-white">
                                    <Maximize className="h-3.5 w-3.5 text-[#E8C9A4]" />
                                    {activeUnit.land_area_sqm ?? '-'} / {activeUnit.building_area_sqm ?? '-'} m²
                                </div>
                            </div>
                            <div className="rounded-2xl border border-white/10 bg-white/5 p-2.5">
                                <div className="text-[10px] font-semibold uppercase text-[#C7BCAA]">Kamar Tidur</div>
                                <div className="mt-1 inline-flex items-center gap-1.5 font-semibold text-white">
                                    <BedDouble className="h-3.5 w-3.5 text-[#E8C9A4]" />
                                    {activeUnit.bedrooms ?? '-'} KT
                                </div>
                            </div>
                            <div className="rounded-2xl border border-white/10 bg-white/5 p-2.5">
                                <div className="text-[10px] font-semibold uppercase text-[#C7BCAA]">Kamar Mandi</div>
                                <div className="mt-1 inline-flex items-center gap-1.5 font-semibold text-white">
                                    <Bath className="h-3.5 w-3.5 text-[#E8C9A4]" />
                                    {activeUnit.bathrooms ?? '-'} KM
                                </div>
                            </div>
                            <div className="rounded-2xl border border-white/10 bg-white/5 p-2.5">
                                <div className="text-[10px] font-semibold uppercase text-[#C7BCAA]">Carport</div>
                                <div className="mt-1 inline-flex items-center gap-1.5 font-semibold text-white">
                                    <Car className="h-3.5 w-3.5 text-[#E8C9A4]" />
                                    {activeUnit.carports ?? 1} Mobil
                                </div>
                            </div>
                        </div>

                        {activeUnit.specifications_summary && (
                            <p className="text-xs leading-relaxed text-[#D7D0C4]">
                                {activeUnit.specifications_summary}
                            </p>
                        )}

                        {/* Kontak WhatsApp Marketing */}
                        <div className="space-y-2 border-t border-white/10 pt-3">
                            <div className="text-[11px] font-bold uppercase tracking-[-0.015em] text-[#E8C9A4]">
                                Hubungi Marketing via WhatsApp
                            </div>
                            {marketingContacts.length > 0 ? (
                                <div className="space-y-1.5">
                                    {marketingContacts.slice(0, 3).map((mc) => (
                                        <button
                                            key={mc.id}
                                            type="button"
                                            onClick={() => openMarketingWa(mc)}
                                            className="flex w-full items-center justify-between gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-600/15 px-3 py-2 text-left text-xs hover:bg-emerald-600/30 transition cursor-pointer"
                                        >
                                            <div className="min-w-0">
                                                <div className="font-semibold text-white truncate">{mc.name}</div>
                                                <div className="text-[11px] text-emerald-200/80">{mc.phone_display}</div>
                                            </div>
                                            <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white">
                                                <MessageCircle className="h-3 w-3" /> Chat WA
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => openMarketingWa()}
                                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 transition cursor-pointer"
                                >
                                    <MessageCircle className="h-4 w-4" /> Chat WhatsApp Marketing
                                </button>
                            )}
                        </div>

                        <div className="border-t border-white/10 pt-3">
                            <Link
                                to={activeUnit.cluster?.slug ? `/hunian/${encodeURIComponent(activeUnit.cluster.slug)}` : '/hunian'}
                                className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold text-[#FAF8F4] hover:bg-white/20 transition"
                            >
                                <ExternalLink className="h-3.5 w-3.5" />
                                Lihat Halaman Detail &amp; Simulasi KPR
                            </Link>
                        </div>
                    </div>
                </div>
            )}

            {/* BOTTOM-CENTER COLLAPSIBLE ROOM THUMBNAIL DRAWER (Koma-style) */}
            <div className="pointer-events-none absolute inset-x-0 bottom-4 z-20 flex flex-col items-center px-4">
                <div className="pointer-events-auto flex flex-col items-center gap-2 max-w-full">
                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={() => setDrawerOpen((v) => !v)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#1C1B18]/80 px-4 py-1.5 text-xs font-semibold text-[#FAF8F4] shadow-2xl backdrop-blur-md hover:bg-[#1C1B18] transition cursor-pointer"
                        >
                            <Layers className="h-3.5 w-3.5 text-[#E8C9A4]" />
                            <span>Ruangan ({rooms.length})</span>
                            {drawerOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
                        </button>

                        {drawerOpen && floorLevels.length > 1 && (
                            <div className="inline-flex items-center gap-0.5 rounded-full border border-white/15 bg-[#1C1B18]/80 p-0.5 backdrop-blur-md">
                                <button
                                    type="button"
                                    onClick={() => setDrawerFloor('all')}
                                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                                        drawerFloor === 'all' ? 'bg-[#9A6B3F] text-white' : 'text-[#C7BCAA] hover:text-white'
                                    }`}
                                >
                                    Semua
                                </button>
                                {floorLevels.map((lvl) => (
                                    <button
                                        key={lvl}
                                        type="button"
                                        onClick={() => setDrawerFloor(lvl)}
                                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                                            drawerFloor === lvl ? 'bg-[#9A6B3F] text-white' : 'text-[#C7BCAA] hover:text-white'
                                        }`}
                                    >
                                        Lt. {lvl}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {drawerOpen && (
                        <div className="w-[92vw] max-w-2xl overflow-x-auto rounded-2xl border border-white/15 bg-[#1C1B18]/80 p-2.5 shadow-2xl backdrop-blur-md">
                            <div className="flex items-center gap-2.5">
                                {filteredDrawerRooms.map((room, idx) => {
                                    const isActive = room.id === activeRoomId;
                                    const code = String(rooms.findIndex((r) => r.id === room.id) + 1 || idx + 1).padStart(2, '0');
                                    return (
                                        <button
                                            key={room.id}
                                            type="button"
                                            onClick={() => handleRoomChange(room.id)}
                                            className={`group relative h-20 w-36 shrink-0 overflow-hidden rounded-xl border text-left transition cursor-pointer ${
                                                isActive
                                                    ? 'border-[#E8C9A4] ring-2 ring-[#9A6B3F]'
                                                    : 'border-white/15 opacity-80 hover:opacity-100'
                                            }`}
                                        >
                                            <img
                                                src={resolveAssetUrl(room.panorama_image, '/assets/panoramas/real/pano-real-tamu.jpg')}
                                                alt={room.name}
                                                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                                            />
                                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                                            <div className="absolute left-1.5 top-1.5 rounded-md bg-black/65 px-1.5 py-0.5 font-mono-tech text-[9px] font-bold text-[#E8C9A4]">
                                                {code} · Lt.{room.floor_level ?? 1}
                                            </div>
                                            <div className="absolute inset-x-1.5 bottom-1.5 truncate text-[11px] font-semibold text-white">
                                                {room.name}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
