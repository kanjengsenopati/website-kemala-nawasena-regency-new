import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
    ArrowDownRight,
    ArrowUpRight,
    Compass,
    Crosshair,
    DoorOpen,
    Eye,
    EyeOff,
    Info,
    Layers,
    Map as MapIcon,
    Maximize2,
    Minimize2,
    Navigation,
    Pause,
    Play,
    Plus,
    RotateCcw,
    ZoomIn,
    ZoomOut,
} from 'lucide-react';
import { resolveAssetUrl } from '../../lib/api';
import {
    computeContainedFrame,
    createSeamFeatheredUrl,
    getCachedImageDimensions,
    percentToYawPitch,
    probeImageDimensions,
    resolveFlatHotspotPercent,
    type ImageDimensions,
} from '../../lib/tourMedia';
import type {
    TourHotspotKind,
    UnitTourHotspot,
    UnitTourRoom,
    VirtualTourScene,
} from '../../types/domain';

interface VirtualTour360Props {
    rooms?: UnitTourRoom[] | null;
    scenes?: VirtualTourScene[];
    unitLabel?: string;
    floorplanImage?: string | null;
    onScheduleClick?: () => void;
    editorMode?: boolean;
    controlledRoomId?: string;
    onRoomChange?: (roomId: string) => void;
    placingMarker?: boolean;
    onTogglePlacingMarker?: (active: boolean) => void;
    onPlaceMarker3D?: (coords: { yaw: number; pitch: number; x: number; y: number }) => void;
    onSetInitialYaw?: (yaw: number) => void;
}

interface NormalizedHotspot {
    id: string;
    label: string;
    target_room_id: string;
    yaw: number;
    pitch: number;
    x: number | null;
    y: number | null;
    kind: TourHotspotKind;
    target_yaw: number | null;
}

interface NormalizedRoom {
    id: string;
    code: string;
    name: string;
    description: string;
    panorama_image: string;
    initial_yaw: number;
    floor_level: number;
    floor_label: string;
    zone: 'outdoor' | 'indoor';
    floorplan_x: number;
    floorplan_y: number;
    floorplan_image: string | null;
    hotspots: NormalizedHotspot[];
}

function getDefaultFloorplan(level: number, fallback?: string | null): string | null {
    if (level === 1) return '/assets/arch/floorplan-lantai-1.svg';
    if (level === 2) return '/assets/arch/floorplan-lantai-2.svg';
    return fallback ?? null;
}

function normalizeLegacyImage(url: string): string {
    if (url.endsWith('pano-dining.svg')) return '/assets/panoramas/real/pano-real-dapur.jpg';
    if (url.endsWith('pano-master.svg')) return '/assets/panoramas/real/pano-real-kamar-utama.jpg';
    return url;
}

function modPositive(val: number, mod: number): number {
    return ((val % mod) + mod) % mod;
}

const COMPASS_DIRS = ['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'];

export function VirtualTour360({
    rooms,
    scenes = [],
    unitLabel = 'Kemala Nawasena Residence',
    floorplanImage = null,
    onScheduleClick,
    editorMode = false,
    controlledRoomId,
    onRoomChange,
    placingMarker = false,
    onTogglePlacingMarker,
    onPlaceMarker3D,
    onSetInitialYaw,
}: VirtualTour360Props) {
    const normalizedRooms: NormalizedRoom[] = useMemo(() => {
        if (rooms && rooms.length > 0) {
            return rooms.map((room, idx) => {
                const floorLevel = Math.max(1, Number(room.floor_level ?? 1));
                return {
                    id: room.id || `room-${idx + 1}`,
                    code: String(idx + 1).padStart(2, '0'),
                    name: room.name || `Ruang ${idx + 1}`,
                    description: room.description || '',
                    panorama_image: normalizeLegacyImage(
                        room.panorama_image || '/assets/panoramas/real/pano-real-tamu.jpg',
                    ),
                    initial_yaw: Number(room.initial_yaw ?? 0),
                    floor_level: floorLevel,
                    floor_label: room.floor_label || `Lantai ${floorLevel}`,
                    zone: room.zone === 'outdoor' ? 'outdoor' : 'indoor',
                    floorplan_x: Number(room.floorplan_x ?? Math.min(86, 20 + (idx % 4) * 20)),
                    floorplan_y: Number(room.floorplan_y ?? (idx % 2 === 0 ? 38 : 66)),
                    floorplan_image: room.floorplan_image ?? getDefaultFloorplan(floorLevel, floorplanImage),
                    hotspots: (room.hotspots ?? []).map((hs: UnitTourHotspot, hIdx: number) => ({
                        id: hs.id || `hs-${idx}-${hIdx}`,
                        label: hs.label,
                        target_room_id: hs.target_room_id,
                        yaw: Number(hs.yaw ?? 0),
                        pitch: Number(hs.pitch ?? -12),
                        x: hs.x != null ? Number(hs.x) : null,
                        y: hs.y != null ? Number(hs.y) : null,
                        kind: (hs.kind ?? 'walk') as TourHotspotKind,
                        target_yaw: hs.target_yaw != null ? Number(hs.target_yaw) : null,
                    })),
                };
            });
        }

        return scenes.map((sc, idx) => {
            const targetScene = scenes.find((s) => s.room_code === sc.hotspot_target_code);
            return {
                id: `scene-${sc.id}`,
                code: sc.room_code || String(idx + 1).padStart(2, '0'),
                name: sc.title,
                description: sc.description ?? '',
                panorama_image: normalizeLegacyImage(
                    sc.panorama_image || '/assets/panoramas/real/pano-real-tamu.jpg',
                ),
                initial_yaw: 0,
                floor_level: 1,
                floor_label: 'Lantai 1',
                zone: 'indoor',
                floorplan_x: sc.floorplan_x ?? 40,
                floorplan_y: sc.floorplan_y ?? 50,
                floorplan_image: getDefaultFloorplan(1, floorplanImage),
                hotspots:
                    sc.hotspot_label && targetScene
                        ? [
                              {
                                  id: `legacy-hs-${sc.id}`,
                                  label: sc.hotspot_label,
                                  target_room_id: `scene-${targetScene.id}`,
                                  yaw: sc.hotspot_yaw ?? 35,
                                  pitch: sc.hotspot_pitch ?? -12,
                                  x: null,
                                  y: null,
                                  kind: 'walk',
                                  target_yaw: null,
                              },
                          ]
                        : [],
            };
        });
    }, [rooms, scenes, floorplanImage]);

    const unitSignature = useMemo(() => {
        const roomSig = normalizedRooms.map((r) => `${r.id}:${r.panorama_image}`).join('|');
        return `${unitLabel}::${roomSig}`;
    }, [unitLabel, normalizedRooms]);

    const [roomSelection, setRoomSelection] = useState<{ unitSig: string; roomId: string }>(() => ({
        unitSig: unitSignature,
        roomId: normalizedRooms[0]?.id ?? '',
    }));

    const activeRoomId =
        controlledRoomId && normalizedRooms.some((r) => r.id === controlledRoomId)
            ? controlledRoomId
            : roomSelection.unitSig === unitSignature
              ? roomSelection.roomId
              : (normalizedRooms[0]?.id ?? '');

    const unitSignatureRef = useRef(unitSignature);
    unitSignatureRef.current = unitSignature;
    const onRoomChangeRef = useRef(onRoomChange);
    onRoomChangeRef.current = onRoomChange;

    const setActiveRoomId = (nextRoomId: string) => {
        setRoomSelection({ unitSig: unitSignatureRef.current, roomId: nextRoomId });
        onRoomChangeRef.current?.(nextRoomId);
    };

    const activeRoom = useMemo(
        () => normalizedRooms.find((r) => r.id === activeRoomId) ?? normalizedRooms[0],
        [normalizedRooms, activeRoomId],
    );

    const [viewMode, setViewMode] = useState<'pano360' | 'full'>('pano360');
    const [autoRotate, setAutoRotate] = useState(false);
    const [showControls, setShowControls] = useState(true);
    const [showDenah, setShowDenah] = useState(true);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isTransitioning, setIsTransitioning] = useState(false);
    const [stageSize, setStageSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
    const [imgDims, setImgDims] = useState<ImageDimensions | null>(null);
    const [displayUrl, setDisplayUrl] = useState<string>('');
    const [prevDisplayUrl, setPrevDisplayUrl] = useState<string | null>(null);

    const resolvedUrl = useMemo(() => {
        if (!activeRoom) return '';
        return resolveAssetUrl(activeRoom.panorama_image, '/assets/panoramas/real/pano-real-tamu.jpg');
    }, [activeRoom]);

    const floorLevels = useMemo(() => {
        const map = new Map<number, string>();
        normalizedRooms.forEach((r) => {
            if (!map.has(r.floor_level)) map.set(r.floor_level, r.floor_label);
        });
        return Array.from(map.entries())
            .sort((a, b) => a[0] - b[0])
            .map(([level, label]) => ({ level, label }));
    }, [normalizedRooms]);

    const activeFloorRooms = useMemo(
        () => normalizedRooms.filter((r) => r.floor_level === (activeRoom?.floor_level ?? 1)),
        [normalizedRooms, activeRoom],
    );

    // Refs for zero-re-render 60fps horizontal panoramic loop
    const stageRef = useRef<HTMLDivElement | null>(null);
    const stripRef = useRef<HTMLDivElement | null>(null);
    const compassElRef = useRef<HTMLSpanElement | null>(null);
    const radarConeRef = useRef<SVGPolygonElement | null>(null);
    const hotspotElsRef = useRef<Record<string, HTMLButtonElement | null>>({});
    const activeRoomRef = useRef<NormalizedRoom | undefined>(activeRoom);
    activeRoomRef.current = activeRoom;
    const viewModeRef = useRef(viewMode);
    viewModeRef.current = viewMode;
    const autoRotateRef = useRef(autoRotate);
    autoRotateRef.current = autoRotate;
    const navSeqRef = useRef(0);
    const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);

    const imgRatio = useMemo(() => {
        if (imgDims && imgDims.width > 0 && imgDims.height > 0) {
            return Math.max(1.2, imgDims.width / imgDims.height);
        }
        return 2.0;
    }, [imgDims]);

    const stageW = stageSize.width || 960;
    const stageH = stageSize.height || 520;
    // Tile fills 100% height and is at least as wide as the stage (or wider for wide/360 panoramas)
    const tileWidth = Math.max(Math.round(stageW * 1.15), Math.round(stageH * imgRatio));

    const layoutRef = useRef({ stageW, stageH, tileWidth });
    layoutRef.current = { stageW, stageH, tileWidth };

    // Continuous 360° horizontal state (lon in degrees, 0° = center of photo)
    const panoStateRef = useRef({
        lon: 0,
        targetLon: 0,
        zoom: 1,
        targetZoom: 1,
        panY: 0,
        targetPanY: 0,
        isDragging: false,
        startX: 0,
        startY: 0,
        startLon: 0,
        startPanY: 0,
        pinchDist: 0,
    });

    // ResizeObserver for responsive & fullscreen sizing
    useLayoutEffect(() => {
        const el = stageRef.current;
        if (!el) return;
        const update = () => {
            const w = el.clientWidth;
            const h = el.clientHeight;
            setStageSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
        };
        update();
        const obs = new ResizeObserver(update);
        obs.observe(el);
        return () => obs.disconnect();
    }, []);

    // Probe image dimensions & build cosine-seam-feathered URL for seamless 0°–360° wrap
    useEffect(() => {
        if (!resolvedUrl) return;
        let cancelled = false;

        const cachedDims = getCachedImageDimensions(resolvedUrl);
        if (cachedDims) {
            setImgDims(cachedDims);
        } else {
            void probeImageDimensions(resolvedUrl).then((dims) => {
                if (!cancelled && dims) setImgDims(dims);
            });
        }

        // Show original immediately so there's zero blank flash, then upgrade to seam-feathered texture
        setDisplayUrl(resolvedUrl);
        void createSeamFeatheredUrl(resolvedUrl).then((feathered) => {
            if (!cancelled && feathered) {
                setDisplayUrl(feathered);
            }
        });

        // Preload neighboring rooms
        if (activeRoom) {
            for (const hs of activeRoom.hotspots) {
                const neighbor = normalizedRooms.find((r) => r.id === hs.target_room_id);
                if (neighbor) {
                    const nUrl = resolveAssetUrl(neighbor.panorama_image, '/assets/panoramas/real/pano-real-tamu.jpg');
                    void probeImageDimensions(nUrl);
                    void createSeamFeatheredUrl(nUrl);
                }
            }
        }

        return () => {
            cancelled = true;
        };
    }, [resolvedUrl, activeRoom, normalizedRooms]);

    // Sync initial_yaw when room changes
    useEffect(() => {
        if (!activeRoom) return;
        const st = panoStateRef.current;
        st.lon = activeRoom.initial_yaw;
        st.targetLon = activeRoom.initial_yaw;
        st.zoom = 1;
        st.targetZoom = 1;
        st.panY = 0;
        st.targetPanY = 0;
    }, [activeRoom?.id, activeRoom?.initial_yaw]);

    // Escape closes fullscreen
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && isFullscreen) setIsFullscreen(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [isFullscreen]);

    // Non-passive wheel zoom listener
    useEffect(() => {
        const el = stageRef.current;
        if (!el) return;
        const onWheel = (e: WheelEvent) => {
            if (viewModeRef.current !== 'pano360') return;
            e.preventDefault();
            const st = panoStateRef.current;
            const nextZoom = Math.max(1.0, Math.min(2.2, +(st.targetZoom - e.deltaY * 0.0012).toFixed(3)));
            st.targetZoom = nextZoom;
            const maxPanY = ((nextZoom - 1) * layoutRef.current.stageH) / 2;
            st.targetPanY = Math.max(-maxPanY, Math.min(maxPanY, st.targetPanY));
        };
        el.addEventListener('wheel', onWheel, { passive: false });
        return () => el.removeEventListener('wheel', onWheel);
    }, []);

    // 60fps requestAnimationFrame loop: smooth horizontal 0°–360° wrap + modular hotspots + compass + radar
    useEffect(() => {
        let rafId = 0;
        const tick = () => {
            rafId = requestAnimationFrame(tick);
            const st = panoStateRef.current;
            const { stageW: sw, stageH: sh, tileWidth: tw } = layoutRef.current;

            if (viewModeRef.current === 'pano360') {
                if (autoRotateRef.current && !st.isDragging) {
                    st.targetLon += 0.12;
                }

                st.lon += (st.targetLon - st.lon) * 0.16;
                st.zoom += (st.targetZoom - st.zoom) * 0.16;
                const maxPanY = ((st.zoom - 1) * sh) / 2;
                st.targetPanY = Math.max(-maxPanY, Math.min(maxPanY, st.targetPanY));
                st.panY += (st.targetPanY - st.panY) * 0.16;

                // Map lon (0°..360°) to horizontal pixel offset within [0, tw)
                // lon = 0° aligns center of tile (u = 0.5) to center of stage (sw / 2)
                const normLon = modPositive(st.lon, 360);
                const uCenter = modPositive(0.5 + normLon / 360, 1);
                const shiftPx = sw / 2 - (tw + uCenter * tw); // middle tile starts at +tw inside 3*tw strip

                if (stripRef.current) {
                    stripRef.current.style.transform = `translate3d(${shiftPx.toFixed(2)}px, ${st.panY.toFixed(2)}px, 0) scale(${st.zoom.toFixed(4)})`;
                }

                // Update hotspots modularly across the 0°–360° wrap boundary
                const room = activeRoomRef.current;
                if (room && room.hotspots.length > 0) {
                    for (const hs of room.hotspots) {
                        const btn = hotspotElsRef.current[hs.id];
                        if (!btn) continue;
                        const { x: hxPct, y: hyPct } = resolveFlatHotspotPercent(hs);
                        const uHs = hxPct / 100;
                        // Shortest modular signed delta in [-0.5, +0.5]
                        let du = uHs - uCenter;
                        if (du > 0.5) du -= 1;
                        if (du < -0.5) du += 1;

                        const px = sw / 2 + du * tw * st.zoom;
                        const py = sh / 2 + ((hyPct / 100 - 0.5) * sh) * st.zoom + st.panY;

                        const visible = px >= -40 && px <= sw + 40 && py >= 24 && py <= sh - 24;
                        if (visible) {
                            btn.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%)`;
                            btn.style.opacity = '1';
                            btn.style.pointerEvents = 'auto';
                        } else {
                            btn.style.opacity = '0';
                            btn.style.pointerEvents = 'none';
                        }
                    }
                }

                // Compass readout
                if (compassElRef.current) {
                    const deg = Math.round(normLon) % 360;
                    const dir = COMPASS_DIRS[Math.round(deg / 45) % 8];
                    compassElRef.current.textContent = `${deg}° ${dir}`;
                }

                // Mini-denah radar cone
                if (radarConeRef.current && room) {
                    const rad = ((normLon - 90) * Math.PI) / 180;
                    const halfSpread = ((Math.max(18, 42 / st.zoom)) * Math.PI) / 180;
                    const len = 18;
                    const cx = room.floorplan_x;
                    const cy = room.floorplan_y;
                    const x1 = cx + Math.cos(rad - halfSpread) * len;
                    const y1 = cy + Math.sin(rad - halfSpread) * len;
                    const x2 = cx + Math.cos(rad + halfSpread) * len;
                    const y2 = cy + Math.sin(rad + halfSpread) * len;
                    radarConeRef.current.setAttribute(
                        'points',
                        `${cx},${cy} ${x1.toFixed(1)},${y1.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`,
                    );
                }
            }
        };
        rafId = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(rafId);
    }, []);

    const navigateToRoom = async (targetRoomId: string) => {
        const nextRoom = normalizedRooms.find((r) => r.id === targetRoomId);
        if (!nextRoom || nextRoom.id === activeRoom?.id) return;

        const seq = ++navSeqRef.current;
        const currentImg = displayUrl;
        const nextRawUrl = resolveAssetUrl(nextRoom.panorama_image, '/assets/panoramas/real/pano-real-tamu.jpg');

        setIsTransitioning(true);
        const [nextDims, nextFeathered] = await Promise.all([
            probeImageDimensions(nextRawUrl),
            createSeamFeatheredUrl(nextRawUrl),
        ]);
        if (navSeqRef.current !== seq) return;

        if (currentImg) {
            setPrevDisplayUrl(currentImg);
            window.setTimeout(() => setPrevDisplayUrl(null), 320);
        }
        if (nextDims) setImgDims(nextDims);
        setDisplayUrl(nextFeathered);
        setActiveRoomId(nextRoom.id);
        setIsTransitioning(false);
    };

    const jumpToFloor = (level: number) => {
        const target = normalizedRooms.find((r) => r.floor_level === level);
        if (target) void navigateToRoom(target.id);
    };

    const handlePointerDown = (clientX: number, clientY: number) => {
        pointerDownPosRef.current = { x: clientX, y: clientY };
        if (viewMode !== 'pano360') return;
        const st = panoStateRef.current;
        st.isDragging = true;
        st.startX = clientX;
        st.startY = clientY;
        st.startLon = st.targetLon;
        st.startPanY = st.targetPanY;
    };

    const handlePointerMove = (clientX: number, clientY: number) => {
        if (viewMode !== 'pano360') return;
        const st = panoStateRef.current;
        if (!st.isDragging) return;
        const dx = clientX - st.startX;
        const dy = clientY - st.startY;
        const degPerPx = 360 / (layoutRef.current.tileWidth * st.zoom);
        st.targetLon = st.startLon - dx * degPerPx;
        if (st.zoom > 1.01) {
            const maxPanY = ((st.zoom - 1) * layoutRef.current.stageH) / 2;
            st.targetPanY = Math.max(-maxPanY, Math.min(maxPanY, st.startPanY + dy));
        }
    };

    const handlePointerUp = () => {
        panoStateRef.current.isDragging = false;
        panoStateRef.current.pinchDist = 0;
    };

    const handleStageMouseUp = (e: React.MouseEvent) => {
        const down = pointerDownPosRef.current;
        pointerDownPosRef.current = null;
        handlePointerUp();

        if (!editorMode || !placingMarker || !onPlaceMarker3D || !down || !stageRef.current) {
            return;
        }
        const dist = Math.hypot(e.clientX - down.x, e.clientY - down.y);
        if (dist > 6) return;

        const rect = stageRef.current.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;

        const st = panoStateRef.current;
        const { stageW: sw, stageH: sh, tileWidth: tw } = layoutRef.current;

        let xPct: number;
        let yPct: number;
        if (viewMode === 'pano360') {
            const normLon = modPositive(st.lon, 360);
            const uCenter = modPositive(0.5 + normLon / 360, 1);
            const clickDx = e.clientX - rect.left - sw / 2;
            const clickDy = e.clientY - rect.top - sh / 2 - st.panY;
            const uClick = modPositive(uCenter + clickDx / (tw * st.zoom), 1);
            const vClick = Math.max(0.05, Math.min(0.95, 0.5 + clickDy / (sh * st.zoom)));
            xPct = Math.round(uClick * 1000) / 10;
            yPct = Math.round(vClick * 1000) / 10;
        } else {
            xPct = Math.round(Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)) * 10) / 10;
            yPct = Math.round(Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)) * 10) / 10;
        }

        const { yaw, pitch } = percentToYawPitch(xPct, yPct);
        onPlaceMarker3D({ yaw, pitch, x: xPct, y: yPct });
    };

    const zoomIn = () => {
        const st = panoStateRef.current;
        st.targetZoom = Math.min(2.2, +(st.targetZoom + 0.25).toFixed(2));
    };

    const zoomOut = () => {
        const st = panoStateRef.current;
        const nextZoom = Math.max(1.0, +(st.targetZoom - 0.25).toFixed(2));
        st.targetZoom = nextZoom;
        if (nextZoom <= 1.01) st.targetPanY = 0;
    };

    const resetView = () => {
        const st = panoStateRef.current;
        st.targetLon = activeRoom?.initial_yaw ?? 0;
        st.targetZoom = 1;
        st.targetPanY = 0;
    };

    const fullFrame = useMemo(
        () => computeContainedFrame(stageW, stageH, imgDims?.width ?? 1920, imgDims?.height ?? 1080),
        [stageW, stageH, imgDims?.width, imgDims?.height],
    );

    if (!activeRoom) {
        return null;
    }

    return (
        <div className="space-y-3">
            <div
                className={
                    isFullscreen
                        ? 'fixed inset-0 z-50 flex flex-col bg-[#1C1B18] text-[#FAF8F4]'
                        : 'relative overflow-hidden rounded-2xl border border-[#E3DDD3] bg-[#1C1B18] text-[#FAF8F4] shadow-[0_8px_30px_rgb(0,0,0,0.06)]'
                }
            >
                {/* Top Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#1C1B18]/90 px-4 py-3 backdrop-blur-sm">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono-tech shrink-0 rounded-full bg-[#9A6B3F]/30 px-2.5 py-0.5 text-[11px] font-semibold text-[#E8C9A4]">
                            {activeRoom.floor_label} · {activeRoom.code}
                        </span>
                        <span className="hidden sm:inline-flex shrink-0 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-300">
                            {viewMode === 'pano360' ? 'Panorama 360° Horizontal' : 'Foto Utuh'}
                        </span>
                        <div className="min-w-0">
                            <div className="font-display text-lg font-semibold leading-tight truncate">
                                {unitLabel} — {activeRoom.name}
                            </div>
                            <div className="hidden md:block text-[11px] text-[#C7BCAA]">
                                {viewMode === 'pano360'
                                    ? 'Geser kiri/kanan bebas 0°–360° lurus tanpa melengkung · klik panah untuk melangkah antar ruangan'
                                    : 'Tampilan keseluruhan foto panorama secara utuh · klik Panorama 360° untuk memutar'}
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 max-w-full">
                        {editorMode ? (
                            <div className="inline-flex flex-wrap items-center gap-1.5">
                                {onSetInitialYaw && viewMode === 'pano360' && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            onSetInitialYaw(Math.round(modPositive(panoStateRef.current.lon, 360)))
                                        }
                                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 px-2.5 py-1 text-[11px] font-semibold text-[#FAF8F4] transition cursor-pointer"
                                    >
                                        <Navigation className="h-3.5 w-3.5 text-[#E8C9A4]" />
                                        Jadikan Arah Awal
                                    </button>
                                )}
                                {onTogglePlacingMarker && (
                                    <button
                                        type="button"
                                        onClick={() => onTogglePlacingMarker(!placingMarker)}
                                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-[11px] font-semibold transition cursor-pointer ${
                                            placingMarker
                                                ? 'bg-emerald-600 text-white ring-2 ring-emerald-300/60'
                                                : 'bg-[#9A6B3F] hover:bg-[#7D5530] text-[#FAF8F4]'
                                        }`}
                                    >
                                        {placingMarker ? (
                                            <>
                                                <Crosshair className="h-3.5 w-3.5" /> Mode Taruh Panah (Aktif)
                                            </>
                                        ) : (
                                            <>
                                                <Plus className="h-3.5 w-3.5" /> Taruh Panah Tujuan
                                            </>
                                        )}
                                    </button>
                                )}
                            </div>
                        ) : (
                            <div className="inline-flex items-center gap-0.5 rounded-lg border border-white/15 bg-white/5 p-0.5">
                                <button
                                    type="button"
                                    onClick={() => setViewMode('pano360')}
                                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                                        viewMode === 'pano360'
                                            ? 'bg-[#9A6B3F] text-[#FAF8F4]'
                                            : 'text-[#C7BCAA] hover:text-white'
                                    }`}
                                >
                                    <Compass className="h-3 w-3" />
                                    Panorama 360°
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setViewMode('full')}
                                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                                        viewMode === 'full'
                                            ? 'bg-[#9A6B3F] text-[#FAF8F4]'
                                            : 'text-[#C7BCAA] hover:text-white'
                                    }`}
                                >
                                    Foto Utuh
                                </button>
                            </div>
                        )}

                        {floorLevels.length > 1 && (
                            <div className="inline-flex items-center gap-0.5 rounded-lg border border-white/15 bg-white/5 p-0.5">
                                {floorLevels.map((fl) => (
                                    <button
                                        key={fl.level}
                                        type="button"
                                        onClick={() => jumpToFloor(fl.level)}
                                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                                            activeRoom.floor_level === fl.level
                                                ? 'bg-[#9A6B3F] text-[#FAF8F4]'
                                                : 'text-[#C7BCAA] hover:text-white'
                                        }`}
                                    >
                                        <Layers className="h-3 w-3" />
                                        Lt. {fl.level}
                                    </button>
                                ))}
                            </div>
                        )}

                        {onScheduleClick && (
                            <button
                                type="button"
                                onClick={onScheduleClick}
                                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-[#9A6B3F] px-3 py-1.5 text-[12px] font-semibold text-[#FAF8F4] hover:bg-[#7D5530] transition cursor-pointer"
                            >
                                Jadwalkan Survei
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => setIsFullscreen((v) => !v)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-[12px] font-semibold text-[#FAF8F4] hover:bg-white/20 transition cursor-pointer"
                        >
                            {isFullscreen ? (
                                <>
                                    <Minimize2 className="h-3.5 w-3.5" /> Tutup
                                </>
                            ) : (
                                <>
                                    <Maximize2 className="h-3.5 w-3.5" /> Layar Penuh
                                </>
                            )}
                        </button>
                    </div>
                </div>

                {/* Main Panoramic Horizontal 360° Stage */}
                <div
                    ref={stageRef}
                    className={`relative w-full select-none overflow-hidden bg-[#141311] ${
                        editorMode && placingMarker
                            ? 'cursor-crosshair'
                            : viewMode === 'pano360'
                              ? 'cursor-grab active:cursor-grabbing'
                              : 'cursor-default'
                    } ${isFullscreen ? 'flex-1' : editorMode ? 'h-[430px] sm:h-[480px]' : 'h-[460px] sm:h-[550px]'}`}
                    onMouseDown={(e) => handlePointerDown(e.clientX, e.clientY)}
                    onMouseMove={(e) => handlePointerMove(e.clientX, e.clientY)}
                    onMouseUp={handleStageMouseUp}
                    onMouseLeave={handlePointerUp}
                    onTouchStart={(e) => {
                        if (viewMode !== 'pano360') return;
                        if (e.touches.length === 2) {
                            const dx = e.touches[0].clientX - e.touches[1].clientX;
                            const dy = e.touches[0].clientY - e.touches[1].clientY;
                            panoStateRef.current.pinchDist = Math.hypot(dx, dy);
                            panoStateRef.current.isDragging = false;
                        } else if (e.touches[0]) {
                            handlePointerDown(e.touches[0].clientX, e.touches[0].clientY);
                        }
                    }}
                    onTouchMove={(e) => {
                        if (viewMode !== 'pano360') return;
                        if (e.touches.length === 2 && panoStateRef.current.pinchDist > 0) {
                            const dx = e.touches[0].clientX - e.touches[1].clientX;
                            const dy = e.touches[0].clientY - e.touches[1].clientY;
                            const dist = Math.hypot(dx, dy);
                            const delta = dist - panoStateRef.current.pinchDist;
                            panoStateRef.current.targetZoom = Math.max(
                                1.0,
                                Math.min(2.2, panoStateRef.current.targetZoom + delta * 0.005),
                            );
                            panoStateRef.current.pinchDist = dist;
                        } else if (e.touches[0]) {
                            handlePointerMove(e.touches[0].clientX, e.touches[0].clientY);
                        }
                    }}
                    onTouchEnd={handlePointerUp}
                >
                    {/* Seamless 3-Tile Horizontal 360° Strip (Zero Curvature, Zero Black Bars) */}
                    {viewMode === 'pano360' ? (
                        <div key="pano360-view" className="relative h-full w-full overflow-hidden">
                            <div
                                ref={stripRef}
                                style={{
                                    width: `${tileWidth * 3}px`,
                                    height: `${stageH}px`,
                                    transformOrigin: '0 50%',
                                }}
                                className="flex flex-nowrap will-change-transform"
                            >
                                {[0, 1, 2].map((tileIdx) => (
                                    <img
                                        key={tileIdx}
                                        src={displayUrl || resolvedUrl}
                                        alt={tileIdx === 1 ? activeRoom.name : ''}
                                        draggable={false}
                                        style={{ width: `${tileWidth}px`, height: `${stageH}px` }}
                                        className="block shrink-0 object-fill select-none pointer-events-none"
                                    />
                                ))}
                            </div>

                            {prevDisplayUrl && (
                                <img
                                    src={prevDisplayUrl}
                                    alt=""
                                    draggable={false}
                                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-300 select-none"
                                />
                            )}
                        </div>
                    ) : (
                        /* Full Contained Overview Mode */
                        <div key="full-view" className="flex h-full w-full items-center justify-center bg-[#141311]">
                            <div
                                style={{
                                    width: fullFrame.width > 0 ? `${fullFrame.width}px` : '100%',
                                    height: fullFrame.height > 0 ? `${fullFrame.height}px` : '100%',
                                }}
                                className="relative overflow-hidden"
                            >
                                <img
                                    src={resolvedUrl}
                                    alt={activeRoom.name}
                                    draggable={false}
                                    className="block h-full w-full object-contain select-none pointer-events-none"
                                />
                                {activeRoom.hotspots.map((hs) => {
                                    const { x, y } = resolveFlatHotspotPercent(hs);
                                    return (
                                        <button
                                            key={hs.id}
                                            type="button"
                                            onMouseDown={(e) => e.stopPropagation()}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                void navigateToRoom(hs.target_room_id);
                                            }}
                                            style={{ left: `${x}%`, top: `${y}%` }}
                                            className="absolute z-20 -translate-x-1/2 -translate-y-1/2 inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-[#1C1B18]/85 px-3 py-1 text-[11px] font-semibold text-[#FAF8F4] hover:bg-[#9A6B3F] shadow-lg cursor-pointer"
                                        >
                                            <ArrowUpRight className="h-3.5 w-3.5" />
                                            <span className="whitespace-nowrap">{hs.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Editor Placing Marker Banner */}
                    {editorMode && placingMarker && (
                        <div className="pointer-events-none absolute left-1/2 top-4 z-30 -translate-x-1/2 rounded-full bg-emerald-600/95 px-4 py-1.5 text-[12px] font-semibold text-white shadow-lg backdrop-blur-sm">
                            Klik langsung titik lantai / pintu pada panorama untuk menaruh panah tujuan
                        </div>
                    )}

                    {/* Loading indicator */}
                    {isTransitioning && (
                        <div className="pointer-events-none absolute left-1/2 top-4 z-20 -translate-x-1/2 rounded-full bg-[#1C1B18]/80 px-3.5 py-1 text-[11px] font-medium text-[#E8C9A4] backdrop-blur-sm">
                            Memuat ruangan...
                        </div>
                    )}

                    {/* Compass HUD (Top Left) */}
                    {viewMode === 'pano360' && (
                        <div className="pointer-events-none absolute left-4 top-4 z-20 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#1C1B18]/75 px-3 py-1 text-[11px] font-mono-tech text-[#FAF8F4] backdrop-blur-sm">
                            <Compass className="h-3.5 w-3.5 text-[#E8C9A4]" />
                            <span ref={compassElRef}>0° U</span>
                        </div>
                    )}

                    {/* Street View Modular Hotspots (Move seamlessly with 0°–360° horizontal strip) */}
                    {viewMode === 'pano360' &&
                        activeRoom.hotspots.map((hs) => {
                            const isStairs = hs.kind === 'stairs_up' || hs.kind === 'stairs_down';
                            const isDoor = hs.kind === 'door';
                            const isInfo = hs.kind === 'info';

                            return (
                                <button
                                    key={hs.id}
                                    ref={(el) => {
                                        hotspotElsRef.current[hs.id] = el;
                                    }}
                                    type="button"
                                    onMouseDown={(e) => e.stopPropagation()}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        void navigateToRoom(hs.target_room_id);
                                    }}
                                    style={{ left: 0, top: 0, opacity: 0, pointerEvents: 'none' }}
                                    aria-label={hs.label}
                                    className="group absolute z-20 flex flex-col items-center border-0 bg-transparent p-1 cursor-pointer focus:outline-none"
                                >
                                    <span
                                        className={`mb-1.5 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold shadow-lg backdrop-blur-md whitespace-nowrap transition ${
                                            isStairs
                                                ? 'border border-[#F59E0B]/60 bg-[#78350F]/90 text-[#FEF3C7]'
                                                : 'border border-white/25 bg-[#1C1B18]/85 text-[#FAF8F4]'
                                        }`}
                                    >
                                        {isStairs &&
                                            (hs.kind === 'stairs_up' ? (
                                                <ArrowUpRight className="h-3.5 w-3.5 text-[#FBBF24]" />
                                            ) : (
                                                <ArrowDownRight className="h-3.5 w-3.5 text-[#FBBF24]" />
                                            ))}
                                        {isDoor && <DoorOpen className="h-3.5 w-3.5 text-[#E8C9A4]" />}
                                        {isInfo && <Info className="h-3.5 w-3.5 text-[#E8C9A4]" />}
                                        <span>{hs.label}</span>
                                    </span>

                                    <div style={{ perspective: '420px' }}>
                                        <div
                                            style={{ transform: 'rotateX(55deg)' }}
                                            className={`flex h-12 w-14 items-center justify-center rounded-full border-2 shadow-[0_8px_20px_rgba(0,0,0,0.45)] backdrop-blur-[2px] transition group-hover:scale-110 ${
                                                isStairs
                                                    ? 'border-[#FBBF24] bg-[#D97706]/55 group-hover:bg-[#D97706]/85'
                                                    : isDoor
                                                      ? 'border-[#E8C9A4] bg-[#9A6B3F]/55 group-hover:bg-[#9A6B3F]/85'
                                                      : 'border-white/90 bg-white/30 group-hover:bg-white/50'
                                            }`}
                                        >
                                            <svg width="32" height="24" viewBox="0 0 38 28">
                                                <path
                                                    d="M6 19 L19 6 L32 19"
                                                    fill="none"
                                                    stroke={isStairs ? '#FEF3C7' : '#FFFFFF'}
                                                    strokeWidth="4.4"
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                />
                                            </svg>
                                        </div>
                                    </div>
                                </button>
                            );
                        })}

                    {/* Interactive Multi-Floor Denah Overlay */}
                    {showDenah && !editorMode && (
                        <div
                            className="absolute right-4 top-4 z-20 hidden w-60 rounded-xl border border-[#E3DDD3] bg-[#FAF8F4]/95 p-3 text-[#1C1B18] shadow-xl backdrop-blur-sm sm:block"
                            onMouseDown={(e) => e.stopPropagation()}
                        >
                            <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tech text-[#524E46]">
                                <span className="font-semibold text-[#1C1B18]">
                                    DENAH {activeRoom.floor_label.toUpperCase()}
                                </span>
                                {floorLevels.length > 1 ? (
                                    <div className="inline-flex gap-1">
                                        {floorLevels.map((fl) => (
                                            <button
                                                key={fl.level}
                                                type="button"
                                                onClick={() => jumpToFloor(fl.level)}
                                                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold cursor-pointer ${
                                                    activeRoom.floor_level === fl.level
                                                        ? 'bg-[#9A6B3F] text-white'
                                                        : 'bg-[#E3DDD3] text-[#524E46] hover:bg-[#D5CCC0]'
                                                }`}
                                            >
                                                L{fl.level}
                                            </button>
                                        ))}
                                    </div>
                                ) : (
                                    <span>{activeFloorRooms.length} TITIK</span>
                                )}
                            </div>

                            <div className="relative mt-2 h-36 w-full overflow-hidden rounded-lg border border-[#C7BCAA] bg-[#F2EFE9]">
                                {activeRoom.floorplan_image && (
                                    <img
                                        src={resolveAssetUrl(activeRoom.floorplan_image)}
                                        alt={`Denah ${activeRoom.floor_label}`}
                                        className="h-full w-full object-contain opacity-65 select-none pointer-events-none"
                                    />
                                )}
                                <svg
                                    viewBox="0 0 100 100"
                                    preserveAspectRatio="none"
                                    className="pointer-events-none absolute inset-0 h-full w-full"
                                >
                                    {activeFloorRooms.map((r) =>
                                        r.hotspots.map((hs) => {
                                            const target = activeFloorRooms.find((t) => t.id === hs.target_room_id);
                                            if (!target) return null;
                                            return (
                                                <line
                                                    key={`${r.id}-${hs.id}`}
                                                    x1={r.floorplan_x}
                                                    y1={r.floorplan_y}
                                                    x2={target.floorplan_x}
                                                    y2={target.floorplan_y}
                                                    stroke="#9A6B3F"
                                                    strokeOpacity="0.45"
                                                    strokeWidth="1.2"
                                                    strokeDasharray="2 1.5"
                                                />
                                            );
                                        }),
                                    )}
                                    <polygon
                                        ref={radarConeRef}
                                        points={`${activeRoom.floorplan_x},${activeRoom.floorplan_y} ${activeRoom.floorplan_x},${activeRoom.floorplan_y}`}
                                        fill="#9A6B3F"
                                        fillOpacity="0.32"
                                    />
                                </svg>

                                {activeFloorRooms.map((sc) => {
                                    const isActive = sc.id === activeRoom.id;
                                    return (
                                        <button
                                            key={sc.id}
                                            type="button"
                                            title={`${sc.code}. ${sc.name}`}
                                            onClick={() => void navigateToRoom(sc.id)}
                                            style={{ left: `${sc.floorplan_x}%`, top: `${sc.floorplan_y}%` }}
                                            className={`absolute -translate-x-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full font-mono-tech text-[9px] font-bold transition cursor-pointer ${
                                                isActive
                                                    ? 'z-10 scale-110 bg-[#9A6B3F] text-[#FAF8F4] ring-4 ring-[#9A6B3F]/35'
                                                    : 'bg-[#1C1B18] text-[#FAF8F4] hover:bg-[#9A6B3F]'
                                            }`}
                                        >
                                            {sc.code}
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="mt-2 truncate text-[11px] text-[#524E46]">
                                Aktif: <strong className="text-[#1C1B18]">{activeRoom.name}</strong>
                            </div>
                        </div>
                    )}

                    {/* Scene Description Pill */}
                    {showControls && activeRoom.description && (
                        <div className="pointer-events-none absolute left-4 bottom-4 z-20 hidden max-w-md rounded-xl bg-[#1C1B18]/75 px-3.5 py-2.5 text-[12px] leading-relaxed text-[#FAF8F4]/95 backdrop-blur-sm sm:block">
                            {activeRoom.description}
                        </div>
                    )}
                </div>

                {/* Bottom Control Dock */}
                <div className="border-t border-white/10 bg-[#1C1B18]/95 px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                            <button
                                type="button"
                                onClick={() => setShowControls((v) => !v)}
                                className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-medium hover:bg-white/20 cursor-pointer"
                                title={showControls ? 'Sembunyikan info' : 'Tampilkan info'}
                            >
                                {showControls ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                            </button>
                            {activeFloorRooms.map((sc) => (
                                <button
                                    key={sc.id}
                                    type="button"
                                    onClick={() => void navigateToRoom(sc.id)}
                                    className={`rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition cursor-pointer ${
                                        sc.id === activeRoom.id
                                            ? 'bg-[#9A6B3F] text-[#FAF8F4]'
                                            : 'bg-white/10 text-[#E3DDD3] hover:bg-white/20'
                                    }`}
                                >
                                    <span className="font-mono-tech mr-1">{sc.code}.</span>
                                    {sc.name}
                                </button>
                            ))}
                        </div>

                        <div className="flex items-center gap-1.5">
                            {viewMode === 'pano360' && (
                                <>
                                    <button
                                        type="button"
                                        onClick={() => setAutoRotate((v) => !v)}
                                        className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-[12px] font-medium hover:bg-white/20 cursor-pointer"
                                    >
                                        {autoRotate ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                                        <span>{autoRotate ? 'Jeda' : 'Putar'}</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={zoomIn}
                                        aria-label="Perbesar pandangan"
                                        className="rounded-lg bg-white/10 p-1.5 hover:bg-white/20 cursor-pointer"
                                    >
                                        <ZoomIn className="h-4 w-4" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={zoomOut}
                                        aria-label="Perkecil pandangan"
                                        className="rounded-lg bg-white/10 p-1.5 hover:bg-white/20 cursor-pointer"
                                    >
                                        <ZoomOut className="h-4 w-4" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={resetView}
                                        aria-label="Atur ulang sudut pandang"
                                        className="rounded-lg bg-white/10 p-1.5 hover:bg-white/20 cursor-pointer"
                                    >
                                        <RotateCcw className="h-4 w-4" />
                                    </button>
                                </>
                            )}
                            {!editorMode && (
                                <button
                                    type="button"
                                    onClick={() => setShowDenah((v) => !v)}
                                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-semibold transition cursor-pointer ${
                                        showDenah
                                            ? 'bg-[#9A6B3F] text-[#FAF8F4]'
                                            : 'bg-white/10 text-[#FAF8F4] hover:bg-white/20'
                                    }`}
                                >
                                    <MapIcon className="h-3.5 w-3.5" />
                                    Denah
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {!isFullscreen && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#524E46]">
                    <span className="inline-flex items-center gap-1.5">
                        <Compass className="h-4 w-4 text-[#9A6B3F]" />
                        Panorama 360° Horizontal Lurus — putar bebas 0°–360° tanpa melengkung, klik panah untuk berpindah ruangan &amp; lantai.
                    </span>
                    <span className="font-mono-tech">
                        {normalizedRooms.length} Titik · {floorLevels.length} Lantai
                    </span>
                </div>
            )}
        </div>
    );
}
