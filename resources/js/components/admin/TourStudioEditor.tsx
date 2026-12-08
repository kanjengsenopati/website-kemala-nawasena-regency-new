import { useMemo, useState } from 'react';
import {
    ArrowDownRight,
    ArrowUpRight,
    ChevronDown,
    ChevronUp,
    Compass,
    DoorOpen,
    ExternalLink,
    MapPin,
    Plus,
    RotateCcw,
    Share2,
    SlidersHorizontal,
    Sparkles,
    Trash2,
    Upload,
    X,
} from 'lucide-react';
import { resolveAssetUrl } from '../../lib/api';
import { parseGpanoFromFile } from '../../lib/gpanoParser';
import {
    percentToYawPitch,
    resolveFlatHotspotPercent,
    yawPitchToPercent,
    type TourViewMode,
} from '../../lib/tourMedia';
import type { GpanoMetadata, TourHotspotKind, UnitTourHotspot, UnitTourRoom } from '../../types/domain';
import { VirtualTour360 } from '../public/VirtualTour360';
import { FloorplanPinPicker } from './TourVisualPicker';

interface BuiltinPreset {
    label: string;
    url: string;
}

interface TourStudioEditorProps {
    unitName: string;
    unitSlug?: string;
    rooms: UnitTourRoom[];
    presets: BuiltinPreset[];
    onChangeRooms: (nextRooms: UnitTourRoom[]) => void;
    onUploadFile: (
        file: File | undefined,
        onDone: (url: string, gpano: GpanoMetadata | null) => void,
        label: string,
    ) => Promise<void>;
    onResetTemplate: () => void;
    onNotify: (msg: { title: string; description: string; variant: 'success' | 'info' | 'error' }) => void;
}

interface PendingMarker {
    yaw: number;
    pitch: number;
    x: number;
    y: number;
}

const MARKER_KINDS: Array<{ value: TourHotspotKind; label: string }> = [
    { value: 'walk', label: 'Panah Jalan' },
    { value: 'door', label: 'Pintu Masuk' },
    { value: 'stairs_up', label: 'Tangga Naik' },
    { value: 'stairs_down', label: 'Tangga Turun' },
];

export function TourStudioEditor({
    unitName,
    unitSlug,
    rooms,
    presets,
    onChangeRooms,
    onUploadFile,
    onResetTemplate,
    onNotify,
}: TourStudioEditorProps) {
    const [activeRoomId, setActiveRoomId] = useState<string>(() => rooms[0]?.id ?? '');
    const [placingMarker, setPlacingMarker] = useState(false);
    const [pendingMarker, setPendingMarker] = useState<PendingMarker | null>(null);
    const [markerTargetId, setMarkerTargetId] = useState<string>('');
    const [markerLabel, setMarkerLabel] = useState<string>('');
    const [markerKind, setMarkerKind] = useState<TourHotspotKind>('walk');
    const [autoReturnLink, setAutoReturnLink] = useState<boolean>(true);
    const [showFloorplanPanel, setShowFloorplanPanel] = useState<boolean>(false);
    const [showAdvancedPanel, setShowAdvancedPanel] = useState<boolean>(false);

    const activeRoom = useMemo(
        () => rooms.find((r) => r.id === activeRoomId) ?? rooms[0] ?? null,
        [rooms, activeRoomId],
    );

    const otherRooms = useMemo(
        () => (activeRoom ? rooms.filter((r) => r.id !== activeRoom.id) : []),
        [rooms, activeRoom],
    );

    const updateRoom = (roomId: string, patch: Partial<UnitTourRoom>) => {
        onChangeRooms(rooms.map((r) => (r.id === roomId ? { ...r, ...patch } : r)));
    };

    const addRoom = () => {
        const nextNum = rooms.length + 1;
        const newId = `room-${Date.now()}`;
        const newRoom: UnitTourRoom = {
            id: newId,
            name: `Ruang ${nextNum}`,
            description: `Sudut pandang Ruang ${nextNum} — klik panah untuk berpindah ruangan.`,
            initial_yaw: 0,
            panorama_image: '/assets/panoramas/real/pano-real-tamu.jpg',
            view_mode: null,
            gpano: null,
            floor_level: 1,
            floor_label: 'Lantai 1',
            zone: 'indoor',
            floorplan_x: Math.min(82, 22 + (rooms.length % 4) * 18),
            floorplan_y: rooms.length % 2 === 0 ? 40 : 65,
            floorplan_image: '/assets/arch/floorplan-lantai-1.svg',
            hotspots: [],
        };
        onChangeRooms([...rooms, newRoom]);
        setActiveRoomId(newId);
    };

    const removeRoom = (roomId: string) => {
        const remaining = rooms
            .filter((r) => r.id !== roomId)
            .map((r) => ({
                ...r,
                hotspots: (r.hotspots ?? []).filter((h) => h.target_room_id !== roomId),
            }));
        onChangeRooms(remaining);
        if (activeRoom?.id === roomId) {
            setActiveRoomId(remaining[0]?.id ?? '');
        }
    };

    const handlePlaceMarker3D = (coords: PendingMarker) => {
        if (!activeRoom) return;
        const defaultTarget = otherRooms[0];
        setPendingMarker(coords);
        setMarkerTargetId(defaultTarget?.id ?? '');
        setMarkerLabel(defaultTarget ? `Ke ${defaultTarget.name}` : 'Maju ke Ruangan Berikutnya');
        setMarkerKind(
            defaultTarget && (defaultTarget.floor_level ?? 1) > (activeRoom.floor_level ?? 1)
                ? 'stairs_up'
                : defaultTarget && (defaultTarget.floor_level ?? 1) < (activeRoom.floor_level ?? 1)
                  ? 'stairs_down'
                  : 'walk',
        );
        setAutoReturnLink(true);
        setPlacingMarker(false);
    };

    const confirmPendingMarker = () => {
        if (!activeRoom || !pendingMarker || !markerTargetId) return;
        const targetRoom = rooms.find((r) => r.id === markerTargetId);
        const newHotspot: UnitTourHotspot = {
            id: `hs-${Date.now()}`,
            label: markerLabel.trim() || (targetRoom ? `Ke ${targetRoom.name}` : 'Lanjut'),
            target_room_id: markerTargetId,
            yaw: pendingMarker.yaw,
            pitch: pendingMarker.pitch,
            x: pendingMarker.x,
            y: pendingMarker.y,
            kind: markerKind,
            target_yaw: null,
        };

        const reverseKind: TourHotspotKind =
            markerKind === 'stairs_up'
                ? 'stairs_down'
                : markerKind === 'stairs_down'
                  ? 'stairs_up'
                  : markerKind;

        const nextRooms = rooms.map((r) => {
            if (r.id === activeRoom.id) {
                return { ...r, hotspots: [...(r.hotspots ?? []), newHotspot] };
            }
            if (autoReturnLink && r.id === markerTargetId) {
                const alreadyLinked = (r.hotspots ?? []).some((h) => h.target_room_id === activeRoom.id);
                if (!alreadyLinked) {
                    const returnYaw = ((pendingMarker.yaw + 180 + 180) % 360) - 180;
                    const { x: rx, y: ry } = yawPitchToPercent(returnYaw, -10);
                    const returnHotspot: UnitTourHotspot = {
                        id: `hs-ret-${Date.now()}`,
                        label: `Kembali ke ${activeRoom.name}`,
                        target_room_id: activeRoom.id,
                        yaw: Math.round(returnYaw * 10) / 10,
                        pitch: -10,
                        x: rx,
                        y: ry,
                        kind: reverseKind,
                        target_yaw: null,
                    };
                    return { ...r, hotspots: [...(r.hotspots ?? []), returnHotspot] };
                }
            }
            return r;
        });

        onChangeRooms(nextRooms);
        setPendingMarker(null);
        onNotify({
            variant: 'success',
            title: 'Panah Tujuan Dipasang',
            description: autoReturnLink
                ? `Panah menuju "${targetRoom?.name ?? 'Ruangan'}" (+ panah kembali otomatis) berhasil ditambahkan.`
                : `Panah menuju "${targetRoom?.name ?? 'Ruangan'}" berhasil ditambahkan.`,
        });
    };

    const removeHotspot = (roomId: string, hotspotId: string) => {
        onChangeRooms(
            rooms.map((r) =>
                r.id === roomId
                    ? { ...r, hotspots: (r.hotspots ?? []).filter((h) => h.id !== hotspotId) }
                    : r,
            ),
        );
    };

    const updateHotspot = (roomId: string, hotspotId: string, patch: Partial<UnitTourHotspot>) => {
        onChangeRooms(
            rooms.map((r) =>
                r.id === roomId
                    ? {
                          ...r,
                          hotspots: (r.hotspots ?? []).map((h) =>
                              h.id === hotspotId ? { ...h, ...patch } : h,
                          ),
                      }
                    : r,
            ),
        );
    };

    const handleRoomFileSelect = async (file: File | undefined) => {
        if (!file || !activeRoom) return;
        const gpano = await parseGpanoFromFile(file);
        await onUploadFile(
            file,
            (url) => {
                const patch: Partial<UnitTourRoom> = {
                    panorama_image: url,
                    view_mode: gpano ? (gpano.is_partial ? 'curved' : 'equirectangular') : null,
                    gpano,
                };
                if (gpano?.pose_heading != null) {
                    patch.initial_yaw = Math.round(gpano.pose_heading);
                }
                updateRoom(activeRoom.id, patch);
                if (gpano) {
                    onNotify({
                        variant: 'success',
                        title: 'Metadata Panorama 360° Terdeteksi',
                        description: `Orientasi & ukuran panorama (${gpano.cropped_width}×${gpano.cropped_height} px) otomatis diterapkan.`,
                    });
                }
            },
            `Foto ${activeRoom.name}`,
        );
    };

    return (
        <div className="space-y-4">
            {/* Compact 3-Step Visual Guide Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] px-3.5 py-2.5 text-[12px] text-[#524E46]">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span>
                        <strong className="text-[#9A6B3F]">1.</strong> Unggah Foto Panorama 360° di panel kanan
                    </span>
                    <span>
                        <strong className="text-[#9A6B3F]">2.</strong> Geser panorama → klik{' '}
                        <strong className="text-[#1C1B18]">Jadikan Arah Awal</strong>
                    </span>
                    <span>
                        <strong className="text-[#9A6B3F]">3.</strong> Klik{' '}
                        <strong className="text-[#1C1B18]">+ Taruh Panah Tujuan</strong> → klik langsung titik lantai/pintu
                    </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {unitSlug && (
                        <>
                            <button
                                type="button"
                                onClick={async () => {
                                    const roomQuery = activeRoom?.id ? `?room=${encodeURIComponent(activeRoom.id)}` : '';
                                    const shareUrl = `${window.location.origin}/tour/${encodeURIComponent(unitSlug)}${roomQuery}`;
                                    try {
                                        await navigator.clipboard.writeText(shareUrl);
                                        onNotify({
                                            variant: 'success',
                                            title: 'Link Share 360° Disalin',
                                            description: `${shareUrl} siap dikirim ke WhatsApp calon pembeli.`,
                                        });
                                    } catch {
                                        window.prompt('Salin tautan Virtual Tour 360°:', shareUrl);
                                    }
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#9A6B3F] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#7D5530] cursor-pointer"
                            >
                                <Share2 className="h-3 w-3" /> Salin Link 360°
                            </button>
                            <a
                                href={`/tour/${encodeURIComponent(unitSlug)}${activeRoom?.id ? `?room=${encodeURIComponent(activeRoom.id)}` : ''}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg border border-[#E3DDD3] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1C1B18] hover:border-[#9A6B3F]"
                            >
                                <ExternalLink className="h-3 w-3" /> Buka VR
                            </a>
                        </>
                    )}
                    <button
                        type="button"
                        onClick={onResetTemplate}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E3DDD3] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#524E46] hover:border-[#9A6B3F] cursor-pointer"
                    >
                        <RotateCcw className="h-3 w-3" /> Reset Template
                    </button>
                </div>
            </div>

            {rooms.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#C7BCAA] bg-[#FAF8F4] p-8 text-center space-y-3">
                    <p className="text-sm text-[#524E46]">
                        Belum ada ruangan tur 360°. Mulai dengan menambahkan ruangan pertama.
                    </p>
                    <button
                        type="button"
                        onClick={addRoom}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#9A6B3F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7D5530] cursor-pointer"
                    >
                        <Plus className="h-4 w-4" /> Tambah Ruangan Pertama
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
                    {/* LEFT PANEL (8 cols): Live 3D WYSIWYG Canvas */}
                    <div className="xl:col-span-8 space-y-3">
                        <div className="relative">
                            <VirtualTour360
                                rooms={rooms}
                                unitLabel={unitName || 'Studio Tur 360°'}
                                editorMode
                                controlledRoomId={activeRoom?.id}
                                onRoomChange={(id) => {
                                    setActiveRoomId(id);
                                    setPlacingMarker(false);
                                    setPendingMarker(null);
                                }}
                                placingMarker={placingMarker}
                                onTogglePlacingMarker={(v) => {
                                    setPlacingMarker(v);
                                    if (!v) setPendingMarker(null);
                                }}
                                onPlaceMarker3D={handlePlaceMarker3D}
                                onSetInitialYaw={(yaw) => {
                                    if (!activeRoom) return;
                                    updateRoom(activeRoom.id, { initial_yaw: yaw });
                                    onNotify({
                                        variant: 'success',
                                        title: 'Arah Awal Disimpan',
                                        description: `Arah pandang awal "${activeRoom.name}" diatur ke sudut saat ini (${yaw}°). Klik Simpan Unit untuk menyimpan permanen.`,
                                    });
                                }}
                            />

                            {/* Popup Mini Marker (Zero Math!) */}
                            {pendingMarker && activeRoom && (
                                <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1B18]/60 p-4 backdrop-blur-xs">
                                    <div className="w-full max-w-md rounded-2xl border border-[#E3DDD3] bg-[#FAF8F4] p-5 shadow-2xl space-y-4">
                                        <div className="flex items-center justify-between border-b border-[#E3DDD3] pb-2.5">
                                            <div>
                                                <div className="text-[11px] font-bold uppercase text-[#9A6B3F]">
                                                    Pasang Anak Panah Tujuan
                                                </div>
                                                <h4 className="font-display text-base font-bold text-[#1C1B18]">
                                                    Dari: {activeRoom.name}
                                                </h4>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setPendingMarker(null)}
                                                className="rounded-lg border border-[#E3DDD3] bg-white p-1 text-[#524E46] hover:text-[#1C1B18] cursor-pointer"
                                            >
                                                <X className="h-4 w-4" />
                                            </button>
                                        </div>

                                        {otherRooms.length === 0 ? (
                                            <p className="text-xs text-[#B42318]">
                                                Tambahkan minimal 1 ruangan lain di panel kanan agar bisa dihubungkan dengan panah tujuan.
                                            </p>
                                        ) : (
                                            <div className="space-y-3">
                                                <div>
                                                    <label className="mb-1 block text-xs font-semibold text-[#1C1B18]">
                                                        Arahkan ke Ruangan Mana?
                                                    </label>
                                                    <select
                                                        value={markerTargetId}
                                                        onChange={(e) => {
                                                            const nextId = e.target.value;
                                                            setMarkerTargetId(nextId);
                                                            const tr = rooms.find((r) => r.id === nextId);
                                                            if (tr) setMarkerLabel(`Ke ${tr.name}`);
                                                        }}
                                                        className="w-full rounded-xl border border-[#E3DDD3] bg-white px-3 py-2 text-xs font-medium text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                                    >
                                                        {otherRooms.map((r) => (
                                                            <option key={r.id} value={r.id}>
                                                                Lt.{r.floor_level ?? 1} · {r.name}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>

                                                <div>
                                                    <label className="mb-1 block text-xs font-semibold text-[#1C1B18]">
                                                        Teks Label Panah
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={markerLabel}
                                                        onChange={(e) => setMarkerLabel(e.target.value)}
                                                        placeholder="Contoh: Masuk ke Ruang Tamu"
                                                        className="w-full rounded-xl border border-[#E3DDD3] bg-white px-3 py-2 text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                                    />
                                                </div>

                                                <div>
                                                    <label className="mb-1.5 block text-xs font-semibold text-[#1C1B18]">
                                                        Pilih Gaya Ikon
                                                    </label>
                                                    <div className="grid grid-cols-2 gap-2">
                                                        {MARKER_KINDS.map((k) => (
                                                            <button
                                                                key={k.value}
                                                                type="button"
                                                                onClick={() => setMarkerKind(k.value)}
                                                                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                                                                    markerKind === k.value
                                                                        ? 'border-[#9A6B3F] bg-[#9A6B3F] text-white'
                                                                        : 'border-[#E3DDD3] bg-white text-[#524E46] hover:border-[#9A6B3F]'
                                                                }`}
                                                            >
                                                                {k.value === 'door' ? (
                                                                    <DoorOpen className="h-3.5 w-3.5" />
                                                                ) : k.value === 'stairs_down' ? (
                                                                    <ArrowDownRight className="h-3.5 w-3.5" />
                                                                ) : (
                                                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                                                )}
                                                                <span>{k.label}</span>
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>

                                                <label className="flex items-start gap-2 rounded-xl border border-[#E3DDD3] bg-white p-2.5 text-xs text-[#1C1B18] cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={autoReturnLink}
                                                        onChange={(e) => setAutoReturnLink(e.target.checked)}
                                                        className="mt-0.5 accent-[#9A6B3F]"
                                                    />
                                                    <span>
                                                        <strong>Buat panah kembali otomatis</strong> di ruangan tujuan agar pengunjung bisa jalan bolak-balik ala Google Street View.
                                                    </span>
                                                </label>
                                            </div>
                                        )}

                                        <div className="flex justify-end gap-2 pt-2 border-t border-[#E3DDD3]">
                                            <button
                                                type="button"
                                                onClick={() => setPendingMarker(null)}
                                                className="rounded-lg bg-[#F2EFE9] px-3.5 py-2 text-xs font-semibold text-[#1C1B18] hover:bg-[#EAE4D8] cursor-pointer"
                                            >
                                                Batal
                                            </button>
                                            <button
                                                type="button"
                                                disabled={!markerTargetId}
                                                onClick={confirmPendingMarker}
                                                className="rounded-lg bg-[#9A6B3F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7D5530] disabled:opacity-40 cursor-pointer"
                                            >
                                                Pasang Panah
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* RIGHT PANEL (4 cols): Compact Room List & Quick Upload */}
                    <div className="xl:col-span-4 space-y-3">
                        {/* Room List */}
                        <div className="rounded-2xl border border-[#E3DDD3] bg-[#FAF8F4] p-3.5 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold uppercase tracking-[-0.015em] text-[#1C1B18]">
                                    Daftar Ruangan ({rooms.length})
                                </span>
                                <button
                                    type="button"
                                    onClick={addRoom}
                                    className="inline-flex items-center gap-1 rounded-lg bg-[#9A6B3F] hover:bg-[#7D5530] px-2.5 py-1 text-[11px] font-semibold text-white transition cursor-pointer"
                                >
                                    <Plus className="h-3.5 w-3.5" /> Tambah
                                </button>
                            </div>

                            <div className="max-h-[210px] overflow-y-auto space-y-1.5 pr-1">
                                {rooms.map((room, idx) => {
                                    const isActive = room.id === activeRoom?.id;
                                    return (
                                        <div
                                            key={room.id}
                                            onClick={() => {
                                                setActiveRoomId(room.id);
                                                setPlacingMarker(false);
                                            }}
                                            className={`flex items-center justify-between gap-2 rounded-xl border p-2 transition cursor-pointer ${
                                                isActive
                                                    ? 'border-[#9A6B3F] bg-white shadow-xs ring-1 ring-[#9A6B3F]/25'
                                                    : 'border-[#E3DDD3] bg-white/70 hover:bg-white'
                                            }`}
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <img
                                                    src={resolveAssetUrl(room.panorama_image)}
                                                    alt={room.name}
                                                    className="h-9 w-12 shrink-0 rounded-lg object-cover border border-[#E3DDD3]"
                                                />
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="font-mono-tech text-[10px] font-bold text-[#9A6B3F]">
                                                            {String(idx + 1).padStart(2, '0')}
                                                        </span>
                                                        <span className="rounded bg-[#1C1B18] px-1.5 py-0.2 text-[9px] font-semibold text-[#FAF8F4]">
                                                            Lt.{room.floor_level ?? 1}
                                                        </span>
                                                        <span className="text-xs font-semibold text-[#1C1B18] truncate">
                                                            {room.name}
                                                        </span>
                                                    </div>
                                                    <div className="text-[11px] text-[#666159]">
                                                        {(room.hotspots ?? []).length} panah tujuan
                                                        {room.gpano ? ' · Panorama 360°' : ''}
                                                    </div>
                                                </div>
                                            </div>
                                            {rooms.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        removeRoom(room.id);
                                                    }}
                                                    aria-label={`Hapus ${room.name}`}
                                                    className="shrink-0 rounded-lg p-1.5 text-[#B42318] hover:bg-[#FCECEB] cursor-pointer"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Active Room Quick Settings */}
                        {activeRoom && (
                            <div className="rounded-2xl border border-[#E3DDD3] bg-white p-3.5 space-y-3">
                                <div className="text-xs font-bold text-[#1C1B18] truncate">
                                    Edit Ruangan: {activeRoom.name}
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <div className="sm:col-span-2">
                                        <label className="mb-1 block text-[11px] font-medium text-[#524E46]">
                                            Nama Ruangan
                                        </label>
                                        <input
                                            type="text"
                                            value={activeRoom.name}
                                            onChange={(e) => updateRoom(activeRoom.id, { name: e.target.value })}
                                            className="w-full rounded-lg border border-[#E3DDD3] px-2.5 py-1.5 text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="mb-1 block text-[11px] font-medium text-[#524E46]">
                                            Lantai
                                        </label>
                                        <select
                                            value={activeRoom.floor_level ?? 1}
                                            onChange={(e) => {
                                                const lvl = Number(e.target.value);
                                                updateRoom(activeRoom.id, {
                                                    floor_level: lvl,
                                                    floor_label: `Lantai ${lvl}`,
                                                    floorplan_image:
                                                        lvl === 2
                                                            ? '/assets/arch/floorplan-lantai-2.svg'
                                                            : '/assets/arch/floorplan-lantai-1.svg',
                                                });
                                            }}
                                            className="w-full rounded-lg border border-[#E3DDD3] bg-white px-2.5 py-1.5 text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                        >
                                            <option value={1}>Lantai 1</option>
                                            <option value={2}>Lantai 2</option>
                                            <option value={3}>Lantai 3</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="mb-1 block text-[11px] font-medium text-[#524E46]">
                                            Area
                                        </label>
                                        <select
                                            value={activeRoom.zone ?? 'indoor'}
                                            onChange={(e) =>
                                                updateRoom(activeRoom.id, {
                                                    zone: e.target.value === 'outdoor' ? 'outdoor' : 'indoor',
                                                })
                                            }
                                            className="w-full rounded-lg border border-[#E3DDD3] bg-white px-2.5 py-1.5 text-xs text-[#1C1B18] focus:border-[#9A6B3F] focus:outline-none"
                                        >
                                            <option value="outdoor">Outdoor / Fasad</option>
                                            <option value="indoor">Indoor / Ruangan</option>
                                        </select>
                                    </div>
                                </div>

                                {/* One-click Panorama 360° Upload */}
                                <div className="space-y-1.5">
                                    <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#9A6B3F] hover:bg-[#7D5530] px-3 py-2 text-xs font-semibold text-white transition">
                                        <Upload className="h-3.5 w-3.5" />
                                        Unggah Foto Panorama 360°
                                        <input
                                            type="file"
                                            accept="image/*"
                                            className="hidden"
                                            onChange={(e) => {
                                                const f = e.target.files?.[0];
                                                e.currentTarget.value = '';
                                                void handleRoomFileSelect(f);
                                            }}
                                        />
                                    </label>
                                    {activeRoom.gpano && (
                                        <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E6F40]/12 px-2.5 py-1 text-[11px] font-semibold text-[#2E6F40]">
                                            <Sparkles className="h-3.5 w-3.5" />
                                            Panorama 360° ({activeRoom.gpano.cropped_width}×
                                            {activeRoom.gpano.cropped_height})
                                        </div>
                                    )}
                                </div>

                                {/* Outgoing Arrows (Simple Chips) */}
                                <div className="space-y-1.5 border-t border-[#E3DDD3] pt-2.5">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[11px] font-semibold text-[#524E46]">
                                            Panah Tujuan di Ruangan Ini ({(activeRoom.hotspots ?? []).length})
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setPlacingMarker((v) => !v)}
                                            className="text-[11px] font-semibold text-[#9A6B3F] hover:underline cursor-pointer"
                                        >
                                            {placingMarker ? 'Batal Taruh' : '+ Taruh Panah'}
                                        </button>
                                    </div>
                                    {(activeRoom.hotspots ?? []).length === 0 ? (
                                        <p className="text-[11px] text-[#666159]">
                                            Belum ada panah. Klik <strong>+ Taruh Panah Tujuan</strong> di layar panorama lalu klik titik lantai/pintu.
                                        </p>
                                    ) : (
                                        <div className="space-y-1">
                                            {(activeRoom.hotspots ?? []).map((hs) => {
                                                const target = rooms.find((r) => r.id === hs.target_room_id);
                                                return (
                                                    <div
                                                        key={hs.id}
                                                        className="flex items-center justify-between gap-2 rounded-lg border border-[#E3DDD3] bg-[#FAF8F4] px-2.5 py-1.5 text-xs"
                                                    >
                                                        <div className="min-w-0 truncate">
                                                            <span className="font-semibold text-[#1C1B18]">
                                                                {hs.label}
                                                            </span>
                                                            {target && (
                                                                <span className="ml-1.5 text-[11px] text-[#666159]">
                                                                    → {target.name}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => removeHotspot(activeRoom.id, hs.id)}
                                                            aria-label={`Hapus panah ${hs.label}`}
                                                            className="shrink-0 rounded p-1 text-[#B42318] hover:bg-[#FCECEB] cursor-pointer"
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </button>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Collapsible Floorplan Pin & Technical Details (Hidden by Default!) */}
            {activeRoom && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    {/* Pin Denah Ringkas */}
                    <div className="rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] overflow-hidden">
                        <button
                            type="button"
                            onClick={() => setShowFloorplanPanel((v) => !v)}
                            className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-semibold text-[#1C1B18] hover:bg-[#F2EFE9] cursor-pointer"
                        >
                            <span className="inline-flex items-center gap-1.5">
                                <MapPin className="h-3.5 w-3.5 text-[#9A6B3F]" />
                                Atur Posisi Titik di Mini Denah ({activeRoom.name})
                            </span>
                            {showFloorplanPanel ? (
                                <ChevronUp className="h-4 w-4 text-[#666159]" />
                            ) : (
                                <ChevronDown className="h-4 w-4 text-[#666159]" />
                            )}
                        </button>
                        {showFloorplanPanel && (
                            <div className="border-t border-[#E3DDD3] bg-white p-3.5">
                                <FloorplanPinPicker
                                    floorplanUrl={
                                        activeRoom.floorplan_image ||
                                        ((activeRoom.floor_level ?? 1) === 2
                                            ? '/assets/arch/floorplan-lantai-2.svg'
                                            : '/assets/arch/floorplan-lantai-1.svg')
                                    }
                                    x={activeRoom.floorplan_x ?? 40}
                                    y={activeRoom.floorplan_y ?? 50}
                                    roomName={activeRoom.name}
                                    onPick={(x, y) =>
                                        updateRoom(activeRoom.id, { floorplan_x: x, floorplan_y: y })
                                    }
                                />
                            </div>
                        )}
                    </div>

                    {/* Detail Teknis (Opsional — Terlipat Default) */}
                    <div className="rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] overflow-hidden">
                        <button
                            type="button"
                            onClick={() => setShowAdvancedPanel((v) => !v)}
                            className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-semibold text-[#1C1B18] hover:bg-[#F2EFE9] cursor-pointer"
                        >
                            <span className="inline-flex items-center gap-1.5">
                                <SlidersHorizontal className="h-3.5 w-3.5 text-[#9A6B3F]" />
                                Detail Teknis (Opsional — Yaw, Pitch, Mode &amp; Preset)
                            </span>
                            {showAdvancedPanel ? (
                                <ChevronUp className="h-4 w-4 text-[#666159]" />
                            ) : (
                                <ChevronDown className="h-4 w-4 text-[#666159]" />
                            )}
                        </button>
                        {showAdvancedPanel && (
                            <div className="border-t border-[#E3DDD3] bg-white p-3.5 space-y-3 text-xs">
                                <div className="grid grid-cols-2 gap-2">
                                    <div>
                                        <label className="mb-1 block text-[11px] font-medium text-[#524E46]">
                                            Mode Tampilan Manual
                                        </label>
                                        <select
                                            value={activeRoom.view_mode ?? ''}
                                            onChange={(e) => {
                                                const v = e.target.value;
                                                updateRoom(activeRoom.id, {
                                                    view_mode:
                                                        v === 'equirectangular' || v === 'curved' || v === 'flat'
                                                            ? (v as TourViewMode)
                                                            : null,
                                                });
                                            }}
                                            className="w-full rounded-lg border border-[#E3DDD3] bg-white px-2.5 py-1.5 text-xs"
                                        >
                                            <option value="">Otomatis (Panorama 360° Horizontal)</option>
                                            <option value="equirectangular">Panorama 360° Horizontal (Putar Penuh)</option>
                                            <option value="curved">Panorama 360° Horizontal (Seamless Loop)</option>
                                            <option value="flat">Foto Utuh Statis (1 Arah)</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="mb-1 block text-[11px] font-medium text-[#524E46]">
                                            Arah Awal Kamera (°)
                                        </label>
                                        <input
                                            type="number"
                                            value={activeRoom.initial_yaw ?? 0}
                                            onChange={(e) =>
                                                updateRoom(activeRoom.id, {
                                                    initial_yaw: Number(e.target.value) || 0,
                                                })
                                            }
                                            className="w-full rounded-lg border border-[#E3DDD3] px-2.5 py-1.5 font-mono-tech text-xs"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="mb-1 block text-[11px] font-medium text-[#524E46]">
                                        Preset Panorama Bawaan / URL Gambar
                                    </label>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <select
                                            value={
                                                presets.some((p) => p.url === activeRoom.panorama_image)
                                                    ? activeRoom.panorama_image
                                                    : ''
                                            }
                                            onChange={(e) => {
                                                if (e.target.value) {
                                                    updateRoom(activeRoom.id, {
                                                        panorama_image: e.target.value,
                                                        view_mode: null,
                                                        gpano: null,
                                                    });
                                                }
                                            }}
                                            className="rounded-lg border border-[#E3DDD3] bg-white px-2 py-1.5 text-xs"
                                        >
                                            <option value="">Kustom / Diunggah</option>
                                            {presets.map((p) => (
                                                <option key={p.url} value={p.url}>
                                                    {p.label}
                                                </option>
                                            ))}
                                        </select>
                                        <input
                                            type="text"
                                            value={activeRoom.panorama_image}
                                            onChange={(e) =>
                                                updateRoom(activeRoom.id, { panorama_image: e.target.value })
                                            }
                                            className="rounded-lg border border-[#E3DDD3] px-2 py-1.5 font-mono-tech text-xs"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="mb-1 block text-[11px] font-medium text-[#524E46]">
                                        Deskripsi Ruangan
                                    </label>
                                    <input
                                        type="text"
                                        value={activeRoom.description}
                                        onChange={(e) =>
                                            updateRoom(activeRoom.id, { description: e.target.value })
                                        }
                                        className="w-full rounded-lg border border-[#E3DDD3] px-2.5 py-1.5 text-xs"
                                    />
                                </div>

                                {(activeRoom.hotspots ?? []).length > 0 && (
                                    <div className="space-y-1.5 border-t border-[#E3DDD3] pt-2">
                                        <div className="text-[11px] font-semibold text-[#524E46] inline-flex items-center gap-1">
                                            <Compass className="h-3 w-3 text-[#9A6B3F]" />
                                            Penyetelan Halus Koordinat Panah (Yaw &amp; Pitch)
                                        </div>
                                        {(activeRoom.hotspots ?? []).map((hs) => {
                                            const pct = resolveFlatHotspotPercent(hs);
                                            return (
                                                <div
                                                    key={hs.id}
                                                    className="grid grid-cols-12 gap-1.5 items-center rounded-lg border border-[#E3DDD3] bg-[#FAF8F4] p-2"
                                                >
                                                    <span className="col-span-6 text-[11px] font-semibold truncate">
                                                        {hs.label}
                                                    </span>
                                                    <input
                                                        type="number"
                                                        aria-label={`Yaw ${hs.label}`}
                                                        value={hs.yaw}
                                                        onChange={(e) => {
                                                            const yaw = Number(e.target.value) || 0;
                                                            const nextPct = yawPitchToPercent(yaw, hs.pitch);
                                                            updateHotspot(activeRoom.id, hs.id, {
                                                                yaw,
                                                                x: nextPct.x,
                                                                y: nextPct.y,
                                                            });
                                                        }}
                                                        title="Arah Horizontal / Yaw (°)"
                                                        className="col-span-3 rounded border border-[#E3DDD3] bg-white px-1.5 py-1 font-mono-tech text-[11px]"
                                                    />
                                                    <input
                                                        type="number"
                                                        aria-label={`Pitch ${hs.label}`}
                                                        value={hs.pitch}
                                                        onChange={(e) => {
                                                            const pitch = Number(e.target.value) || 0;
                                                            const nextPct = yawPitchToPercent(hs.yaw, pitch);
                                                            updateHotspot(activeRoom.id, hs.id, {
                                                                pitch,
                                                                x: nextPct.x,
                                                                y: nextPct.y,
                                                            });
                                                        }}
                                                        title="Sudut Vertikal / Pitch (°)"
                                                        className="col-span-3 rounded border border-[#E3DDD3] bg-white px-1.5 py-1 font-mono-tech text-[11px]"
                                                    />
                                                    <input
                                                        type="hidden"
                                                        value={`${pct.x},${pct.y}`}
                                                        onChange={() => {
                                                            const { yaw, pitch } = percentToYawPitch(pct.x, pct.y);
                                                            updateHotspot(activeRoom.id, hs.id, { yaw, pitch });
                                                        }}
                                                    />
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
