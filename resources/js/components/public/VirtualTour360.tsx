import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
    Compass,
    Eye,
    EyeOff,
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
import type { VirtualTourScene } from '../../types/domain';

interface VirtualTour360Props {
    scenes: VirtualTourScene[];
    unitLabel?: string;
    onScheduleClick?: () => void;
}

export function VirtualTour360({ scenes, unitLabel = 'Kemala Nawasena Residence', onScheduleClick }: VirtualTour360Props) {
    const [activeIdx, setActiveIdx] = useState(0);
    const [autoRotate, setAutoRotate] = useState(true);
    const [showControls, setShowControls] = useState(true);
    const [showDenah, setShowDenah] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [hotspotScreen, setHotspotScreen] = useState<{ x: number; y: number; visible: boolean }>({
        x: 50,
        y: 50,
        visible: false,
    });

    const mountRef = useRef<HTMLDivElement | null>(null);
    const stateRef = useRef({
        lon: 0,
        lat: 0,
        fov: 75,
        isPointerDown: false,
        startX: 0,
        startY: 0,
        startLon: 0,
        startLat: 0,
        autoRotate: true,
    });

    const activeScene = scenes[activeIdx] ?? scenes[0];

    useEffect(() => {
        stateRef.current.autoRotate = autoRotate;
    }, [autoRotate]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && isFullscreen) {
                setIsFullscreen(false);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [isFullscreen]);

    useEffect(() => {
        const container = mountRef.current;
        if (!container || !activeScene) return;

        const width = container.clientWidth || 800;
        const height = container.clientHeight || 520;

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(stateRef.current.fov, width / height, 1, 1100);
        const renderer = new THREE.WebGLRenderer({ antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(width, height);
        container.innerHTML = '';
        container.appendChild(renderer.domElement);

        const geometry = new THREE.SphereGeometry(500, 60, 40);
        geometry.scale(-1, 1, 1);

        const loader = new THREE.TextureLoader();
        const texture = loader.load(resolveAssetUrl(activeScene.panorama_image, '/assets/panoramas/pano-living.svg'));
        texture.colorSpace = THREE.SRGBColorSpace;

        const material = new THREE.MeshBasicMaterial({ map: texture });
        const mesh = new THREE.Mesh(geometry, material);
        scene.add(mesh);

        // Compute hotspot 3D world position on the sphere
        const yawRad = THREE.MathUtils.degToRad(activeScene.hotspot_yaw ?? 35);
        const pitchRad = THREE.MathUtils.degToRad(activeScene.hotspot_pitch ?? -5);
        const hotspotPos = new THREE.Vector3(
            420 * Math.cos(pitchRad) * Math.cos(yawRad),
            420 * Math.sin(pitchRad),
            420 * Math.cos(pitchRad) * Math.sin(yawRad),
        );

        let rafId = 0;
        const target = new THREE.Vector3();
        const proj = new THREE.Vector3();

        const animate = () => {
            rafId = requestAnimationFrame(animate);
            const st = stateRef.current;
            if (st.autoRotate && !st.isPointerDown) {
                st.lon += 0.08;
            }
            st.lat = Math.max(-65, Math.min(65, st.lat));

            const phi = THREE.MathUtils.degToRad(90 - st.lat);
            const theta = THREE.MathUtils.degToRad(st.lon);

            target.set(
                500 * Math.sin(phi) * Math.cos(theta),
                500 * Math.cos(phi),
                500 * Math.sin(phi) * Math.sin(theta),
            );
            camera.fov = st.fov;
            camera.updateProjectionMatrix();
            camera.lookAt(target);
            renderer.render(scene, camera);

            if (activeScene.hotspot_label && activeScene.hotspot_target_code) {
                proj.copy(hotspotPos).project(camera);
                const inFront = proj.z < 1 && proj.x >= -0.92 && proj.x <= 0.92 && proj.y >= -0.82 && proj.y <= 0.82;
                setHotspotScreen({
                    x: ((proj.x + 1) / 2) * 100,
                    y: ((-proj.y + 1) / 2) * 100,
                    visible: inFront,
                });
            } else {
                setHotspotScreen((p) => (p.visible ? { ...p, visible: false } : p));
            }
        };
        animate();

        const onResize = () => {
            if (!container) return;
            const w = container.clientWidth || 800;
            const h = container.clientHeight || 520;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
        };
        window.addEventListener('resize', onResize);

        return () => {
            cancelAnimationFrame(rafId);
            window.removeEventListener('resize', onResize);
            geometry.dispose();
            material.dispose();
            texture.dispose();
            renderer.dispose();
        };
    }, [activeScene, isFullscreen]);

    const handlePointerDown = (clientX: number, clientY: number) => {
        const st = stateRef.current;
        st.isPointerDown = true;
        st.startX = clientX;
        st.startY = clientY;
        st.startLon = st.lon;
        st.startLat = st.lat;
    };

    const handlePointerMove = (clientX: number, clientY: number) => {
        const st = stateRef.current;
        if (!st.isPointerDown) return;
        st.lon = (st.startX - clientX) * 0.16 + st.startLon;
        st.lat = (clientY - st.startY) * 0.16 + st.startLat;
    };

    const handlePointerUp = () => {
        stateRef.current.isPointerDown = false;
    };

    const zoomIn = () => {
        stateRef.current.fov = Math.max(42, stateRef.current.fov - 8);
    };

    const zoomOut = () => {
        stateRef.current.fov = Math.min(95, stateRef.current.fov + 8);
    };

    const resetView = () => {
        stateRef.current.lon = 0;
        stateRef.current.lat = 0;
        stateRef.current.fov = 75;
    };

    const jumpToCode = (code: string | null) => {
        if (!code) return;
        const idx = scenes.findIndex((s) => s.room_code === code);
        if (idx >= 0) {
            setActiveIdx(idx);
            resetView();
        }
    };

    if (!activeScene) {
        return null;
    }

    const viewerShell = (
        <div
            className={
                isFullscreen
                    ? 'fixed inset-0 z-50 flex flex-col bg-[#1C1B18] text-[#FAF8F4]'
                    : 'relative overflow-hidden rounded-2xl border border-[#E3DDD3] bg-[#1C1B18] text-[#FAF8F4]'
            }
        >
            {/* Top Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#1C1B18]/90 px-4 py-3 backdrop-blur-sm">
                <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono-tech shrink-0 rounded-full bg-[#9A6B3F]/25 px-2.5 py-0.5 text-[11px] font-medium text-[#E8C9A4]">
                        TUR 360° · {activeScene.room_code}
                    </span>
                    <div className="min-w-0">
                        <div className="font-display text-lg font-semibold leading-tight truncate">
                            {unitLabel} — {activeScene.title}
                        </div>
                        <div className="hidden sm:block text-[11px] text-[#C7BCAA]">
                            Geser layar untuk melihat 360° · klik hotspot untuk berpindah ruangan
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    {onScheduleClick && (
                        <button
                            type="button"
                            onClick={onScheduleClick}
                            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-[#9A6B3F] px-3 py-1.5 text-[12px] font-semibold text-[#FAF8F4] hover:bg-[#7D5530] transition"
                        >
                            Jadwalkan Survei Unit
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => setIsFullscreen((v) => !v)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-[12px] font-semibold text-[#FAF8F4] hover:bg-white/20 transition"
                    >
                        {isFullscreen ? (
                            <>
                                <Minimize2 className="h-3.5 w-3.5" /> Tutup Tur
                            </>
                        ) : (
                            <>
                                <Maximize2 className="h-3.5 w-3.5" /> Layar Penuh
                            </>
                        )}
                    </button>
                </div>
            </div>

            {/* Three.js Canvas Stage */}
            <div
                className={`relative w-full select-none cursor-grab active:cursor-grabbing ${
                    isFullscreen ? 'flex-1' : 'h-[440px] sm:h-[520px]'
                }`}
                onMouseDown={(e) => handlePointerDown(e.clientX, e.clientY)}
                onMouseMove={(e) => handlePointerMove(e.clientX, e.clientY)}
                onMouseUp={handlePointerUp}
                onMouseLeave={handlePointerUp}
                onTouchStart={(e) => {
                    if (e.touches[0]) handlePointerDown(e.touches[0].clientX, e.touches[0].clientY);
                }}
                onTouchMove={(e) => {
                    if (e.touches[0]) handlePointerMove(e.touches[0].clientX, e.touches[0].clientY);
                }}
                onTouchEnd={handlePointerUp}
            >
                <div ref={mountRef} className="h-full w-full" />

                {/* 3D Projected Hotspot */}
                {hotspotScreen.visible && activeScene.hotspot_label && (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            jumpToCode(activeScene.hotspot_target_code);
                        }}
                        style={{ left: `${hotspotScreen.x}%`, top: `${hotspotScreen.y}%` }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 inline-flex items-center gap-2 rounded-full border border-[#E3DDD3] bg-[#FAF8F4]/95 px-3.5 py-1.5 text-[12px] font-semibold text-[#1C1B18] shadow-lg transition hover:bg-[#9A6B3F] hover:text-[#FAF8F4] hover:border-[#9A6B3F]"
                    >
                        <span className="h-2 w-2 rounded-full bg-[#9A6B3F]" />
                        {activeScene.hotspot_label}
                    </button>
                )}

                {/* Denah Orientasi Ruangan Overlay */}
                {showDenah && (
                    <div
                        className="absolute right-4 top-4 w-56 rounded-xl border border-[#E3DDD3] bg-[#FAF8F4]/95 p-3.5 text-[#1C1B18] shadow-xl backdrop-blur-sm"
                        onMouseDown={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between text-[11px] font-mono-tech text-[#666159]">
                            <span>DENAH ORIENTASI</span>
                            <span>{scenes.length} RUANG</span>
                        </div>
                        <div className="relative mt-2.5 h-32 rounded-lg border border-[#C7BCAA] bg-[#F2EFE9]">
                            <div className="absolute inset-2 border border-dashed border-[#C7BCAA]" />
                            {scenes.map((sc, idx) => (
                                <button
                                    key={sc.id}
                                    type="button"
                                    title={`${sc.room_code}. ${sc.title}`}
                                    onClick={() => {
                                        setActiveIdx(idx);
                                        resetView();
                                    }}
                                    style={{ left: `${sc.floorplan_x}%`, top: `${sc.floorplan_y}%` }}
                                    className={`absolute -translate-x-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-full font-mono-tech text-[10px] font-semibold transition ${
                                        idx === activeIdx
                                            ? 'bg-[#9A6B3F] text-[#FAF8F4] ring-4 ring-[#9A6B3F]/30'
                                            : 'bg-[#1C1B18] text-[#FAF8F4] hover:bg-[#9A6B3F]'
                                    }`}
                                >
                                    {sc.room_code}
                                </button>
                            ))}
                        </div>
                        <div className="mt-2 text-[11px] text-[#666159] truncate">
                            Aktif: <strong className="text-[#1C1B18]">{activeScene.title}</strong>
                        </div>
                    </div>
                )}

                {/* Scene Description Pill */}
                {showControls && activeScene.description && (
                    <div className="pointer-events-none absolute left-4 bottom-4 max-w-md rounded-xl bg-[#1C1B18]/75 px-3.5 py-2.5 text-[12px] leading-relaxed text-[#FAF8F4]/90 backdrop-blur-sm hidden sm:block">
                        {activeScene.description}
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
                            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-medium hover:bg-white/20"
                            title={showControls ? 'Sembunyikan info' : 'Tampilkan info'}
                        >
                            {showControls ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                        {scenes.map((sc, idx) => (
                            <button
                                key={sc.id}
                                type="button"
                                onClick={() => {
                                    setActiveIdx(idx);
                                    resetView();
                                }}
                                className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition ${
                                    idx === activeIdx
                                        ? 'bg-[#9A6B3F] text-[#FAF8F4]'
                                        : 'bg-white/10 text-[#E3DDD3] hover:bg-white/20'
                                }`}
                            >
                                <span className="font-mono-tech mr-1">{sc.room_code}.</span>
                                {sc.title}
                            </button>
                        ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={() => setAutoRotate((v) => !v)}
                            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-[12px] font-medium hover:bg-white/20"
                        >
                            {autoRotate ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                            <span>{autoRotate ? 'Jeda' : 'Putar'}</span>
                        </button>
                        <button
                            type="button"
                            onClick={zoomIn}
                            aria-label="Perbesar pandangan"
                            className="rounded-lg bg-white/10 p-1.5 hover:bg-white/20"
                        >
                            <ZoomIn className="h-4 w-4" />
                        </button>
                        <button
                            type="button"
                            onClick={zoomOut}
                            aria-label="Perkecil pandangan"
                            className="rounded-lg bg-white/10 p-1.5 hover:bg-white/20"
                        >
                            <ZoomOut className="h-4 w-4" />
                        </button>
                        <button
                            type="button"
                            onClick={resetView}
                            aria-label="Atur ulang sudut pandang"
                            className="rounded-lg bg-white/10 p-1.5 hover:bg-white/20"
                        >
                            <RotateCcw className="h-4 w-4" />
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowDenah((v) => !v)}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-semibold transition ${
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
    );

    return (
        <div className="space-y-3">
            {viewerShell}
            {!isFullscreen && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#666159]">
                    <span className="inline-flex items-center gap-1.5">
                        <Compass className="h-4 w-4 text-[#9A6B3F]" />
                        Engine WebGL 360° Three.js — ruangan & foto panorama dapat dikelola langsung dari Admin Panel.
                    </span>
                    <span className="font-mono-tech">{scenes.length} Titik Inspeksi Ruang</span>
                </div>
            )}
        </div>
    );
}
