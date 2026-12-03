import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
    ArrowDownRight,
    ArrowUpRight,
    Compass,
    DoorOpen,
    Eye,
    EyeOff,
    Info,
    Layers,
    Map as MapIcon,
    Maximize2,
    Minimize2,
    Pause,
    Play,
    RotateCcw,
    ZoomIn,
    ZoomOut,
} from 'lucide-react';
import { resolveAssetUrl } from '../../lib/api';
import type { TourHotspotKind, UnitTourHotspot, UnitTourRoom, VirtualTourScene } from '../../types/domain';

interface VirtualTour360Props {
    rooms?: UnitTourRoom[] | null;
    scenes?: VirtualTourScene[];
    unitLabel?: string;
    floorplanImage?: string | null;
    onScheduleClick?: () => void;
}

interface NormalizedHotspot {
    id: string;
    label: string;
    target_room_id: string;
    yaw: number;
    pitch: number;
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

export function VirtualTour360({
    rooms,
    scenes = [],
    unitLabel = 'Kemala Nawasena Residence',
    floorplanImage = null,
    onScheduleClick,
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
                                  kind: 'walk',
                                  target_yaw: null,
                              },
                          ]
                        : [],
            };
        });
    }, [rooms, scenes, floorplanImage]);

    const [activeRoomId, setActiveRoomId] = useState<string>(() => normalizedRooms[0]?.id ?? '');
    const [autoRotate, setAutoRotate] = useState(false);
    const [showControls, setShowControls] = useState(true);
    const [showDenah, setShowDenah] = useState(true);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isGliding, setIsGliding] = useState(false);
    const [isTextureLoading, setIsTextureLoading] = useState(false);

    // Sync activeRoomId when unit changes
    useEffect(() => {
        if (normalizedRooms.length > 0 && !normalizedRooms.some((r) => r.id === activeRoomId)) {
            setActiveRoomId(normalizedRooms[0].id);
        }
    }, [normalizedRooms, activeRoomId]);

    const activeRoom = useMemo(
        () => normalizedRooms.find((r) => r.id === activeRoomId) ?? normalizedRooms[0],
        [normalizedRooms, activeRoomId]
    );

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

    useEffect(() => {
        activeRoomRef.current = activeRoom;
    }, [activeRoom]);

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
                    tex.minFilter = THREE.LinearFilter;
                    tex.magFilter = THREE.LinearFilter;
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
        const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(width, height);
        renderer.outputColorSpace = THREE.SRGBColorSpace;

        container.innerHTML = '';
        container.appendChild(renderer.domElement);

        const geometry = new THREE.SphereGeometry(500, 64, 48);
        geometry.scale(-1, 1, 1);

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
                    setActiveRoomId(tr.nextRoomId);
                    setIsGliding(false);
                }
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

                    // Place walk chevrons slightly lower on the floor plane for Street View perspective
                    const effectivePitch = hs.kind === 'walk' ? Math.min(hs.pitch, -12) : hs.pitch;
                    const yawRad = THREE.MathUtils.degToRad(hs.yaw);
                    const pitchRad = THREE.MathUtils.degToRad(effectivePitch);
                    hsPosVec.set(
                        420 * Math.cos(pitchRad) * Math.cos(yawRad),
                        420 * Math.sin(pitchRad),
                        420 * Math.cos(pitchRad) * Math.sin(yawRad)
                    );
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
                const normDeg = ((Math.round(st.lon) % 360) + 360) % 360;
                const dir = dirs[Math.round(normDeg / 45) % 8];
                compassElRef.current.textContent = `${normDeg}° ${dir}`;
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
        if (!activeRoom || !spheresRef.current) return;

        // If a glide transition just completed for this room, its texture is already applied!
        const sp = spheresRef.current;
        const currentSlot = sp.activeSlot === 'a' ? sp.a : sp.b;
        const resolvedUrl = resolveAssetUrl(activeRoom.panorama_image, '/assets/panoramas/real/pano-real-tamu.jpg');
        const cached = textureCacheRef.current.get(resolvedUrl);

        if (!initialTextureLoadedRef.current || currentSlot.mat.map !== cached) {
            setIsTextureLoading(!cached);
            void loadTextureAsync(activeRoom.panorama_image).then((tex) => {
                if (!tex || !spheresRef.current || activeRoomRef.current?.id !== activeRoom.id) {
                    setIsTextureLoading(false);
                    return;
                }
                const slot = spheresRef.current.activeSlot === 'a' ? spheresRef.current.a : spheresRef.current.b;
                slot.mat.map = tex;
                slot.mat.opacity = 1;
                slot.mat.needsUpdate = true;
                if (!initialTextureLoadedRef.current) {
                    camStateRef.current.lon = activeRoom.initial_yaw;
                    camStateRef.current.targetLon = activeRoom.initial_yaw;
                    initialTextureLoadedRef.current = true;
                }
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
    }, [activeRoom, normalizedRooms]);

    // True Google Street View 650ms Dual-Sphere Forward Glide
    const navigateToRoom = async (
        targetRoomId: string,
        opts?: { fromYaw?: number; arrivalYaw?: number | null }
    ) => {
        const nextRoom = normalizedRooms.find((r) => r.id === targetRoomId);
        if (!nextRoom || nextRoom.id === activeRoom?.id || transitionRef.current.active || !spheresRef.current) {
            return;
        }

        const resolvedNext = resolveAssetUrl(nextRoom.panorama_image, '/assets/panoramas/real/pano-real-tamu.jpg');
        if (!textureCacheRef.current.has(resolvedNext)) {
            setIsTextureLoading(true);
        }

        const nextTex = await loadTextureAsync(nextRoom.panorama_image);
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

        if (camStateRef.current.isPointerDown || hoveringHotspotRef.current || transitionRef.current.active) {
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

    const handlePointerDown = (clientX: number, clientY: number) => {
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
        updateFloorPuck(clientX, clientY);
        const st = camStateRef.current;
        if (!st.isPointerDown) return;
        st.targetLon = (st.startX - clientX) * 0.18 + st.startLon;
        st.targetLat = (clientY - st.startY) * 0.16 + st.startLat;
    };

    const handlePointerUp = () => {
        camStateRef.current.isPointerDown = false;
        camStateRef.current.pinchDist = 0;
    };

    const handleWheel = (e: React.WheelEvent) => {
        e.preventDefault();
        if (transitionRef.current.active) return;
        const st = camStateRef.current;
        st.targetFov = Math.max(40, Math.min(95, st.targetFov + e.deltaY * 0.04));
    };

    const zoomIn = () => {
        camStateRef.current.targetFov = Math.max(40, camStateRef.current.targetFov - 10);
    };

    const zoomOut = () => {
        camStateRef.current.targetFov = Math.min(95, camStateRef.current.targetFov + 10);
    };

    const resetView = () => {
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
                                activeRoom.zone === 'outdoor'
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : 'bg-white/10 text-[#E3DDD3]'
                            }`}
                        >
                            {activeRoom.zone === 'outdoor' ? 'Outdoor' : 'Interior'}
                        </span>
                        <div className="min-w-0">
                            <div className="font-display text-lg font-semibold leading-tight truncate">
                                {unitLabel} — {activeRoom.name}
                            </div>
                            <div className="hidden md:block text-[11px] text-[#C7BCAA]">
                                Geser untuk melihat 360° · arahkan ke panah lantai untuk melangkah ala Google Street View
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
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
                    className={`relative w-full select-none cursor-grab active:cursor-grabbing overflow-hidden ${
                        isFullscreen ? 'flex-1' : 'h-[460px] sm:h-[550px]'
                    }`}
                    onMouseDown={(e) => handlePointerDown(e.clientX, e.clientY)}
                    onMouseMove={(e) => handlePointerMove(e.clientX, e.clientY)}
                    onMouseUp={handlePointerUp}
                    onMouseLeave={() => {
                        handlePointerUp();
                        hideFloorPuck();
                    }}
                    onWheel={handleWheel}
                    onTouchStart={(e) => {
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
                        if (e.touches.length === 2 && camStateRef.current.pinchDist > 0) {
                            const dx = e.touches[0].clientX - e.touches[1].clientX;
                            const dy = e.touches[0].clientY - e.touches[1].clientY;
                            const dist = Math.hypot(dx, dy);
                            const delta = camStateRef.current.pinchDist - dist;
                            camStateRef.current.targetFov = Math.max(
                                40,
                                Math.min(95, camStateRef.current.targetFov + delta * 0.12)
                            );
                            camStateRef.current.pinchDist = dist;
                        } else if (e.touches[0]) {
                            handlePointerMove(e.touches[0].clientX, e.touches[0].clientY);
                        }
                    }}
                    onTouchEnd={handlePointerUp}
                >
                    <div ref={mountRef} className="h-full w-full" />

                    {/* Street View Perspective Floor Cursor Puck */}
                    <div
                        ref={puckElRef}
                        style={{ left: 0, top: 0, opacity: 0 }}
                        className="pointer-events-none absolute z-10 transition-opacity duration-150 hidden sm:block"
                    >
                        <div className="h-6 w-14 rounded-full border-2 border-white/85 bg-white/15 shadow-[0_0_20px_rgba(255,255,255,0.45)] backdrop-blur-[1px]" />
                    </div>

                    {/* Loading indicator (only if texture not yet cached) */}
                    {isTextureLoading && (
                        <div className="pointer-events-none absolute left-1/2 top-4 z-20 -translate-x-1/2 rounded-full bg-[#1C1B18]/80 px-3.5 py-1 text-[11px] font-medium text-[#E8C9A4] backdrop-blur-sm">
                            Menyiapkan panorama 4K...
                        </div>
                    )}

                    {/* Compass HUD (Top Left) */}
                    <div className="pointer-events-none absolute left-4 top-4 z-20 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#1C1B18]/70 px-3 py-1 text-[11px] font-mono-tech text-[#FAF8F4] backdrop-blur-sm">
                        <Compass className="h-3.5 w-3.5 text-[#E8C9A4]" />
                        <span ref={compassElRef}>0° U</span>
                        {isGliding && <span className="ml-1 text-[10px] text-[#E8C9A4]">· Melangkah</span>}
                    </div>

                    {/* Google Street View 3D Perspective Floor Chevrons & Stair/Door Markers */}
                    {activeRoom.hotspots.map((hs) => {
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
                        Street View 360° Walkthrough Multi-Lantai — arahkan ke panah lantai untuk melangkah mulus antar ruangan &amp; lantai.
                    </span>
                    <span className="font-mono-tech">
                        {normalizedRooms.length} Titik · {floorLevels.length} Lantai
                    </span>
                </div>
            )}
        </div>
    );
}
