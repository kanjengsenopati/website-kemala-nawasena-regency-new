import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
    ArrowDownRight,
    ArrowUpRight,
    Check,
    Compass,
    Crosshair,
    DoorOpen,
    ExternalLink,
    Eye,
    EyeOff,
    Info,
    Layers,
    MapPin,
    Maximize2,
    Minimize2,
    Pause,
    Play,
    RotateCcw,
    Share2,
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
import type { TourHotspotKind, UnitTourHotspot, UnitTourRoom, VirtualTourScene } from '../../types/domain';

interface VirtualTour360Props {
    rooms: UnitTourRoom[] | null;
    scenes?: VirtualTourScene[];
    unitLabel: string;
    floorplanImage?: string | null;
    /** Slug unit untuk mengaktifkan tombol Buka VR Penuh (/tour/:slug) & Salin Link Share */
    shareSlug?: string;
    /** Mode 100% fullscreen imersif untuk halaman dedicated /tour/:slug (tanpa chrome card luar) */
    immersiveMode?: boolean;
    onScheduleClick?: () => void;
    /** Mode studio admin WYSIWYG: klik langsung di kanvas 3D untuk taruh panah & simpan arah awal */
    editorMode?: boolean;
    controlledRoomId?: string;
    onRoomChange?: (roomId: string) => void;
    placingMarker?: boolean;
    onTogglePlacingMarker?: (placing: boolean) => void;
    onPlaceMarker3D?: (coords: { yaw: number; pitch: number; x: number; y: number }) => void;
    onSetInitialYaw?: (yaw: number) => void;
}

interface NormalizedHotspot extends UnitTourHotspot {
    kind: TourHotspotKind;
    yaw: number;
    pitch: number;
}

interface NormalizedRoom extends UnitTourRoom {
    code: string;
    floor_level: number;
    floor_label: string;
    zone: 'outdoor' | 'indoor';
    floorplan_x: number;
    floorplan_y: number;
    floorplan_image: string;
    hotspots: NormalizedHotspot[];
}

const COMPASS_DIRS = ['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'] as const;

// Konstanta Proyeksi 3D Pannini Arsitektural (standar interior 3D: lurus vertikal & horizontal + depth 3D nyata)
const PANNINI_D = 0.75;
const PANNINI_DEFAULT_FOV = 50; // derajat — menampilkan ~89% tinggi ruang secara lega tanpa melengkung
const PANNINI_MIN_FOV = 22; // zoom-in tajam ~2.3x
const PANNINI_MAX_FOV = 56; // zoom-out aman 0% celah hitam
const PANNINI_HALF_H = (1 + PANNINI_D) * Math.tan(THREE.MathUtils.degToRad(PANNINI_MAX_FOV * 0.5));

const PANNINI_VERT_SHADER = /* glsl */ `
varying vec2 vUv;
void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const PANNINI_FRAG_SHADER = /* glsl */ `
precision highp float;

uniform sampler2D uTex;
uniform float uLon;
uniform float uLatOffset;
uniform float uFovRad;
uniform float uAspect;
uniform float uPannini;
uniform float uHalfH;
uniform float uHasTex;

varying vec2 vUv;

void main() {
    if (uHasTex < 0.5) {
        gl_FragColor = vec4(0.078, 0.075, 0.067, 1.0);
        return;
    }

    vec2 ndc = vUv * 2.0 - 1.0;
    float tanHalfV = tan(uFovRad * 0.5);
    float x = ndc.x * uAspect * tanHalfV;
    float y = ndc.y * tanHalfV;

    // Proyeksi 3D Pannini: mata kamera di (0, 0, d) memproyeksikan sinar ke silinder 360° (X^2 + Z^2 = 1)
    float d = uPannini;
    float a = 1.0 + x * x;
    float disc = max(0.0, d * d + a * (1.0 - d * d));
    float t = (d + sqrt(disc)) / a;

    float cx = t * x;
    float cz = d - t;
    float cy = t * y;

    // Sudut azimut 3D sejati pada silinder 360° + rotasi kamera uLon
    float deltaTheta = atan(cx, -cz);
    float u = fract(0.5 + (uLon + deltaTheta) / 6.28318530718);

    // Pemetaan vertikal bebas celah hitam
    float v = 0.5 - (cy + uLatOffset) / (2.0 * uHalfH);
    v = clamp(v, 0.001, 0.999);

    gl_FragColor = texture2D(uTex, vec2(u, 1.0 - v));
    #include <colorspace_fragment>
}
`;

function modPositive(n: number, m: number): number {
    return ((n % m) + m) % m;
}

function wrapPi(rad: number): number {
    let r = (rad + Math.PI) % (2 * Math.PI);
    if (r < 0) r += 2 * Math.PI;
    return r - Math.PI;
}

/** Menghitung batas aman offset vertikal uLatOffset agar 0% celah hitam pada FOV saat ini */
function computeMaxLatOffset(fovDeg: number): number {
    const tanHalfV = Math.tan(THREE.MathUtils.degToRad(fovDeg * 0.5));
    const maxCyAtCenter = (1 + PANNINI_D) * tanHalfV;
    return Math.max(0, PANNINI_HALF_H - maxCyAtCenter);
}

function normalizeRooms(rooms: UnitTourRoom[] | null, fallbackFloorplan?: string | null): NormalizedRoom[] {
    return (rooms ?? []).map((room, index) => {
        const floorLevel = room.floor_level ?? (index >= 5 ? 2 : 1);
        const floorLabel = room.floor_label || `Lantai ${floorLevel}`;
        const zone: 'outdoor' | 'indoor' = room.zone ?? (index === 0 ? 'outdoor' : 'indoor');
        const defaultX = 24 + (index % 4) * 18;
        const defaultY = floorLevel === 1 ? 68 - (index % 3) * 18 : 55 - (index % 3) * 16;

        const hotspots: NormalizedHotspot[] = (room.hotspots ?? []).map((h, hIdx) => {
            const kind: TourHotspotKind =
                h.kind ??
                (/tangga|lantai 2|naik/i.test(h.label)
                    ? 'stairs_up'
                    : /turun|lantai 1/i.test(h.label)
                      ? 'stairs_down'
                      : /masuk|pintu|beranda/i.test(h.label)
                        ? 'door'
                        : 'walk');

            const yaw =
                typeof h.yaw === 'number'
                    ? h.yaw
                    : typeof h.x === 'number'
                      ? (h.x - 50) * 3.6
                      : (hIdx - 0.5) * 45;
            const pitch =
                typeof h.pitch === 'number'
                    ? h.pitch
                    : typeof h.y === 'number'
                      ? (50 - h.y) * 0.9
                      : -14;

            return {
                ...h,
                kind,
                yaw,
                pitch,
            };
        });

        return {
            ...room,
            code: String(index + 1).padStart(2, '0'),
            floor_level: floorLevel,
            floor_label: floorLabel,
            zone,
            floorplan_x: room.floorplan_x ?? defaultX,
            floorplan_y: room.floorplan_y ?? defaultY,
            floorplan_image:
                room.floorplan_image ||
                fallbackFloorplan ||
                (floorLevel === 2
                    ? '/assets/arch/floorplan-lantai-2.svg'
                    : '/assets/arch/floorplan-lantai-1.svg'),
            hotspots,
        };
    });
}

/**
 * VirtualTour360 — True 3D WebGL Pannini Architectural 360° Renderer (Three.js Shader).
 * - Rotasi kamera 3D nyata 0°–360° tak terbatas dengan inersia 60fps & tilt vertikal natural.
 * - Proyeksi 3D Pannini (d=0.75): menjaga garis vertikal & horizontal (kusen, meja, plafon) tetap lurus tanpa lengkungan busur.
 * - Kunci matematis 0% celah hitam + cosine seam feathering 0°/360° + tekstur tajam maxAnisotropy.
 * - Proyeksi hotspot 3D aljabar eksak + animasi dolly-zoom saat berpindah ruangan.
 */
export function VirtualTour360({
    rooms,
    scenes,
    unitLabel,
    floorplanImage,
    shareSlug,
    immersiveMode = false,
    onScheduleClick,
    editorMode = false,
    controlledRoomId,
    onRoomChange,
    placingMarker = false,
    onTogglePlacingMarker,
    onPlaceMarker3D,
    onSetInitialYaw,
}: VirtualTour360Props) {
    const resolvedRoomsInput = useMemo<UnitTourRoom[]>(() => {
        if (rooms && rooms.length > 0) return rooms;
        if (scenes && scenes.length > 0) {
            return scenes.map((s) => ({
                id: String(s.id),
                name: s.title,
                description: s.description ?? '',
                initial_yaw: 0,
                panorama_image: s.panorama_image,
                hotspots: [],
            }));
        }
        return [];
    }, [rooms, scenes]);

    const normalizedRooms = useMemo(
        () => normalizeRooms(resolvedRoomsInput, floorplanImage),
        [resolvedRoomsInput, floorplanImage],
    );

    const [internalRoomId, setInternalRoomId] = useState<string>(normalizedRooms[0]?.id ?? '');
    const activeRoomId = controlledRoomId ?? internalRoomId;
    const setActiveRoomId = (id: string) => {
        setInternalRoomId(id);
        onRoomChange?.(id);
    };

    const [autoRotate, setAutoRotate] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [showDenah, setShowDenah] = useState(!editorMode);
    const [isTransitioning, setIsTransitioning] = useState(false);
    const [viewMode, setViewMode] = useState<'pano360' | 'full'>('pano360');
    const [copiedShare, setCopiedShare] = useState(false);
    const [imgDims, setImgDims] = useState<ImageDimensions | null>(null);
    const [stageSize, setStageSize] = useState({ width: 960, height: 520 });

    const handleCopyShareLink = async () => {
        if (!shareSlug || !activeRoom) return;
        const shareUrl = `${window.location.origin}/tour/${encodeURIComponent(shareSlug)}?room=${encodeURIComponent(activeRoom.id)}`;
        try {
            await navigator.clipboard.writeText(shareUrl);
            setCopiedShare(true);
            window.setTimeout(() => setCopiedShare(false), 2200);
        } catch {
            window.prompt('Salin tautan Virtual Tour 360°:', shareUrl);
        }
    };

    const toggleBrowserFullscreen = () => {
        if (immersiveMode) {
            if (!document.fullscreenElement) {
                void document.documentElement.requestFullscreen?.().catch(() => {});
                setIsFullscreen(true);
            } else {
                void document.exitFullscreen?.().catch(() => {});
                setIsFullscreen(false);
            }
            return;
        }
        setIsFullscreen((v) => !v);
    };

    const hasRooms = normalizedRooms.length > 0;

    useEffect(() => {
        if (!normalizedRooms.some((r) => r.id === activeRoomId)) {
            setInternalRoomId(normalizedRooms[0]?.id ?? '');
        }
    }, [normalizedRooms, activeRoomId]);

    // Reset internalRoomId saat unit berubah agar tidak tertahan di ID ruangan unit sebelumnya (mis. Tanaka <-> Rafandra)
    useEffect(() => {
        if (controlledRoomId === undefined) {
            setInternalRoomId(normalizedRooms[0]?.id ?? '');
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [unitLabel]);

    const activeRoom = useMemo(
        () => normalizedRooms.find((r) => r.id === activeRoomId) ?? normalizedRooms[0],
        [normalizedRooms, activeRoomId],
    );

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

    // Refs untuk 60fps WebGL loop tanpa re-render React
    const stageRef = useRef<HTMLDivElement | null>(null);
    const canvasHostRef = useRef<HTMLDivElement | null>(null);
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

    const threeRef = useRef<{
        renderer: THREE.WebGLRenderer;
        scene: THREE.Scene;
        camera: THREE.OrthographicCamera;
        material: THREE.ShaderMaterial;
        texture: THREE.Texture | null;
    } | null>(null);

    // State kamera 3D Pannini
    const camStateRef = useRef({
        lon: 0,
        targetLon: 0,
        latOffset: 0,
        targetLatOffset: 0,
        fov: PANNINI_DEFAULT_FOV,
        targetFov: PANNINI_DEFAULT_FOV,
        isDragging: false,
        startX: 0,
        startY: 0,
        startLon: 0,
        startLatOffset: 0,
        pinchDist: 0,
    });

    // ResizeObserver untuk panggung responsif & layar penuh
    useLayoutEffect(() => {
        const el = stageRef.current;
        if (!el) return;
        const update = () => {
            const w = el.clientWidth;
            const h = el.clientHeight;
            setStageSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
            if (threeRef.current && w > 0 && h > 0) {
                threeRef.current.renderer.setSize(w, h, false);
                threeRef.current.material.uniforms.uAspect.value = w / h;
            }
        };
        update();
        const obs = new ResizeObserver(update);
        obs.observe(el);
        return () => obs.disconnect();
    }, []);

    // Helper: muat tekstur tajam ke WebGL ShaderMaterial
    const applyPanniniTexture = (texUrl: string) => {
        const three = threeRef.current;
        if (!three) return;

        const loader = new THREE.TextureLoader();
        loader.setCrossOrigin('anonymous');
        loader.load(texUrl, (tex) => {
            const currentThree = threeRef.current;
            if (!currentThree) {
                tex.dispose();
                return;
            }
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.wrapS = THREE.RepeatWrapping;
            tex.wrapT = THREE.ClampToEdgeWrapping;
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.anisotropy = currentThree.renderer.capabilities.getMaxAnisotropy();
            tex.needsUpdate = true;

            const prevTex = currentThree.texture;
            currentThree.texture = tex;
            currentThree.material.uniforms.uTex.value = tex;
            currentThree.material.uniforms.uHasTex.value = 1.0;
            if (prevTex && prevTex !== tex) {
                prevTex.dispose();
            }
        });
    };

    // Inisialisasi WebGL Three.js Pannini Shader saat viewMode === 'pano360' dan ruangan tersedia
    useEffect(() => {
        if (viewMode !== 'pano360' || !hasRooms) return;
        const host = canvasHostRef.current;
        if (!host) return;

        const w = host.clientWidth || stageSize.width || 960;
        const h = host.clientHeight || stageSize.height || 520;

        const renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: false,
            powerPreference: 'high-performance',
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(w, h, false);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.NoToneMapping;
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
        renderer.domElement.style.display = 'block';

        host.innerHTML = '';
        host.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

        const material = new THREE.ShaderMaterial({
            vertexShader: PANNINI_VERT_SHADER,
            fragmentShader: PANNINI_FRAG_SHADER,
            uniforms: {
                uTex: { value: null },
                uLon: { value: 0 },
                uLatOffset: { value: 0 },
                uFovRad: { value: THREE.MathUtils.degToRad(PANNINI_DEFAULT_FOV) },
                uAspect: { value: w / h },
                uPannini: { value: PANNINI_D },
                uHalfH: { value: PANNINI_HALF_H },
                uHasTex: { value: 0.0 },
            },
            depthTest: false,
            depthWrite: false,
        });

        const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
        scene.add(quad);

        threeRef.current = {
            renderer,
            scene,
            camera,
            material,
            texture: null,
        };

        // Muat tekstur ruangan aktif segera
        if (resolvedUrl) {
            applyPanniniTexture(resolvedUrl);
            void createSeamFeatheredUrl(resolvedUrl).then((feathered) => {
                if (feathered && feathered !== resolvedUrl && threeRef.current?.renderer === renderer) {
                    applyPanniniTexture(feathered);
                }
            });
        }

        // 60fps WebGL render loop + proyeksi hotspot 3D Pannini eksak + kompas + radar
        let rafId = 0;
        const tick = () => {
            rafId = requestAnimationFrame(tick);
            const three = threeRef.current;
            if (!three) return;

            const st = camStateRef.current;
            if (autoRotateRef.current && !st.isDragging) {
                st.targetLon += 0.14;
            }

            st.targetFov = Math.max(PANNINI_MIN_FOV, Math.min(PANNINI_MAX_FOV, st.targetFov));
            st.fov += (st.targetFov - st.fov) * 0.14;

            const maxLatOff = computeMaxLatOffset(st.fov);
            st.targetLatOffset = Math.max(-maxLatOff, Math.min(maxLatOff, st.targetLatOffset));

            st.lon += (st.targetLon - st.lon) * 0.15;
            st.latOffset += (st.targetLatOffset - st.latOffset) * 0.15;

            const lonRad = THREE.MathUtils.degToRad(st.lon);
            const fovRad = THREE.MathUtils.degToRad(st.fov);
            const stageEl = stageRef.current;
            const sw = stageEl?.clientWidth || 960;
            const sh = stageEl?.clientHeight || 520;
            const aspect = sw / sh;

            const u = three.material.uniforms;
            u.uLon.value = lonRad;
            u.uLatOffset.value = st.latOffset;
            u.uFovRad.value = fovRad;
            u.uAspect.value = aspect;

            three.renderer.render(three.scene, three.camera);

            // Proyeksi aljabar 3D Pannini eksak untuk seluruh Street View Hotspots
            const room = activeRoomRef.current;
            if (room && room.hotspots.length > 0) {
                const tanHalfV = Math.tan(fovRad * 0.5);

                for (const hs of room.hotspots) {
                    const btn = hotspotElsRef.current[hs.id];
                    if (!btn) continue;

                    const { x: hxPct, y: hyPct } = resolveFlatHotspotPercent(hs);
                    const uHs = hxPct / 100;
                    const vHs = hyPct / 100;

                    const hsTheta = (uHs - 0.5) * 2 * Math.PI;
                    const deltaTheta = wrapPi(hsTheta - lonRad);

                    // Sembunyikan jika berada di belakang bidang pandang kamera
                    if (Math.abs(deltaTheta) > Math.PI * 0.48) {
                        btn.style.opacity = '0';
                        btn.style.pointerEvents = 'none';
                        continue;
                    }

                    const cx = Math.sin(deltaTheta);
                    const cz = -Math.cos(deltaTheta);
                    const cy = (0.5 - vHs) * 2 * PANNINI_HALF_H - st.latOffset;

                    const dz = PANNINI_D - cz; // selalu > 0 di depan kamera
                    const xProj = cx / dz;
                    const yProj = cy / dz;

                    const ndcX = xProj / (aspect * tanHalfV);
                    const ndcY = yProj / tanHalfV;

                    const px = (ndcX * 0.5 + 0.5) * sw;
                    const py = (-ndcY * 0.5 + 0.5) * sh;
                    const visible = px >= -30 && px <= sw + 30 && py >= 24 && py <= sh - 24;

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

            // Update Kompas HUD
            const normLon = modPositive(st.lon, 360);
            if (compassElRef.current) {
                const deg = Math.round(normLon) % 360;
                const dir = COMPASS_DIRS[Math.round(deg / 45) % 8];
                compassElRef.current.textContent = `${deg}° ${dir}`;
            }

            // Update Radar Kerucut Mini-Denah
            if (radarConeRef.current && room) {
                const rad = ((normLon - 90) * Math.PI) / 180;
                const halfSpread = (Math.max(18, st.fov * 0.72) * Math.PI) / 180;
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
        };

        rafId = requestAnimationFrame(tick);

        return () => {
            cancelAnimationFrame(rafId);
            if (threeRef.current) {
                threeRef.current.texture?.dispose();
                threeRef.current.material.dispose();
                quad.geometry.dispose();
                threeRef.current.renderer.dispose();
                threeRef.current = null;
            }
            host.innerHTML = '';
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [viewMode, hasRooms]);

    // Muat dimensi & tekstur seam-feathered setiap kali ruangan / URL berubah
    useEffect(() => {
        if (!resolvedUrl) return;
        let cancelled = false;

        const run = async () => {
            const dims = getCachedImageDimensions(resolvedUrl) ?? (await probeImageDimensions(resolvedUrl));
            if (cancelled) return;
            if (dims) setImgDims(dims);

            if (viewModeRef.current === 'pano360') {
                applyPanniniTexture(resolvedUrl);
            }

            const feathered = await createSeamFeatheredUrl(resolvedUrl);
            if (!cancelled && feathered && feathered !== resolvedUrl && viewModeRef.current === 'pano360') {
                applyPanniniTexture(feathered);
            }

            // Preload ruangan tetangga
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
        };

        void run();
        return () => {
            cancelled = true;
        };
    }, [resolvedUrl, activeRoom, normalizedRooms]);

    // Sinkronkan arah pandang awal & mode tampilan (hormati room.view_mode === 'flat') saat ruangan berubah
    useEffect(() => {
        if (!activeRoom) return;
        const st = camStateRef.current;
        st.lon = activeRoom.initial_yaw;
        st.targetLon = activeRoom.initial_yaw;
        st.latOffset = 0;
        st.targetLatOffset = 0;
        st.targetFov = PANNINI_DEFAULT_FOV;
        setViewMode(activeRoom.view_mode === 'flat' ? 'full' : 'pano360');
    }, [activeRoom?.id, activeRoom?.initial_yaw, activeRoom?.view_mode]);

    // Escape keluar layar penuh
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && isFullscreen) setIsFullscreen(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [isFullscreen]);

    // Wheel zoom non-pasif (hanya di mode Panorama 360° 3D)
    useEffect(() => {
        const el = stageRef.current;
        if (!el) return;
        const onWheel = (e: WheelEvent) => {
            if (viewModeRef.current !== 'pano360') return;
            e.preventDefault();
            const st = camStateRef.current;
            st.targetFov = Math.max(PANNINI_MIN_FOV, Math.min(PANNINI_MAX_FOV, st.targetFov + e.deltaY * 0.03));
        };
        el.addEventListener('wheel', onWheel, { passive: false });
        return () => el.removeEventListener('wheel', onWheel);
    }, []);

    // Navigasi antar ruangan dengan animasi 3D dolly-zoom singkat
    const navigateToRoom = async (targetRoomId: string) => {
        const nextRoom = normalizedRooms.find((r) => r.id === targetRoomId);
        if (!nextRoom || nextRoom.id === activeRoom?.id) return;

        const seq = ++navSeqRef.current;
        const nextRawUrl = resolveAssetUrl(nextRoom.panorama_image, '/assets/panoramas/real/pano-real-tamu.jpg');

        setIsTransitioning(true);
        const st = camStateRef.current;
        st.targetFov = Math.max(PANNINI_MIN_FOV, st.fov - 7);

        const [nextDims] = await Promise.all([
            probeImageDimensions(nextRawUrl),
            createSeamFeatheredUrl(nextRawUrl),
        ]);
        if (navSeqRef.current !== seq) return;

        if (nextDims) setImgDims(nextDims);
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
        const st = camStateRef.current;
        st.isDragging = true;
        st.startX = clientX;
        st.startY = clientY;
        st.startLon = st.targetLon;
        st.startLatOffset = st.targetLatOffset;
    };

    const handlePointerMove = (clientX: number, clientY: number) => {
        if (viewMode !== 'pano360') return;
        const st = camStateRef.current;
        if (!st.isDragging) return;
        const dx = clientX - st.startX;
        const dy = clientY - st.startY;
        const sensitivity = (st.fov / PANNINI_DEFAULT_FOV) * 0.16;
        st.targetLon = st.startLon - dx * sensitivity;
        const maxLatOff = computeMaxLatOffset(st.fov);
        st.targetLatOffset = Math.max(-maxLatOff, Math.min(maxLatOff, st.startLatOffset + dy * 0.0022));
    };

    const handlePointerUp = () => {
        camStateRef.current.isDragging = false;
        camStateRef.current.pinchDist = 0;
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

        let xPct: number;
        let yPct: number;

        if (viewMode === 'pano360') {
            // Invers eksak proyeksi 3D Pannini untuk menentukan titik klik (u, v)
            const st = camStateRef.current;
            const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
            const ndcY = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
            const aspect = rect.width / rect.height;
            const tanHalfV = Math.tan(THREE.MathUtils.degToRad(st.fov * 0.5));
            const x = ndcX * aspect * tanHalfV;
            const y = ndcY * tanHalfV;

            const d = PANNINI_D;
            const a = 1 + x * x;
            const disc = Math.max(0, d * d + a * (1 - d * d));
            const t = (d + Math.sqrt(disc)) / a;

            const cx = t * x;
            const cz = d - t;
            const cy = t * y;

            const lonRad = THREE.MathUtils.degToRad(st.lon);
            const deltaTheta = Math.atan2(cx, -cz);
            const uClick = modPositive(0.5 + (lonRad + deltaTheta) / (2 * Math.PI), 1);
            const vClick = Math.max(
                0.05,
                Math.min(0.95, 0.5 - (cy + st.latOffset) / (2 * PANNINI_HALF_H)),
            );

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
        const st = camStateRef.current;
        st.targetFov = Math.max(PANNINI_MIN_FOV, st.targetFov - 6);
    };

    const zoomOut = () => {
        const st = camStateRef.current;
        st.targetFov = Math.min(PANNINI_MAX_FOV, st.targetFov + 6);
    };

    const resetView = () => {
        const st = camStateRef.current;
        st.targetLon = activeRoom?.initial_yaw ?? 0;
        st.targetLatOffset = 0;
        st.targetFov = PANNINI_DEFAULT_FOV;
    };

    const fullFrame = useMemo(
        () => computeContainedFrame(stageSize.width, stageSize.height, imgDims?.width ?? 1920, imgDims?.height ?? 1080),
        [stageSize.width, stageSize.height, imgDims?.width, imgDims?.height],
    );

    if (!activeRoom) {
        return null;
    }

    return (
        <div className={immersiveMode ? 'h-full w-full' : 'space-y-3'}>
            <div
                className={
                    immersiveMode
                        ? 'relative flex h-full w-full flex-col bg-[#141311] text-[#FAF8F4]'
                        : isFullscreen
                          ? 'fixed inset-0 z-50 flex flex-col bg-[#1C1B18] text-[#FAF8F4]'
                          : 'relative overflow-hidden rounded-2xl border border-[#E3DDD3] bg-[#1C1B18] text-[#FAF8F4] shadow-[0_8px_30px_rgb(0,0,0,0.06)]'
                }
            >
                {/* Top Bar (disembunyikan pada immersiveMode karena DedicatedTourPage memakai floating HUD) */}
                {!immersiveMode && (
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
                                    ? 'Geser untuk putar ruang 3D 360° · scroll untuk zoom · klik panah lantai untuk berpindah ruang'
                                    : 'Tampilan keseluruhan foto panorama secara utuh · klik Panorama 360° untuk memutar 3D'}
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 max-w-full">
                        {editorMode ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                                {onSetInitialYaw && viewMode === 'pano360' && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const rawYaw = ((camStateRef.current.lon % 360) + 540) % 360 - 180;
                                            onSetInitialYaw(Math.round(rawYaw));
                                        }}
                                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#FAF8F4] hover:bg-white/20 transition cursor-pointer"
                                    >
                                        <Compass className="h-3.5 w-3.5 text-[#E8C9A4]" />
                                        Jadikan Arah Awal
                                    </button>
                                )}
                                {onTogglePlacingMarker && (
                                    <button
                                        type="button"
                                        onClick={() => onTogglePlacingMarker(!placingMarker)}
                                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                                            placingMarker
                                                ? 'bg-emerald-600 text-white shadow-md ring-2 ring-emerald-300/60'
                                                : 'bg-[#9A6B3F] text-[#FAF8F4] hover:bg-[#7D5530]'
                                        }`}
                                    >
                                        {placingMarker ? (
                                            <>
                                                <Crosshair className="h-3.5 w-3.5 animate-pulse" />
                                                Klik Titik Lantai / Pintu... (Batal)
                                            </>
                                        ) : (
                                            <>
                                                <MapPin className="h-3.5 w-3.5" />+ Taruh Panah Tujuan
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

                        {shareSlug && !editorMode && (
                            <div className="inline-flex items-center gap-1.5">
                                <a
                                    href={`/tour/${encodeURIComponent(shareSlug)}?room=${encodeURIComponent(activeRoom.id)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8C9A4]/35 bg-[#9A6B3F]/25 px-2.5 py-1.5 text-[11px] font-semibold text-[#FAF8F4] hover:bg-[#9A6B3F] transition"
                                >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                    <span className="hidden sm:inline">Buka VR Penuh</span>
                                </a>
                                <button
                                    type="button"
                                    onClick={() => void handleCopyShareLink()}
                                    aria-label="Salin link share 360°"
                                    title="Salin link share 360° untuk WhatsApp"
                                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#FAF8F4] hover:bg-white/20 transition cursor-pointer"
                                >
                                    {copiedShare ? (
                                        <>
                                            <Check className="h-3.5 w-3.5 text-emerald-300" />
                                            <span className="hidden sm:inline text-emerald-300">Tersalin</span>
                                        </>
                                    ) : (
                                        <>
                                            <Share2 className="h-3.5 w-3.5" />
                                            <span className="hidden sm:inline">Bagikan</span>
                                        </>
                                    )}
                                </button>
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
                            onClick={toggleBrowserFullscreen}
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
                )}

                {/* Main 3D Pannini Architectural 360° Stage */}
                <div
                    ref={stageRef}
                    className={`relative w-full select-none overflow-hidden bg-[#141311] ${
                        editorMode && placingMarker
                            ? 'cursor-crosshair'
                            : viewMode === 'pano360'
                              ? 'cursor-grab active:cursor-grabbing'
                              : 'cursor-default'
                    } ${immersiveMode || isFullscreen ? 'flex-1 h-full' : editorMode ? 'h-[430px] sm:h-[480px]' : 'h-[460px] sm:h-[550px]'}`}
                    onMouseDown={(e) => handlePointerDown(e.clientX, e.clientY)}
                    onMouseMove={(e) => handlePointerMove(e.clientX, e.clientY)}
                    onMouseUp={handleStageMouseUp}
                    onMouseLeave={handlePointerUp}
                    onTouchStart={(e) => {
                        if (viewMode !== 'pano360') return;
                        if (e.touches.length === 2) {
                            const dx = e.touches[0].clientX - e.touches[1].clientX;
                            const dy = e.touches[0].clientY - e.touches[1].clientY;
                            camStateRef.current.pinchDist = Math.hypot(dx, dy);
                            camStateRef.current.isDragging = false;
                        } else if (e.touches[0]) {
                            handlePointerDown(e.touches[0].clientX, e.touches[0].clientY);
                        }
                    }}
                    onTouchMove={(e) => {
                        if (viewMode !== 'pano360') return;
                        if (e.touches.length === 2 && camStateRef.current.pinchDist > 0) {
                            const dx = e.touches[0].clientX - e.touches[1].clientX;
                            const dy = e.touches[0].clientY - e.touches[1].clientY;
                            const dist = Math.hypot(dx, dy);
                            const delta = dist - camStateRef.current.pinchDist;
                            camStateRef.current.targetFov = Math.max(
                                PANNINI_MIN_FOV,
                                Math.min(PANNINI_MAX_FOV, camStateRef.current.targetFov - delta * 0.08),
                            );
                            camStateRef.current.pinchDist = dist;
                        } else if (e.touches[0]) {
                            handlePointerMove(e.touches[0].clientX, e.touches[0].clientY);
                        }
                    }}
                    onTouchEnd={handlePointerUp}
                >
                    {/* True 3D WebGL Pannini Architectural Canvas vs Full Contained Photo */}
                    {viewMode === 'pano360' ? (
                        <div key="pano360-view" ref={canvasHostRef} className="h-full w-full" />
                    ) : (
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
                            Klik langsung titik lantai / pintu pada ruang 3D untuk menaruh panah tujuan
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
                        <div
                            className={`pointer-events-none absolute left-4 z-20 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#1C1B18]/75 px-3 py-1 text-[11px] font-mono-tech text-[#FAF8F4] backdrop-blur-md ${
                                immersiveMode ? 'top-20' : 'top-4'
                            }`}
                        >
                            <Compass className="h-3.5 w-3.5 text-[#E8C9A4]" />
                            <span ref={compassElRef}>0° U</span>
                        </div>
                    )}

                    {/* Street View 3D Projected Hotspots */}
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
                            className={`absolute right-4 z-20 hidden w-60 rounded-xl border border-[#E3DDD3] bg-[#FAF8F4]/95 p-3 text-[#1C1B18] shadow-xl backdrop-blur-sm sm:block ${
                                immersiveMode ? 'top-20' : 'top-4'
                            }`}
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
                                        points={`${activeRoom.floorplan_x},${activeRoom.floorplan_y} ${activeRoom.floorplan_x - 10},${activeRoom.floorplan_y - 16} ${activeRoom.floorplan_x + 10},${activeRoom.floorplan_y - 16}`}
                                        fill="#9A6B3F"
                                        fillOpacity="0.32"
                                    />
                                </svg>
                                {activeFloorRooms.map((r) => {
                                    const active = r.id === activeRoom.id;
                                    return (
                                        <button
                                            key={r.id}
                                            type="button"
                                            title={`${r.code}. ${r.name}`}
                                            onClick={() => void navigateToRoom(r.id)}
                                            style={{ left: `${r.floorplan_x}%`, top: `${r.floorplan_y}%` }}
                                            className={`absolute -translate-x-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full font-mono-tech text-[9px] font-bold transition cursor-pointer ${
                                                active
                                                    ? 'z-10 scale-110 bg-[#9A6B3F] text-[#FAF8F4] ring-4 ring-[#9A6B3F]/35'
                                                    : 'bg-[#1C1B18] text-[#FAF8F4] hover:bg-[#9A6B3F]'
                                            }`}
                                        >
                                            {r.code}
                                        </button>
                                    );
                                })}
                            </div>
                            <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#524E46]">
                                <span className="truncate">
                                    Aktif: <strong className="text-[#1C1B18]">{activeRoom.name}</strong>
                                </span>
                            </div>
                        </div>
                    )}

                    {/* Room description chip */}
                    {activeRoom.description && !editorMode && !immersiveMode && (
                        <div className="pointer-events-none absolute bottom-4 left-4 z-10 max-w-md rounded-xl border border-white/10 bg-[#1C1B18]/75 px-3.5 py-2 text-[12px] text-[#E6E0D6] backdrop-blur-sm">
                            {activeRoom.description}
                        </div>
                    )}

                    {/* Floating Minimal Controls Pill (khusus immersiveMode ala Koma Visualization) */}
                    {immersiveMode && (
                        <div
                            className="absolute left-4 bottom-20 sm:bottom-5 z-20 flex flex-wrap items-center gap-1 rounded-2xl border border-white/15 bg-[#1C1B18]/75 p-1.5 text-[#FAF8F4] shadow-2xl backdrop-blur-md"
                            onMouseDown={(e) => e.stopPropagation()}
                        >
                            {viewMode === 'pano360' && (
                                <>
                                    <button
                                        type="button"
                                        onClick={() => setAutoRotate((v) => !v)}
                                        title={autoRotate ? 'Jeda putar otomatis' : 'Putar otomatis 360°'}
                                        className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                                            autoRotate ? 'bg-[#9A6B3F] text-white' : 'hover:bg-white/15'
                                        }`}
                                    >
                                        {autoRotate ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                                        <span className="hidden sm:inline">{autoRotate ? 'Jeda' : 'Putar'}</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={zoomIn}
                                        aria-label="Perbesar pandangan"
                                        title="Perbesar (+)"
                                        className="rounded-xl p-1.5 hover:bg-white/15 transition cursor-pointer"
                                    >
                                        <ZoomIn className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={zoomOut}
                                        aria-label="Perkecil pandangan"
                                        title="Perkecil (-)"
                                        className="rounded-xl p-1.5 hover:bg-white/15 transition cursor-pointer"
                                    >
                                        <ZoomOut className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={resetView}
                                        aria-label="Atur ulang sudut pandang"
                                        title="Reset arah pandang"
                                        className="rounded-xl p-1.5 hover:bg-white/15 transition cursor-pointer"
                                    >
                                        <RotateCcw className="h-3.5 w-3.5" />
                                    </button>
                                    <div className="mx-0.5 h-4 w-px bg-white/15" />
                                </>
                            )}
                            <button
                                type="button"
                                onClick={() => setViewMode((m) => (m === 'pano360' ? 'full' : 'pano360'))}
                                title={viewMode === 'pano360' ? 'Lihat Foto Utuh' : 'Kembali ke Panorama 360°'}
                                className="rounded-xl px-2.5 py-1.5 text-[11px] font-semibold hover:bg-white/15 transition cursor-pointer"
                            >
                                {viewMode === 'pano360' ? 'Foto Utuh' : '360°'}
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowDenah((v) => !v)}
                                aria-label="Tampilkan atau sembunyikan denah"
                                title={showDenah ? 'Sembunyikan Denah' : 'Tampilkan Denah'}
                                className={`hidden sm:inline-flex rounded-xl p-1.5 transition cursor-pointer ${
                                    showDenah ? 'bg-[#9A6B3F]/80 text-white' : 'hover:bg-white/15'
                                }`}
                            >
                                {showDenah ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                            </button>
                            <button
                                type="button"
                                onClick={toggleBrowserFullscreen}
                                aria-label="Layar Penuh"
                                title="Layar Penuh"
                                className="rounded-xl p-1.5 hover:bg-white/15 transition cursor-pointer"
                            >
                                {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                            </button>
                        </div>
                    )}
                </div>

                {/* Bottom Controls & Room Switcher (hanya di mode card standar) */}
                {!immersiveMode && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#1C1B18] px-4 py-2.5">
                    <div className="flex items-center gap-1.5">
                        {viewMode === 'pano360' && (
                            <>
                                <button
                                    type="button"
                                    onClick={() => setAutoRotate((v) => !v)}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-[11px] font-medium text-[#FAF8F4] hover:bg-white/20 cursor-pointer"
                                >
                                    {autoRotate ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                                    {autoRotate ? 'Jeda' : 'Putar'}
                                </button>
                                <button
                                    type="button"
                                    onClick={zoomIn}
                                    aria-label="Perbesar pandangan"
                                    className="rounded-lg border border-white/15 bg-white/10 p-1.5 text-[#FAF8F4] hover:bg-white/20 cursor-pointer"
                                >
                                    <ZoomIn className="h-3.5 w-3.5" />
                                </button>
                                <button
                                    type="button"
                                    onClick={zoomOut}
                                    aria-label="Perkecil pandangan"
                                    className="rounded-lg border border-white/15 bg-white/10 p-1.5 text-[#FAF8F4] hover:bg-white/20 cursor-pointer"
                                >
                                    <ZoomOut className="h-3.5 w-3.5" />
                                </button>
                                <button
                                    type="button"
                                    onClick={resetView}
                                    aria-label="Atur ulang sudut pandang"
                                    className="rounded-lg border border-white/15 bg-white/10 p-1.5 text-[#FAF8F4] hover:bg-white/20 cursor-pointer"
                                >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                </button>
                            </>
                        )}
                        {!editorMode && (
                            <button
                                type="button"
                                onClick={() => setShowDenah((v) => !v)}
                                aria-label="Tampilkan atau sembunyikan denah"
                                className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2 py-1.5 text-[11px] font-medium text-[#FAF8F4] hover:bg-white/20 cursor-pointer"
                            >
                                {showDenah ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                            </button>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                        {activeFloorRooms.map((r) => (
                            <button
                                key={r.id}
                                type="button"
                                onClick={() => void navigateToRoom(r.id)}
                                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                                    r.id === activeRoom.id
                                        ? 'bg-[#9A6B3F] text-[#FAF8F4]'
                                        : 'bg-white/10 text-[#C7BCAA] hover:bg-white/20 hover:text-white'
                                }`}
                            >
                                <span className="font-mono-tech mr-1 opacity-75">{r.code}.</span>
                                {r.name}
                            </button>
                        ))}
                    </div>
                </div>
                )}
            </div>
        </div>
    );
}
