import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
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
import { computeGpanoSphereArc } from '../../lib/gpanoParser';
import {
    computeContainedFrame,
    computeCurvedArc,
    getCachedImageDimensions,
    isEquirectangularDimensions,
    percentToYawPitch,
    probeImageDimensions,
    resolveEffectiveViewMode,
    resolveFlatHotspotPercent,
    yawPitchToPercent,
    type CurvedArcConfig,
    type ImageDimensions,
    type TourViewMode,
} from '../../lib/tourMedia';
import type {
    GpanoMetadata,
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
    view_mode: TourViewMode | null;
    gpano: GpanoMetadata | null;
    initial_yaw: number;
    floor_level: number;
    floor_label: string;
    zone: 'outdoor' | 'indoor';
    floorplan_x: number;
    floorplan_y: number;
    floorplan_image: string | null;
    hotspots: NormalizedHotspot[];
}

interface GlideTransition {
    active: boolean;
    startTime: number;
    duration: number;
    startLon: number;
    glideLon: number;
    startLat: number;
    arrivalYaw: number;
    nextRoomId: string;
}

const GLIDE_DURATION_MS = 650;

function easeInOutCubic(t: number): number {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function shortestAngleTarget(currentDeg: number, targetDeg: number): number {
    const diff = ((((targetDeg - currentDeg) % 360) + 540) % 360) - 180;
    return currentDeg + diff;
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

function clampFlatPanForFrame(
    x: number,
    y: number,
    scale: number,
    stageW: number,
    stageH: number,
    frameW: number,
    frameH: number,
): { x: number; y: number } {
    if (scale <= 1.001 || stageW <= 0 || stageH <= 0 || frameW <= 0 || frameH <= 0) {
        return { x: 0, y: 0 };
    }
    const maxX = Math.max(0, (scale * frameW - stageW) / 2);
    const maxY = Math.max(0, (scale * frameH - stageH) / 2);
    return {
        x: Math.max(-maxX, Math.min(maxX, x)),
        y: Math.max(-maxY, Math.min(maxY, y)),
    };
}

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
                        room.panorama_image || '/assets/panoramas/real/pano-real-tamu.jpg'
                    ),
                    view_mode:
                        room.view_mode === 'flat'
                            ? 'flat'
                            : room.view_mode === 'curved'
                              ? 'curved'
                              : room.view_mode === 'equirectangular'
                                ? 'equirectangular'
                                : null,
                    gpano: room.gpano ?? null,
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
                    sc.panorama_image || '/assets/panoramas/real/pano-real-tamu.jpg'
                ),
                view_mode: null,
                gpano: null,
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
        const roomSig = normalizedRooms
            .map((r) => `${r.id}:${r.panorama_image}:${r.view_mode ?? 'auto'}`)
            .join('|');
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
    const unitLabelRef = useRef(unitLabel);
    unitLabelRef.current = unitLabel;
    const onRoomChangeRef = useRef(onRoomChange);
    onRoomChangeRef.current = onRoomChange;
    const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);

    const setActiveRoomId = (nextRoomId: string) => {
        setRoomSelection({ unitSig: unitSignatureRef.current, roomId: nextRoomId });
        onRoomChangeRef.current?.(nextRoomId);
    };

    const [autoRotate, setAutoRotate] = useState(false);
    const [showControls, setShowControls] = useState(true);
    const [showDenah, setShowDenah] = useState(true);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isGliding, setIsGliding] = useState(false);
    const [isTextureLoading, setIsTextureLoading] = useState(false);
    const [flatView, setFlatView] = useState({ x: 0, y: 0, scale: 1 });
    const [isFlatDragging, setIsFlatDragging] = useState(false);
    const [flatPrevImage, setFlatPrevImage] = useState<string | null>(null);
    const [stageSize, setStageSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
    const [probedDims, setProbedDims] = useState<{ url: string; dims: ImageDimensions | null } | null>(null);

    const flatDragRef = useRef({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 });
    const flatPinchRef = useRef({ dist: 0 });
    const flatViewRef = useRef(flatView);
    flatViewRef.current = flatView;

    const activeRoom = useMemo(
        () => normalizedRooms.find((r) => r.id === activeRoomId) ?? normalizedRooms[0],
        [normalizedRooms, activeRoomId]
    );

    const currentRoomKey = `${unitSignature}::${activeRoom?.id ?? ''}`;
    const [manualOverrideState, setManualOverrideState] = useState<{
        roomKey: string;
        mode: '360' | 'curved' | 'flat' | null;
    }>({ roomKey: currentRoomKey, mode: null });

    const manualViewModeOverride =
        manualOverrideState.roomKey === currentRoomKey ? manualOverrideState.mode : null;

    const setManualViewModeOverride = (mode: '360' | 'curved' | 'flat' | null) => {
        setManualOverrideState({ roomKey: currentRoomKey, mode });
    };

    const resolvedRoomUrl = useMemo(() => {
        if (!activeRoom) return '';
        return resolveAssetUrl(activeRoom.panorama_image, '/assets/panoramas/real/pano-real-tamu.jpg');
    }, [activeRoom]);

    const resolvedRoomUrlRef = useRef(resolvedRoomUrl);
    resolvedRoomUrlRef.current = resolvedRoomUrl;

    const cachedDims = resolvedRoomUrl ? getCachedImageDimensions(resolvedRoomUrl) : undefined;
    const hasCachedEntry = cachedDims !== undefined || probedDims?.url === resolvedRoomUrl;
    const imgDims: ImageDimensions | null =
        cachedDims !== undefined
            ? cachedDims
            : probedDims?.url === resolvedRoomUrl
              ? probedDims.dims
              : null;

    const isPanoramaAssetUrl = resolvedRoomUrl.includes('/assets/panoramas/');
    const isProbingMode = Boolean(
        activeRoom &&
            !isPanoramaAssetUrl &&
            !hasCachedEntry &&
            (activeRoom.view_mode === null ||
                activeRoom.view_mode === 'equirectangular' ||
                activeRoom.view_mode === 'curved')
    );

    const isPanorama2to1 = imgDims
        ? isEquirectangularDimensions(imgDims.width, imgDims.height)
        : isPanoramaAssetUrl;

    const detectedMode = activeRoom
        ? resolveEffectiveViewMode(resolvedRoomUrl, activeRoom.view_mode, imgDims)
        : 'flat';

    const canToggle360 = detectedMode === 'equirectangular' && isPanorama2to1;

    const canToggleCurved = detectedMode === 'curved';

    const effectiveViewMode: '360' | 'curved' | 'flat' =
        detectedMode === 'flat'
            ? 'flat'
            : detectedMode === 'curved'
              ? manualViewModeOverride === 'flat'
                  ? 'flat'
                  : 'curved'
              : manualViewModeOverride === 'flat'
                ? 'flat'
                : '360';

    const isFlatMode = !isProbingMode && effectiveViewMode === 'flat';
    const isCurvedMode = !isProbingMode && effectiveViewMode === 'curved';
    const is360Active = !isFlatMode && !isProbingMode;

    const curvedArc: CurvedArcConfig = useMemo(() => {
        const w = imgDims?.width ?? 1920;
        const h = imgDims?.height ?? 1080;
        const stageAspect =
            stageSize.width > 0 && stageSize.height > 0 ? stageSize.width / stageSize.height : 16 / 9;
        return computeCurvedArc(w, h, undefined, stageAspect);
    }, [imgDims?.width, imgDims?.height, stageSize.width, stageSize.height]);

    const imgDimsRef = useRef<ImageDimensions | null>(imgDims);
    imgDimsRef.current = imgDims;
    const isCurvedModeRef = useRef(isCurvedMode);
    isCurvedModeRef.current = isCurvedMode;
    const curvedArcRef = useRef(curvedArc);
    curvedArcRef.current = curvedArc;
    const curvedAutoDirRef = useRef<1 | -1>(1);
    const fullSphereGeoRef = useRef<THREE.SphereGeometry | null>(null);
    const activeCurvedGeoRef = useRef<THREE.BufferGeometry | null>(null);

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
        [normalizedRooms, activeRoom]
    );

    // Three.js persistent dual-sphere refs
    const mountRef = useRef<HTMLDivElement | null>(null);
    const stageRef = useRef<HTMLDivElement | null>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const loaderRef = useRef<THREE.TextureLoader | null>(null);
    const textureCacheRef = useRef<Map<string, THREE.Texture>>(new Map());

    // Dual-sphere slots for 0%-black-flash WebGL crossfade
    const spheresRef = useRef<{
        a: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial };
        b: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial };
        activeSlot: 'a' | 'b';
    } | null>(null);

    const transitionRef = useRef<GlideTransition>({
        active: false,
        startTime: 0,
        duration: GLIDE_DURATION_MS,
        startLon: 0,
        glideLon: 0,
        startLat: 0,
        arrivalYaw: 0,
        nextRoomId: '',
    });

    // Zero-re-render DOM refs for 60fps updates
    const hotspotElsRef = useRef<Record<string, HTMLButtonElement | null>>({});
    const compassElRef = useRef<HTMLSpanElement | null>(null);
    const radarConeRef = useRef<SVGPolygonElement | null>(null);
    const puckElRef = useRef<HTMLDivElement | null>(null);
    const hoveringHotspotRef = useRef(false);
    const activeRoomRef = useRef<NormalizedRoom | undefined>(activeRoom);
    const initialTextureLoadedRef = useRef(false);
    const lastSyncedRoomKeyRef = useRef<string>('');
    const justCompletedGlideRoomKeyRef = useRef<string | null>(null);
    const prevUnitSignatureRef = useRef<string>(unitSignature);
    const navSeqRef = useRef(0);

    const flatFrame = useMemo(() => {
        const sw = stageSize.width || stageRef.current?.clientWidth || 0;
        const sh = stageSize.height || stageRef.current?.clientHeight || 0;
        return computeContainedFrame(
            sw,
            sh,
            imgDims?.width ?? 1920,
            imgDims?.height ?? 1080
        );
    }, [stageSize.width, stageSize.height, imgDims?.width, imgDims?.height]);

    const isFlatModeRef = useRef(isFlatMode);
    isFlatModeRef.current = isFlatMode;
    const isProbingModeRef = useRef(isProbingMode);
    isProbingModeRef.current = isProbingMode;
    const flatLayoutRef = useRef({
        stageW: stageSize.width,
        stageH: stageSize.height,
        frameW: flatFrame.width,
        frameH: flatFrame.height,
    });
    flatLayoutRef.current = {
        stageW: stageSize.width || stageRef.current?.clientWidth || 0,
        stageH: stageSize.height || stageRef.current?.clientHeight || 0,
        frameW: flatFrame.width,
        frameH: flatFrame.height,
    };

    const cancelActiveGlide = () => {
        if (transitionRef.current.active) {
            transitionRef.current.active = false;
        }
        setIsGliding((prev) => (prev ? false : prev));
        const sp = spheresRef.current;
        if (sp) {
            const activeSlot = sp.activeSlot === 'a' ? sp.a : sp.b;
            const inactiveSlot = sp.activeSlot === 'a' ? sp.b : sp.a;
            activeSlot.mat.opacity = 1;
            activeSlot.mesh.scale.setScalar(1);
            activeSlot.mesh.rotation.y = 0;
            activeSlot.mesh.renderOrder = 1;

            inactiveSlot.mat.opacity = 0;
            inactiveSlot.mesh.scale.setScalar(1);
            inactiveSlot.mesh.rotation.y = 0;
            inactiveSlot.mesh.renderOrder = 2;
        }
    };

    useEffect(() => {
        activeRoomRef.current = activeRoom;
    }, [activeRoom]);

    // Reset state & batalkan glide saat berpindah unit (meski ID ruangan identik)
    useEffect(() => {
        if (prevUnitSignatureRef.current !== unitSignature) {
            prevUnitSignatureRef.current = unitSignature;
            ++navSeqRef.current;
            cancelActiveGlide();
            justCompletedGlideRoomKeyRef.current = null;
            lastSyncedRoomKeyRef.current = '';
            setFlatPrevImage(null);
            setFlatView({ x: 0, y: 0, scale: 1 });
            setManualOverrideState({
                roomKey: `${unitSignature}::${normalizedRooms[0]?.id ?? ''}`,
                mode: null,
            });
            setRoomSelection({
                unitSig: unitSignature,
                roomId: normalizedRooms[0]?.id ?? '',
            });
        }
    }, [unitSignature, normalizedRooms]);

    // Pantau ukuran panggung dengan ResizeObserver (termasuk Layar Penuh)
    useLayoutEffect(() => {
        const stageEl = stageRef.current;
        if (!stageEl) return;

        const updateSize = () => {
            const w = stageEl.clientWidth;
            const h = stageEl.clientHeight;
            setStageSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
        };

        updateSize();
        const observer = new ResizeObserver(() => {
            updateSize();
        });
        observer.observe(stageEl);

        return () => {
            observer.disconnect();
        };
    }, []);

    // Re-clamp posisi pan mode datar otomatis saat ukuran panggung/bingkai berubah
    useEffect(() => {
        if (!isFlatMode) return;
        setFlatView((prev) => {
            const clamped = clampFlatPanForFrame(
                prev.x,
                prev.y,
                prev.scale,
                flatLayoutRef.current.stageW,
                flatLayoutRef.current.stageH,
                flatFrame.width,
                flatFrame.height,
            );
            if (clamped.x === prev.x && clamped.y === prev.y) return prev;
            return { ...prev, ...clamped };
        });
    }, [isFlatMode, stageSize.width, stageSize.height, flatFrame.width, flatFrame.height]);

    // Ukur dimensi alami gambar untuk semua media non-panorama-asset & mode flat/otomatis
    useEffect(() => {
        if (!activeRoom || !resolvedRoomUrl) return;
        const shouldProbe =
            !isPanoramaAssetUrl ||
            activeRoom.view_mode === 'flat' ||
            activeRoom.view_mode === 'curved' ||
            activeRoom.view_mode === 'equirectangular' ||
            activeRoom.view_mode === null ||
            manualViewModeOverride === 'flat';
        if (!shouldProbe) return;

        const existing = getCachedImageDimensions(resolvedRoomUrl);
        if (existing !== undefined) {
            setProbedDims((prev) =>
                prev?.url === resolvedRoomUrl &&
                prev.dims?.width === existing?.width &&
                prev.dims?.height === existing?.height
                    ? prev
                    : { url: resolvedRoomUrl, dims: existing }
            );
            return;
        }

        let cancelled = false;
        void probeImageDimensions(resolvedRoomUrl).then((dims) => {
            if (cancelled) return;
            setProbedDims({ url: resolvedRoomUrl, dims });
        });

        return () => {
            cancelled = true;
        };
    }, [activeRoom, resolvedRoomUrl, manualViewModeOverride, isPanoramaAssetUrl]);

    // Listener wheel native non-passive agar bebas warning & stale closure
    useEffect(() => {
        const stageEl = stageRef.current;
        if (!stageEl) return;

        const onNativeWheel = (e: WheelEvent) => {
            e.preventDefault();
            if (isProbingModeRef.current) return;
            if (isFlatModeRef.current) {
                const layout = flatLayoutRef.current;
                setFlatView((prev) => {
                    const nextScale = Math.max(
                        1.0,
                        Math.min(2.5, +(prev.scale - e.deltaY * 0.0015).toFixed(3)),
                    );
                    return {
                        scale: nextScale,
                        ...clampFlatPanForFrame(
                            prev.x,
                            prev.y,
                            nextScale,
                            layout.stageW,
                            layout.stageH,
                            layout.frameW,
                            layout.frameH,
                        ),
                    };
                });
                return;
            }
            if (transitionRef.current.active) return;
            const st = camStateRef.current;
            const minFov = isCurvedModeRef.current ? curvedArcRef.current.minFovDeg : 40;
            const maxFov = isCurvedModeRef.current ? curvedArcRef.current.maxFovDeg : 95;
            st.targetFov = Math.max(minFov, Math.min(maxFov, st.targetFov + e.deltaY * 0.04));
        };

        stageEl.addEventListener('wheel', onNativeWheel, { passive: false });
        return () => {
            stageEl.removeEventListener('wheel', onNativeWheel);
        };
    }, []);

    const camStateRef = useRef({
        lon: 0,
        lat: 0,
        targetLon: 0,
        targetLat: 0,
        fov: 75,
        targetFov: 75,
        isPointerDown: false,
        startX: 0,
        startY: 0,
        startLon: 0,
        startLat: 0,
        pinchDist: 0,
        autoRotate: false,
    });

    useEffect(() => {
        camStateRef.current.autoRotate = autoRotate;
    }, [autoRotate]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && isFullscreen) setIsFullscreen(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [isFullscreen]);

    // Helper: load texture with caching
    const loadTextureAsync = (rawUrl: string): Promise<THREE.Texture | null> => {
        const resolvedUrl = resolveAssetUrl(rawUrl, '/assets/panoramas/real/pano-real-tamu.jpg');
        const cache = textureCacheRef.current;
        const cached = cache.get(resolvedUrl);
        if (cached) return Promise.resolve(cached);

        const loader = loaderRef.current;
        if (!loader) return Promise.resolve(null);

        return new Promise((resolve) => {
            loader.load(
                resolvedUrl,
                (tex) => {
                    tex.colorSpace = THREE.SRGBColorSpace;
                    tex.generateMipmaps = true;
                    tex.minFilter = THREE.LinearMipmapLinearFilter;
                    tex.magFilter = THREE.LinearFilter;
                    tex.anisotropy = Math.min(8, rendererRef.current?.capabilities.getMaxAnisotropy() || 4);
                    tex.wrapS = THREE.ClampToEdgeWrapping;
                    tex.wrapT = THREE.ClampToEdgeWrapping;
                    cache.set(resolvedUrl, tex);
                    resolve(tex);
                },
                undefined,
                () => resolve(null)
            );
        });
    };

    // Initialize persistent Three.js Dual-Sphere WebGLRenderer ONCE
    useEffect(() => {
        const container = mountRef.current;
        if (!container) return;

        const width = container.clientWidth || 800;
        const height = container.clientHeight || 520;

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(75, width / height, 1, 1200);
        const renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(width, height);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.setClearColor(0x000000, 0);

        container.innerHTML = '';
        container.appendChild(renderer.domElement);

        const geometry = new THREE.SphereGeometry(500, 64, 48);
        geometry.scale(-1, 1, 1);
        fullSphereGeoRef.current = geometry;

        const matA = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, depthWrite: false });
        const matB = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });

        const meshA = new THREE.Mesh(geometry, matA);
        const meshB = new THREE.Mesh(geometry, matB);
        meshA.renderOrder = 1;
        meshB.renderOrder = 2;

        scene.add(meshA);
        scene.add(meshB);

        spheresRef.current = {
            a: { mesh: meshA, mat: matA },
            b: { mesh: meshB, mat: matB },
            activeSlot: 'a',
        };

        rendererRef.current = renderer;
        cameraRef.current = camera;
        loaderRef.current = new THREE.TextureLoader();

        const targetVec = new THREE.Vector3();
        const projVec = new THREE.Vector3();
        const hsPosVec = new THREE.Vector3();
        const dirs = ['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'];

        let rafId = 0;

        const animate = (now: number) => {
            rafId = requestAnimationFrame(animate);
            const st = camStateRef.current;
            const tr = transitionRef.current;
            const sp = spheresRef.current;

            if (tr.active && sp) {
                const raw = Math.min(1, (now - tr.startTime) / tr.duration);
                const t = easeInOutCubic(raw);

                const outSlot = sp.activeSlot === 'a' ? sp.a : sp.b;
                const inSlot = sp.activeSlot === 'a' ? sp.b : sp.a;

                // Camera smoothly aims toward clicked arrow direction & levels pitch
                st.lon = tr.startLon + (tr.glideLon - tr.startLon) * t;
                st.lat = tr.startLat * (1 - t);
                st.targetLon = st.lon;
                st.targetLat = st.lat;

                // Smooth forward dolly-zoom bell curve (75° -> 57° -> 75°) + subtle outgoing push
                const dollyWave = Math.sin(t * Math.PI);
                st.fov = 75 - dollyWave * 18;
                st.targetFov = 75;

                // Keep outgoing at 100% opaque behind incoming (renderOrder 1 vs 2) -> ZERO black dip!
                outSlot.mat.opacity = 1;
                outSlot.mesh.scale.setScalar(1 + t * 0.14);

                // Incoming smoothly fades from 0 -> 1 over the middle/end of the glide
                const fadeT = Math.max(0, Math.min(1, (t - 0.12) / 0.88));
                inSlot.mat.opacity = fadeT;
                inSlot.mesh.scale.setScalar(1.06 - fadeT * 0.06);

                if (raw >= 1) {
                    // Pop-free handoff: reset incoming mesh rotation & snap lon to arrivalYaw on exact same frame
                    inSlot.mesh.rotation.y = 0;
                    inSlot.mesh.scale.setScalar(1);
                    inSlot.mat.opacity = 1;
                    inSlot.mesh.renderOrder = 1;

                    outSlot.mat.opacity = 0;
                    outSlot.mesh.scale.setScalar(1);
                    outSlot.mesh.rotation.y = 0;
                    outSlot.mesh.renderOrder = 2;

                    sp.activeSlot = sp.activeSlot === 'a' ? 'b' : 'a';

                    st.lon = tr.arrivalYaw;
                    st.targetLon = tr.arrivalYaw;
                    st.lat = 0;
                    st.targetLat = 0;
                    st.fov = 75;
                    st.targetFov = 75;

                    tr.active = false;
                    justCompletedGlideRoomKeyRef.current = `${unitLabelRef.current}:${tr.nextRoomId}`;
                    setActiveRoomId(tr.nextRoomId);
                    setIsGliding(false);
                }
            } else {
                const curved = isCurvedModeRef.current;

                if (curved) {
                    const dims = imgDimsRef.current;
                    const dynArc = computeCurvedArc(
                        dims?.width ?? 1920,
                        dims?.height ?? 1080,
                        st.fov,
                        camera.aspect || 16 / 9,
                    );
                    if (st.autoRotate && !st.isPointerDown) {
                        st.targetLon += curvedAutoDirRef.current * 0.08;
                        if (st.targetLon >= dynArc.maxYawDeg) {
                            st.targetLon = dynArc.maxYawDeg;
                            curvedAutoDirRef.current = -1;
                        } else if (st.targetLon <= -dynArc.maxYawDeg) {
                            st.targetLon = -dynArc.maxYawDeg;
                            curvedAutoDirRef.current = 1;
                        }
                    }
                    st.targetFov = Math.max(dynArc.minFovDeg, Math.min(dynArc.maxFovDeg, st.targetFov));
                    st.targetLon = Math.max(-dynArc.maxYawDeg, Math.min(dynArc.maxYawDeg, st.targetLon));
                    st.targetLat = Math.max(-dynArc.maxPitchDeg, Math.min(dynArc.maxPitchDeg, st.targetLat));

                    st.lon += (st.targetLon - st.lon) * 0.16;
                    st.lat += (st.targetLat - st.lat) * 0.16;
                    st.fov += (st.targetFov - st.fov) * 0.16;

                    st.lon = Math.max(-dynArc.maxYawDeg, Math.min(dynArc.maxYawDeg, st.lon));
                    st.lat = Math.max(-dynArc.maxPitchDeg, Math.min(dynArc.maxPitchDeg, st.lat));
                    st.fov = Math.max(dynArc.minFovDeg, Math.min(dynArc.maxFovDeg, st.fov));
                } else {
                    if (st.autoRotate && !st.isPointerDown) {
                        st.targetLon += 0.06;
                    }
                    st.targetLat = Math.max(-68, Math.min(68, st.targetLat));

                    // Smooth inertia damping
                    st.lon += (st.targetLon - st.lon) * 0.16;
                    st.lat += (st.targetLat - st.lat) * 0.16;
                    st.fov += (st.targetFov - st.fov) * 0.16;
                }
            }

            const phi = THREE.MathUtils.degToRad(90 - st.lat);
            const theta = THREE.MathUtils.degToRad(st.lon);

            targetVec.set(
                500 * Math.sin(phi) * Math.cos(theta),
                500 * Math.cos(phi),
                500 * Math.sin(phi) * Math.sin(theta)
            );

            if (Math.abs(camera.fov - st.fov) > 0.04) {
                camera.fov = st.fov;
                camera.updateProjectionMatrix();
            }
            camera.lookAt(targetVec);
            renderer.render(scene, camera);

            // Project all hotspots directly via DOM refs (0 React re-renders!)
            const room = activeRoomRef.current;
            const cw = container.clientWidth || 800;
            const ch = container.clientHeight || 520;

            if (room && room.hotspots.length > 0) {
                for (const hs of room.hotspots) {
                    const el = hotspotElsRef.current[hs.id];
                    if (!el) continue;

                    if (tr.active) {
                        el.style.opacity = '0';
                        el.style.pointerEvents = 'none';
                        continue;
                    }

                    if (isCurvedModeRef.current) {
                        const arc = curvedArcRef.current;
                        const { x: pxPct, y: pyPct } = resolveFlatHotspotPercent(hs);
                        const hsYawRad = THREE.MathUtils.degToRad((pxPct / 100 - 0.5) * arc.hSpanDeg);
                        const hsY = (0.5 - pyPct / 100) * arc.arcHeight;
                        hsPosVec.set(
                            420 * Math.cos(hsYawRad),
                            (420 / 500) * hsY,
                            420 * Math.sin(hsYawRad),
                        );
                    } else {
                        // Place walk chevrons slightly lower on the floor plane for Street View perspective
                        const effectivePitch = hs.kind === 'walk' ? Math.min(hs.pitch, -12) : hs.pitch;
                        const yawRad = THREE.MathUtils.degToRad(hs.yaw);
                        const pitchRad = THREE.MathUtils.degToRad(effectivePitch);
                        hsPosVec.set(
                            420 * Math.cos(pitchRad) * Math.cos(yawRad),
                            420 * Math.sin(pitchRad),
                            420 * Math.cos(pitchRad) * Math.sin(yawRad)
                        );
                    }
                    projVec.copy(hsPosVec).project(camera);

                    const visible =
                        projVec.z < 1 &&
                        projVec.x >= -0.92 &&
                        projVec.x <= 0.92 &&
                        projVec.y >= -0.88 &&
                        projVec.y <= 0.86;

                    if (visible) {
                        const px = ((projVec.x + 1) / 2) * cw;
                        const py = ((-projVec.y + 1) / 2) * ch;
                        el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%)`;
                        el.style.opacity = '1';
                        el.style.pointerEvents = 'auto';
                    } else {
                        el.style.opacity = '0';
                        el.style.pointerEvents = 'none';
                    }
                }
            }

            // Update compass readout directly
            if (compassElRef.current) {
                if (isCurvedModeRef.current) {
                    const deg = Math.round(st.lon);
                    compassElRef.current.textContent = `Sudut: ${deg > 0 ? '+' : ''}${deg}° · Panorama Melengkung`;
                } else {
                    const normDeg = ((Math.round(st.lon) % 360) + 360) % 360;
                    const dir = dirs[Math.round(normDeg / 45) % 8];
                    compassElRef.current.textContent = `${normDeg}° ${dir}`;
                }
            }

            // Update mini-denah radar FOV cone directly
            if (radarConeRef.current && room) {
                const rad = THREE.MathUtils.degToRad(st.lon - 90);
                const halfSpread = THREE.MathUtils.degToRad(Math.max(18, st.fov * 0.42));
                const len = 18;
                const cx = room.floorplan_x;
                const cy = room.floorplan_y;
                const x1 = cx + Math.cos(rad - halfSpread) * len;
                const y1 = cy + Math.sin(rad - halfSpread) * len;
                const x2 = cx + Math.cos(rad + halfSpread) * len;
                const y2 = cy + Math.sin(rad + halfSpread) * len;
                radarConeRef.current.setAttribute(
                    'points',
                    `${cx},${cy} ${x1.toFixed(1)},${y1.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`
                );
            }
        };

        rafId = requestAnimationFrame(animate);

        const resizeObserver = new ResizeObserver(() => {
            if (!container) return;
            const w = container.clientWidth || 800;
            const h = container.clientHeight || 520;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
        });
        resizeObserver.observe(container);

        return () => {
            cancelAnimationFrame(rafId);
            resizeObserver.disconnect();
            geometry.dispose();
            if (activeCurvedGeoRef.current) {
                activeCurvedGeoRef.current.dispose();
                activeCurvedGeoRef.current = null;
            }
            fullSphereGeoRef.current = null;
            matA.dispose();
            matB.dispose();
            textureCacheRef.current.forEach((tex) => tex.dispose());
            textureCacheRef.current.clear();
            renderer.dispose();
            rendererRef.current = null;
            cameraRef.current = null;
            spheresRef.current = null;
            initialTextureLoadedRef.current = false;
        };
    }, []);

    // Initial load & unit-switch texture sync + neighbor preloading
    useEffect(() => {
        if (!activeRoom) return;
        if (isProbingMode) {
            cancelActiveGlide();
            setIsTextureLoading(false);
            return;
        }
        if (isFlatMode) {
            cancelActiveGlide();
            setIsTextureLoading(false);
            setFlatView({ x: 0, y: 0, scale: 1 });
            for (const hs of activeRoom.hotspots) {
                const neighbor = normalizedRooms.find((r) => r.id === hs.target_room_id);
                if (neighbor) {
                    void probeImageDimensions(
                        resolveAssetUrl(neighbor.panorama_image, '/assets/panoramas/real/pano-real-tamu.jpg'),
                    );
                }
            }
            return;
        }
        if (!spheresRef.current) return;
        if (rendererRef.current && cameraRef.current && mountRef.current) {
            const w = mountRef.current.clientWidth || 800;
            const h = mountRef.current.clientHeight || 520;
            rendererRef.current.setSize(w, h);
            cameraRef.current.aspect = w / h;
            cameraRef.current.updateProjectionMatrix();
        }

        // Swap geometry between Full 360° Sphere and Aspect-Preserving Curved Cylinder
        const sp = spheresRef.current;
        if (isCurvedMode) {
            const phiLength = THREE.MathUtils.degToRad(curvedArc.hSpanDeg);
            const phiStart = -phiLength / 2;
            const nextCurvedGeo = new THREE.CylinderGeometry(
                500,
                500,
                curvedArc.arcHeight,
                64,
                1,
                true,
                phiStart,
                phiLength,
            );
            nextCurvedGeo.scale(-1, 1, 1);
            nextCurvedGeo.rotateY(Math.PI / 2);
            sp.a.mesh.geometry = nextCurvedGeo;
            sp.b.mesh.geometry = nextCurvedGeo;
            if (activeCurvedGeoRef.current) {
                activeCurvedGeoRef.current.dispose();
            }
            activeCurvedGeoRef.current = nextCurvedGeo;
        } else if (fullSphereGeoRef.current) {
            sp.a.mesh.geometry = fullSphereGeoRef.current;
            sp.b.mesh.geometry = fullSphereGeoRef.current;
            if (activeCurvedGeoRef.current) {
                activeCurvedGeoRef.current.dispose();
                activeCurvedGeoRef.current = null;
            }
        }

        // Sinkronkan orientasi kamera ke initial_yaw saat ruangan aktif berubah bukan lewat glide
        const roomKey = `${unitLabel}:${activeRoom.id}:${effectiveViewMode}`;
        if (lastSyncedRoomKeyRef.current !== roomKey) {
            lastSyncedRoomKeyRef.current = roomKey;
            if (justCompletedGlideRoomKeyRef.current === `${unitLabel}:${activeRoom.id}`) {
                justCompletedGlideRoomKeyRef.current = null;
            } else if (isCurvedMode) {
                camStateRef.current.lon = 0;
                camStateRef.current.targetLon = 0;
                camStateRef.current.lat = 0;
                camStateRef.current.targetLat = 0;
                camStateRef.current.fov = curvedArc.defaultFovDeg;
                camStateRef.current.targetFov = curvedArc.defaultFovDeg;
            } else {
                camStateRef.current.lon = activeRoom.initial_yaw;
                camStateRef.current.targetLon = activeRoom.initial_yaw;
                camStateRef.current.lat = 0;
                camStateRef.current.targetLat = 0;
                camStateRef.current.fov = 75;
                camStateRef.current.targetFov = 75;
            }
        }

        // If a glide transition just completed for this room, its texture is already applied!
        const currentSlot = sp.activeSlot === 'a' ? sp.a : sp.b;
        const resolvedUrl = resolveAssetUrl(activeRoom.panorama_image, '/assets/panoramas/real/pano-real-tamu.jpg');
        const cached = textureCacheRef.current.get(resolvedUrl);

        let cancelled = false;
        if (!initialTextureLoadedRef.current || currentSlot.mat.map !== cached) {
            setIsTextureLoading(!cached);
            void loadTextureAsync(activeRoom.panorama_image).then((tex) => {
                if (
                    cancelled ||
                    isFlatModeRef.current ||
                    isProbingModeRef.current ||
                    !tex ||
                    !spheresRef.current ||
                    activeRoomRef.current?.id !== activeRoom.id
                ) {
                    setIsTextureLoading(false);
                    return;
                }
                const slot = spheresRef.current.activeSlot === 'a' ? spheresRef.current.a : spheresRef.current.b;
                slot.mat.map = tex;
                slot.mat.opacity = 1;
                slot.mat.needsUpdate = true;
                initialTextureLoadedRef.current = true;
                setIsTextureLoading(false);
            });
        }

        // Background preload all neighboring rooms so every Street View click glides instantaneously
        for (const hs of activeRoom.hotspots) {
            const neighbor = normalizedRooms.find((r) => r.id === hs.target_room_id);
            if (neighbor) {
                void loadTextureAsync(neighbor.panorama_image);
            }
        }

        return () => {
            cancelled = true;
        };
    }, [
        activeRoom,
        normalizedRooms,
        isFlatMode,
        isCurvedMode,
        effectiveViewMode,
        curvedArc.hSpanDeg,
        curvedArc.arcHeight,
        curvedArc.defaultFovDeg,
        isProbingMode,
        unitLabel,
    ]);

    const clampFlatPan = (x: number, y: number, scale: number) => {
        const layout = flatLayoutRef.current;
        return clampFlatPanForFrame(
            x,
            y,
            scale,
            layout.stageW,
            layout.stageH,
            layout.frameW,
            layout.frameH,
        );
    };

    // True Google Street View 650ms Dual-Sphere Forward Glide (or Smooth Crossfade for Flat Mode)
    const navigateToRoom = async (
        targetRoomId: string,
        opts?: { fromYaw?: number; arrivalYaw?: number | null }
    ) => {
        const seq = ++navSeqRef.current;
        const nextRoom = normalizedRooms.find((r) => r.id === targetRoomId);
        if (!nextRoom || nextRoom.id === activeRoom?.id) {
            return;
        }
        const startUnitSig = unitSignatureRef.current;

        if (isFlatMode) {
            const currentUrl = activeRoom
                ? resolveAssetUrl(activeRoom.panorama_image, '/assets/panoramas/real/pano-real-tamu.jpg')
                : null;
            const nextUrl = resolveAssetUrl(
                nextRoom.panorama_image,
                '/assets/panoramas/real/pano-real-tamu.jpg',
            );
            setIsTextureLoading(true);
            const nextDims = await probeImageDimensions(nextUrl);
            if (navSeqRef.current !== seq || unitSignatureRef.current !== startUnitSig) {
                return;
            }
            setProbedDims({ url: nextUrl, dims: nextDims });
            setIsTextureLoading(false);
            if (currentUrl && currentUrl !== nextUrl) {
                setFlatPrevImage(currentUrl);
                window.setTimeout(() => setFlatPrevImage(null), 320);
            }
            setFlatView({ x: 0, y: 0, scale: 1 });
            setActiveRoomId(nextRoom.id);
            return;
        }

        const nextUrl = resolveAssetUrl(
            nextRoom.panorama_image,
            '/assets/panoramas/real/pano-real-tamu.jpg',
        );
        const nextIsPanoramaAsset = nextUrl.includes('/assets/panoramas/');
        const cachedNextDims = getCachedImageDimensions(nextUrl);
        let nextDims: ImageDimensions | null = cachedNextDims ?? null;
        if (!nextIsPanoramaAsset && cachedNextDims === undefined) {
            setIsTextureLoading(true);
            nextDims = await probeImageDimensions(nextUrl);
            if (navSeqRef.current !== seq || unitSignatureRef.current !== startUnitSig) {
                return;
            }
            setProbedDims({ url: nextUrl, dims: nextDims });
        }

        const nextMode = resolveEffectiveViewMode(nextUrl, nextRoom.view_mode ?? null, nextDims);
        if (isCurvedMode || nextMode !== 'equirectangular') {
            if (nextMode === 'curved') {
                if (!textureCacheRef.current.has(nextUrl)) {
                    setIsTextureLoading(true);
                }
                await loadTextureAsync(nextRoom.panorama_image);
            }
            if (navSeqRef.current !== seq || unitSignatureRef.current !== startUnitSig) {
                return;
            }
            setIsTextureLoading(false);
            setProbedDims({ url: nextUrl, dims: nextDims });
            setActiveRoomId(nextRoom.id);
            return;
        }

        if (transitionRef.current.active || !spheresRef.current) {
            return;
        }

        const resolvedNext = resolveAssetUrl(nextRoom.panorama_image, '/assets/panoramas/real/pano-real-tamu.jpg');
        if (!textureCacheRef.current.has(resolvedNext)) {
            setIsTextureLoading(true);
        }

        const nextTex = await loadTextureAsync(nextRoom.panorama_image);
        if (
            navSeqRef.current !== seq ||
            unitSignatureRef.current !== startUnitSig ||
            isFlatModeRef.current ||
            isProbingModeRef.current
        ) {
            return;
        }
        setIsTextureLoading(false);
        if (!nextTex || !spheresRef.current) {
            setActiveRoomId(nextRoom.id);
            return;
        }

        const sp = spheresRef.current;
        const outSlot = sp.activeSlot === 'a' ? sp.a : sp.b;
        const inSlot = sp.activeSlot === 'a' ? sp.b : sp.a;

        const st = camStateRef.current;
        const arrivalYaw = opts?.arrivalYaw != null ? opts.arrivalYaw : nextRoom.initial_yaw;
        const glideLon =
            opts?.fromYaw != null ? shortestAngleTarget(st.lon, opts.fromYaw) : st.lon;

        // Pre-rotate incoming sphere so arrivalYaw aligns seamlessly with glideLon!
        inSlot.mat.map = nextTex;
        inSlot.mat.opacity = 0;
        inSlot.mat.needsUpdate = true;
        inSlot.mesh.rotation.y = THREE.MathUtils.degToRad(arrivalYaw - glideLon);
        inSlot.mesh.scale.setScalar(1.06);
        inSlot.mesh.renderOrder = 2;

        outSlot.mat.opacity = 1;
        outSlot.mesh.renderOrder = 1;

        setIsGliding(true);
        transitionRef.current = {
            active: true,
            startTime: performance.now(),
            duration: GLIDE_DURATION_MS,
            startLon: st.lon,
            glideLon,
            startLat: st.lat,
            arrivalYaw,
            nextRoomId: nextRoom.id,
        };
    };

    const jumpToFloor = (level: number) => {
        const target = normalizedRooms.find((r) => r.floor_level === level);
        if (target) {
            void navigateToRoom(target.id, { arrivalYaw: target.initial_yaw });
        }
    };

    const updateFloorPuck = (clientX: number, clientY: number) => {
        const puck = puckElRef.current;
        const stage = stageRef.current;
        if (!puck || !stage) return;

        if (
            isFlatModeRef.current ||
            isProbingModeRef.current ||
            camStateRef.current.isPointerDown ||
            hoveringHotspotRef.current ||
            transitionRef.current.active
        ) {
            puck.style.opacity = '0';
            return;
        }

        const rect = stage.getBoundingClientRect();
        const x = clientX - rect.left;
        const y = clientY - rect.top;
        const onFloor = y > rect.height * 0.54 && y < rect.height - 16;

        if (onFloor) {
            const depthRatio = Math.max(0, Math.min(1, (y - rect.height * 0.54) / (rect.height * 0.46)));
            const scale = 0.72 + depthRatio * 0.55;
            puck.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(2)})`;
            puck.style.opacity = '1';
        } else {
            puck.style.opacity = '0';
        }
    };

    const hideFloorPuck = () => {
        if (puckElRef.current) puckElRef.current.style.opacity = '0';
    };

    const gpanoPartialArc = useMemo(() => {
        if (!activeRoom?.gpano?.is_partial) return null;
        return computeGpanoSphereArc(activeRoom.gpano);
    }, [activeRoom?.gpano]);

    const gpanoPartialArcRef = useRef(gpanoPartialArc);
    gpanoPartialArcRef.current = gpanoPartialArc;

    const handlePointerDown = (clientX: number, clientY: number) => {
        pointerDownPosRef.current = { x: clientX, y: clientY };
        if (isProbingMode) return;
        if (isFlatMode) {
            if (flatView.scale <= 1.001) return;
            flatDragRef.current = {
                active: true,
                startX: clientX,
                startY: clientY,
                origX: flatView.x,
                origY: flatView.y,
            };
            setIsFlatDragging(true);
            return;
        }
        if (transitionRef.current.active) return;
        const st = camStateRef.current;
        st.isPointerDown = true;
        st.startX = clientX;
        st.startY = clientY;
        st.startLon = st.targetLon;
        st.startLat = st.targetLat;
        hideFloorPuck();
    };

    const handlePointerMove = (clientX: number, clientY: number) => {
        if (isProbingMode) return;
        if (isFlatMode) {
            if (!flatDragRef.current.active) return;
            const rawX = flatDragRef.current.origX + (clientX - flatDragRef.current.startX);
            const rawY = flatDragRef.current.origY + (clientY - flatDragRef.current.startY);
            setFlatView((prev) => ({
                ...prev,
                ...clampFlatPan(rawX, rawY, prev.scale),
            }));
            return;
        }
        updateFloorPuck(clientX, clientY);
        const st = camStateRef.current;
        if (!st.isPointerDown) return;
        st.targetLon = (st.startX - clientX) * 0.18 + st.startLon;
        st.targetLat = (clientY - st.startY) * 0.16 + st.startLat;
    };

    const handlePointerUp = () => {
        flatDragRef.current.active = false;
        setIsFlatDragging(false);
        camStateRef.current.isPointerDown = false;
        camStateRef.current.pinchDist = 0;
    };

    const zoomIn = () => {
        if (isProbingMode) return;
        if (isFlatMode) {
            setFlatView((prev) => {
                const nextScale = Math.min(2.5, +(prev.scale + 0.25).toFixed(2));
                return { scale: nextScale, ...clampFlatPan(prev.x, prev.y, nextScale) };
            });
            return;
        }
        const minFov = isCurvedMode ? curvedArc.minFovDeg : 40;
        camStateRef.current.targetFov = Math.max(minFov, camStateRef.current.targetFov - 8);
    };

    const zoomOut = () => {
        if (isProbingMode) return;
        if (isFlatMode) {
            setFlatView((prev) => {
                const nextScale = Math.max(1.0, +(prev.scale - 0.25).toFixed(2));
                return { scale: nextScale, ...clampFlatPan(prev.x, prev.y, nextScale) };
            });
            return;
        }
        const maxFov = isCurvedMode ? curvedArc.maxFovDeg : 95;
        camStateRef.current.targetFov = Math.min(maxFov, camStateRef.current.targetFov + 8);
    };

    const handleStageMouseUp = (e: React.MouseEvent) => {
        const down = pointerDownPosRef.current;
        pointerDownPosRef.current = null;
        handlePointerUp();

        if (!editorMode || !placingMarker || !onPlaceMarker3D || !down || !stageRef.current) {
            return;
        }
        const dist = Math.hypot(e.clientX - down.x, e.clientY - down.y);
        if (dist > 6) return; // Dragging camera, not clicking to place marker

        const rect = stageRef.current.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;

        if (isFlatMode) {
            const relX = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
            const relY = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
            const { yaw, pitch } = percentToYawPitch(relX, relY);
            onPlaceMarker3D({
                yaw,
                pitch,
                x: Math.round(relX * 10) / 10,
                y: Math.round(relY * 10) / 10,
            });
            return;
        }

        const cam = cameraRef.current;
        if (!cam) return;
        const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        const dir = new THREE.Vector3(ndcX, ndcY, 0.5).unproject(cam).sub(cam.position).normalize();
        const yawDeg = Math.round(THREE.MathUtils.radToDeg(Math.atan2(dir.z, dir.x)) * 10) / 10;
        const pitchDeg =
            Math.round(THREE.MathUtils.radToDeg(Math.asin(Math.max(-1, Math.min(1, dir.y)))) * 10) / 10;

        if (isCurvedMode) {
            const arc = curvedArcRef.current;
            const cylRadius = 500;
            const arcHeight = Math.max(1, arc.arcHeight);
            const xPct = Math.max(
                2,
                Math.min(98, Math.round(((yawDeg / arc.hSpanDeg + 0.5) * 100) * 10) / 10),
            );
            const yOffset = Math.tan(THREE.MathUtils.degToRad(pitchDeg)) * cylRadius;
            const yPct = Math.max(
                5,
                Math.min(95, Math.round(((0.5 - yOffset / arcHeight) * 100) * 10) / 10),
            );
            onPlaceMarker3D({ yaw: yawDeg, pitch: pitchDeg, x: xPct, y: yPct });
        } else {
            const { x, y } = yawPitchToPercent(yawDeg, pitchDeg);
            onPlaceMarker3D({ yaw: yawDeg, pitch: pitchDeg, x, y });
        }
    };

    const resetView = () => {
        if (isProbingMode) return;
        if (isFlatMode) {
            setFlatView({ x: 0, y: 0, scale: 1 });
            return;
        }
        if (isCurvedMode) {
            camStateRef.current.targetLon = 0;
            camStateRef.current.targetLat = 0;
            camStateRef.current.targetFov = curvedArc.defaultFovDeg;
            return;
        }
        const yaw = activeRoom?.initial_yaw ?? 0;
        camStateRef.current.targetLon = shortestAngleTarget(camStateRef.current.lon, yaw);
        camStateRef.current.targetLat = 0;
        camStateRef.current.targetFov = 75;
    };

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
                        <span
                            className={`hidden sm:inline-flex shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                isProbingMode
                                    ? 'bg-white/10 text-[#E3DDD3]'
                                    : isFlatMode || isCurvedMode
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : activeRoom.zone === 'outdoor'
                                        ? 'bg-emerald-500/20 text-emerald-300'
                                        : 'bg-white/10 text-[#E3DDD3]'
                            }`}
                        >
                            {isProbingMode
                                ? 'Memuat Sudut Pandang'
                                : isFlatMode
                                  ? 'Walkthrough Foto'
                                  : isCurvedMode
                                    ? 'Panorama 3D'
                                    : 'Street View 360°'}
                        </span>
                        <div className="min-w-0">
                            <div className="font-display text-lg font-semibold leading-tight truncate">
                                {unitLabel} — {activeRoom.name}
                            </div>
                            <div className="hidden md:block text-[11px] text-[#C7BCAA]">
                                {isProbingMode
                                    ? 'Mendeteksi dimensi & sudut pandang gambar secara otomatis...'
                                    : isFlatMode
                                      ? 'Scroll/tombol untuk zoom · geser saat diperbesar · klik hotspot untuk melangkah antar ruangan & lantai'
                                      : isCurvedMode
                                        ? 'Geser kiri/kanan untuk melihat panorama melengkung · klik Putar untuk menyapu otomatis · klik panah untuk melangkah'
                                        : 'Geser untuk melihat 360° · arahkan ke panah lantai untuk melangkah ala Google Street View'}
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 max-w-full">
                        {editorMode && (
                            <div className="inline-flex flex-wrap items-center gap-1.5">
                                {onSetInitialYaw && !isFlatMode && (
                                    <button
                                        type="button"
                                        onClick={() => onSetInitialYaw(Math.round(camStateRef.current.lon))}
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
                        )}

                        {!editorMode && !isProbingMode && (canToggle360 || canToggleCurved) ? (
                            <div className="inline-flex items-center gap-0.5 rounded-lg border border-white/15 bg-white/5 p-0.5">
                                <button
                                    type="button"
                                    onClick={() => setManualViewModeOverride(canToggle360 ? '360' : 'curved')}
                                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                                        effectiveViewMode !== 'flat'
                                            ? 'bg-[#9A6B3F] text-[#FAF8F4]'
                                            : 'text-[#C7BCAA] hover:text-white'
                                    }`}
                                >
                                    <Compass className="h-3 w-3" />
                                    {canToggle360 ? '360° View' : 'Panorama 3D'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setManualViewModeOverride('flat')}
                                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                                        effectiveViewMode === 'flat'
                                            ? 'bg-[#9A6B3F] text-[#FAF8F4]'
                                            : 'text-[#C7BCAA] hover:text-white'
                                    }`}
                                >
                                    Foto Proporsional
                                </button>
                            </div>
                        ) : !isProbingMode ? (
                            <span
                                title="Foto potret/statis ditampilkan proporsional penuh tanpa distorsi"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200"
                            >
                                Foto Proporsional
                            </span>
                        ) : null}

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

                {/* Persistent Dual-Sphere Three.js Canvas Stage */}
                <div
                    ref={stageRef}
                    style={
                        !isFlatMode
                            ? {
                                  background:
                                      'radial-gradient(ellipse 90% 70% at 50% 50%, #26221D 0%, #191714 58%, #100F0D 100%)',
                              }
                            : undefined
                    }
                    className={`relative w-full select-none overflow-hidden bg-[#141311] ${
                        editorMode && placingMarker
                            ? 'cursor-crosshair'
                            : isFlatMode && flatView.scale <= 1.001
                              ? 'cursor-default'
                              : 'cursor-grab active:cursor-grabbing'
                    } ${isFullscreen ? 'flex-1' : editorMode ? 'h-[430px] sm:h-[480px]' : 'h-[460px] sm:h-[550px]'}`}
                    onMouseDown={(e) => handlePointerDown(e.clientX, e.clientY)}
                    onMouseMove={(e) => handlePointerMove(e.clientX, e.clientY)}
                    onMouseUp={handleStageMouseUp}
                    onMouseLeave={() => {
                        handlePointerUp();
                        hideFloorPuck();
                    }}
                    onTouchStart={(e) => {
                        if (isProbingMode) return;
                        if (isFlatMode) {
                            if (e.touches.length === 2) {
                                const dx = e.touches[0].clientX - e.touches[1].clientX;
                                const dy = e.touches[0].clientY - e.touches[1].clientY;
                                flatPinchRef.current.dist = Math.hypot(dx, dy);
                                flatDragRef.current.active = false;
                                setIsFlatDragging(false);
                            } else if (e.touches[0]) {
                                flatPinchRef.current.dist = 0;
                                handlePointerDown(e.touches[0].clientX, e.touches[0].clientY);
                            }
                            return;
                        }
                        if (e.touches.length === 2) {
                            const dx = e.touches[0].clientX - e.touches[1].clientX;
                            const dy = e.touches[0].clientY - e.touches[1].clientY;
                            camStateRef.current.pinchDist = Math.hypot(dx, dy);
                            camStateRef.current.isPointerDown = false;
                        } else if (e.touches[0]) {
                            handlePointerDown(e.touches[0].clientX, e.touches[0].clientY);
                        }
                    }}
                    onTouchMove={(e) => {
                        if (isProbingMode) return;
                        if (isFlatMode) {
                            if (e.touches.length === 2 && flatPinchRef.current.dist > 0) {
                                const dx = e.touches[0].clientX - e.touches[1].clientX;
                                const dy = e.touches[0].clientY - e.touches[1].clientY;
                                const dist = Math.hypot(dx, dy);
                                const ratio = dist / flatPinchRef.current.dist;
                                flatPinchRef.current.dist = dist;
                                setFlatView((prev) => {
                                    const nextScale = Math.max(
                                        1.0,
                                        Math.min(2.5, +(prev.scale * ratio).toFixed(3)),
                                    );
                                    return {
                                        scale: nextScale,
                                        ...clampFlatPan(prev.x, prev.y, nextScale),
                                    };
                                });
                            } else if (e.touches.length === 1 && e.touches[0] && flatViewRef.current.scale > 1.001) {
                                handlePointerMove(e.touches[0].clientX, e.touches[0].clientY);
                            }
                            return;
                        }
                        if (e.touches.length === 2 && camStateRef.current.pinchDist > 0) {
                            const dx = e.touches[0].clientX - e.touches[1].clientX;
                            const dy = e.touches[0].clientY - e.touches[1].clientY;
                            const dist = Math.hypot(dx, dy);
                            const delta = camStateRef.current.pinchDist - dist;
                            const minFov = isCurvedModeRef.current ? curvedArcRef.current.minFovDeg : 40;
                            const maxFov = isCurvedModeRef.current ? curvedArcRef.current.maxFovDeg : 95;
                            camStateRef.current.targetFov = Math.max(
                                minFov,
                                Math.min(maxFov, camStateRef.current.targetFov + delta * 0.12)
                            );
                            camStateRef.current.pinchDist = dist;
                        } else if (e.touches[0]) {
                            handlePointerMove(e.touches[0].clientX, e.touches[0].clientY);
                        }
                    }}
                    onTouchEnd={() => {
                        flatPinchRef.current.dist = 0;
                        handlePointerUp();
                    }}
                >
                    <div
                        ref={mountRef}
                        className={`h-full w-full ${!is360Active ? 'pointer-events-none opacity-0 absolute inset-0' : ''}`}
                    />

                    {/* Proportional Flat Walkthrough Stage (0% crop, frameW x frameH centered) */}
                    {isFlatMode && (
                        <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#141311]">
                            <div
                                style={{
                                    width: flatFrame.width > 0 ? `${flatFrame.width}px` : undefined,
                                    height: flatFrame.height > 0 ? `${flatFrame.height}px` : undefined,
                                    transform: `translate3d(${flatView.x}px, ${flatView.y}px, 0) scale(${flatView.scale})`,
                                    transition: isFlatDragging
                                        ? 'none'
                                        : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
                                }}
                                className="relative shrink-0 origin-center will-change-transform"
                            >
                                <img
                                    key={resolvedRoomUrl}
                                    src={resolvedRoomUrl}
                                    alt={activeRoom.name}
                                    draggable={false}
                                    data-url={resolvedRoomUrl}
                                    onLoad={(e) => {
                                        const imgEl = e.currentTarget;
                                        if (imgEl.dataset.url !== resolvedRoomUrlRef.current) return;
                                        if (imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0) {
                                            const nextDims = {
                                                width: imgEl.naturalWidth,
                                                height: imgEl.naturalHeight,
                                            };
                                            setProbedDims((prev) => {
                                                if (
                                                    prev?.url === resolvedRoomUrl &&
                                                    prev.dims?.width === nextDims.width &&
                                                    prev.dims?.height === nextDims.height
                                                ) {
                                                    return prev;
                                                }
                                                return { url: resolvedRoomUrl, dims: nextDims };
                                            });
                                        }
                                    }}
                                    className="block h-full w-full select-none pointer-events-none"
                                />
                                {flatPrevImage && (
                                    <img
                                        src={flatPrevImage}
                                        alt=""
                                        draggable={false}
                                        className="pointer-events-none absolute inset-0 block h-full w-full opacity-0 transition-opacity duration-300 select-none"
                                    />
                                )}

                                {/* Flat-Mode Interactive Hotspots */}
                                {activeRoom.hotspots.map((hs) => {
                                    const { x: posX, y: posY } = resolveFlatHotspotPercent(hs);
                                    const isStairs = hs.kind === 'stairs_up' || hs.kind === 'stairs_down';
                                    const isDoor = hs.kind === 'door';
                                    const isInfo = hs.kind === 'info';

                                    return (
                                        <button
                                            key={hs.id}
                                            type="button"
                                            onMouseDown={(e) => e.stopPropagation()}
                                            onTouchStart={(e) => e.stopPropagation()}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                void navigateToRoom(hs.target_room_id);
                                            }}
                                            style={{ left: `${posX}%`, top: `${posY}%` }}
                                            aria-label={hs.label}
                                            className={`group absolute z-20 -translate-x-1/2 -translate-y-1/2 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-semibold shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-md transition duration-200 hover:scale-105 cursor-pointer border ${
                                                isStairs
                                                    ? 'bg-[#92400E]/90 text-[#FEF3C7] border-[#FBBF24]/80 hover:bg-[#B45309]'
                                                    : isDoor
                                                      ? 'bg-[#9A6B3F]/90 text-[#FAF8F4] border-[#E8C9A4]/80 hover:bg-[#7D5530]'
                                                      : 'bg-[#1C1B18]/85 text-[#FAF8F4] border-white/40 hover:bg-[#9A6B3F]'
                                            }`}
                                        >
                                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/20">
                                                {isStairs ? (
                                                    hs.kind === 'stairs_up' ? (
                                                        <ArrowUpRight className="h-3.5 w-3.5" />
                                                    ) : (
                                                        <ArrowDownRight className="h-3.5 w-3.5" />
                                                    )
                                                ) : isDoor ? (
                                                    <DoorOpen className="h-3.5 w-3.5" />
                                                ) : isInfo ? (
                                                    <Info className="h-3.5 w-3.5" />
                                                ) : (
                                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                                )}
                                            </span>
                                            <span className="whitespace-nowrap">{hs.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Street View Perspective Floor Cursor Puck */}
                    {is360Active && (
                        <div
                            ref={puckElRef}
                            style={{ left: 0, top: 0, opacity: 0 }}
                            className="pointer-events-none absolute z-10 transition-opacity duration-150 hidden sm:block"
                        >
                            <div className="h-6 w-14 rounded-full border-2 border-white/85 bg-white/15 shadow-[0_0_20px_rgba(255,255,255,0.45)] backdrop-blur-[1px]" />
                        </div>
                    )}

                    {/* Loading / Probing indicator */}
                    {(isTextureLoading || isProbingMode) && (
                        <div className="pointer-events-none absolute left-1/2 top-4 z-20 -translate-x-1/2 rounded-full bg-[#1C1B18]/80 px-3.5 py-1 text-[11px] font-medium text-[#E8C9A4] backdrop-blur-sm">
                            {isProbingMode
                                ? 'Memuat sudut pandang...'
                                : isFlatMode
                                  ? 'Memuat ruang...'
                                  : isCurvedMode
                                    ? 'Menyiapkan panorama 3D...'
                                    : 'Menyiapkan panorama 4K...'}
                        </div>
                    )}

                    {/* Compass HUD (Top Left — 360° & Curved Mode) */}
                    {is360Active && (
                        <div className="pointer-events-none absolute left-4 top-4 z-20 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#1C1B18]/70 px-3 py-1 text-[11px] font-mono-tech text-[#FAF8F4] backdrop-blur-sm">
                            <Compass className="h-3.5 w-3.5 text-[#E8C9A4]" />
                            <span ref={compassElRef}>
                                {isCurvedMode ? 'Sudut: 0° · Panorama Melengkung' : '0° U'}
                            </span>
                            {isGliding && <span className="ml-1 text-[10px] text-[#E8C9A4]">· Melangkah</span>}
                        </div>
                    )}

                    {/* Google Street View 3D Perspective Floor Chevrons & Stair/Door Markers (360° Mode) */}
                    {is360Active &&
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
                                onMouseEnter={() => {
                                    hoveringHotspotRef.current = true;
                                    hideFloorPuck();
                                }}
                                onMouseLeave={() => {
                                    hoveringHotspotRef.current = false;
                                }}
                                onMouseDown={(e) => e.stopPropagation()}
                                onTouchStart={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    void navigateToRoom(hs.target_room_id, {
                                        fromYaw: hs.yaw,
                                        arrivalYaw: hs.target_yaw,
                                    });
                                }}
                                style={{ left: 0, top: 0, opacity: 0, pointerEvents: 'none' }}
                                aria-label={hs.label}
                                className="group absolute z-20 flex flex-col items-center bg-transparent border-0 p-1 cursor-pointer focus:outline-none"
                            >
                                {/* Hover Destination Tooltip (always visible on mobile touch, smooth fade-in on desktop hover) */}
                                <span
                                    className={`mb-1.5 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold shadow-lg backdrop-blur-md whitespace-nowrap transition-all duration-200 sm:opacity-0 sm:translate-y-1.5 sm:group-hover:opacity-100 sm:group-hover:translate-y-0 ${
                                        isStairs
                                            ? 'bg-[#78350F]/90 text-[#FEF3C7] border border-[#F59E0B]/60'
                                            : 'bg-[#1C1B18]/85 text-[#FAF8F4] border border-white/20'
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

                                {/* 3D Perspective-Tilted Street View Chevron Disc */}
                                <div style={{ perspective: '420px' }}>
                                    <div
                                        style={{
                                            transform: 'rotateX(60deg)',
                                            transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), filter 220ms ease, background-color 220ms ease',
                                        }}
                                        className={`flex h-14 w-16 items-center justify-center rounded-full border-2 shadow-[0_10px_24px_rgba(0,0,0,0.45)] backdrop-blur-[2px] group-hover:scale-115 ${
                                            isStairs
                                                ? 'border-[#FBBF24] bg-[#D97706]/45 group-hover:bg-[#D97706]/75 group-hover:shadow-[0_0_24px_rgba(251,191,36,0.75)]'
                                                : isDoor
                                                  ? 'border-[#E8C9A4] bg-[#9A6B3F]/45 group-hover:bg-[#9A6B3F]/80 group-hover:shadow-[0_0_24px_rgba(232,201,164,0.75)]'
                                                  : 'border-white/90 bg-white/25 group-hover:bg-white/45 group-hover:shadow-[0_0_24px_rgba(255,255,255,0.75)]'
                                        }`}
                                    >
                                        <svg
                                            width="38"
                                            height="28"
                                            viewBox="0 0 38 28"
                                            className="drop-shadow-[0_2px_4px_rgba(0,0,0,0.55)]"
                                        >
                                            <path
                                                d="M6 19 L19 6 L32 19"
                                                fill="none"
                                                stroke={isStairs ? '#FEF3C7' : '#FFFFFF'}
                                                strokeWidth="4.4"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                            />
                                            <path
                                                d="M11 25 L19 17 L27 25"
                                                fill="none"
                                                stroke={isStairs ? '#FDE68A' : '#FFFFFF'}
                                                strokeOpacity="0.65"
                                                strokeWidth="3.2"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                            />
                                        </svg>
                                    </div>
                                </div>
                            </button>
                        );
                    })}

                    {/* Interactive Multi-Floor Denah Overlay with Live FOV Radar Cone */}
                    {showDenah && (
                        <div
                            className="absolute right-4 top-4 z-20 w-60 rounded-xl border border-[#E3DDD3] bg-[#FAF8F4]/95 p-3 text-[#1C1B18] shadow-xl backdrop-blur-sm hidden sm:block"
                            onMouseDown={(e) => e.stopPropagation()}
                            onTouchStart={(e) => e.stopPropagation()}
                            onMouseEnter={() => {
                                hoveringHotspotRef.current = true;
                                hideFloorPuck();
                            }}
                            onMouseLeave={() => {
                                hoveringHotspotRef.current = false;
                            }}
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

                                {/* SVG Connectors & Live Radar FOV Cone */}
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
                                        })
                                    )}
                                    <polygon
                                        ref={radarConeRef}
                                        points={`${activeRoom.floorplan_x},${activeRoom.floorplan_y} ${activeRoom.floorplan_x},${activeRoom.floorplan_y}`}
                                        fill="#9A6B3F"
                                        fillOpacity="0.32"
                                    />
                                </svg>

                                {/* Clickable Room Pins */}
                                {activeFloorRooms.map((sc) => {
                                    const isActive = sc.id === activeRoom.id;
                                    return (
                                        <button
                                            key={sc.id}
                                            type="button"
                                            title={`${sc.code}. ${sc.name}`}
                                            onClick={() => void navigateToRoom(sc.id, { arrivalYaw: sc.initial_yaw })}
                                            style={{ left: `${sc.floorplan_x}%`, top: `${sc.floorplan_y}%` }}
                                            className={`absolute -translate-x-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full font-mono-tech text-[9px] font-bold transition cursor-pointer ${
                                                isActive
                                                    ? 'bg-[#9A6B3F] text-[#FAF8F4] ring-4 ring-[#9A6B3F]/35 scale-110 z-10'
                                                    : 'bg-[#1C1B18] text-[#FAF8F4] hover:bg-[#9A6B3F]'
                                            }`}
                                        >
                                            {sc.code}
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[#524E46]">
                                <span className="truncate">
                                    Aktif: <strong className="text-[#1C1B18]">{activeRoom.name}</strong>
                                </span>
                            </div>
                        </div>
                    )}

                    {/* Scene Description Pill */}
                    {showControls && activeRoom.description && (
                        <div className="pointer-events-none absolute left-4 bottom-4 z-20 max-w-md rounded-xl bg-[#1C1B18]/75 px-3.5 py-2.5 text-[12px] leading-relaxed text-[#FAF8F4]/95 backdrop-blur-sm hidden sm:block">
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
                                    onClick={() => void navigateToRoom(sc.id, { arrivalYaw: sc.initial_yaw })}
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
                            {is360Active && (
                                <button
                                    type="button"
                                    onClick={() => setAutoRotate((v) => !v)}
                                    className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-[12px] font-medium hover:bg-white/20 cursor-pointer"
                                >
                                    {autoRotate ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                                    <span>{autoRotate ? 'Jeda' : 'Putar'}</span>
                                </button>
                            )}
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
                            <button
                                type="button"
                                onClick={() => setShowDenah((v) => !v)}
                                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-semibold transition cursor-pointer ${
                                    showDenah ? 'bg-[#9A6B3F] text-[#FAF8F4]' : 'bg-white/10 text-[#FAF8F4] hover:bg-white/20'
                                }`}
                            >
                                <MapIcon className="h-3.5 w-3.5" />
                                Denah
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {!isFullscreen && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#524E46]">
                    <span className="inline-flex items-center gap-1.5">
                        <Compass className="h-4 w-4 text-[#9A6B3F]" />
                        {isFlatMode
                            ? 'Hybrid Walkthrough Foto Proporsional Multi-Lantai — zoom & geser foto, lalu klik hotspot untuk berpindah ruangan & lantai.'
                            : isCurvedMode
                              ? 'Panorama Interaktif 3D Melengkung — geser kiri/kanan untuk melihat ruang tanpa sambungan, lalu klik panah untuk melangkah.'
                              : 'Street View 360° Walkthrough Multi-Lantai — arahkan ke panah lantai untuk melangkah mulus antar ruangan & lantai.'}
                    </span>
                    <span className="font-mono-tech">
                        {normalizedRooms.length} Titik · {floorLevels.length} Lantai
                    </span>
                </div>
            )}
        </div>
    );
}
