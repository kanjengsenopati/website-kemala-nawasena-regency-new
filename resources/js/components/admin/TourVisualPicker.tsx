import { Crosshair, MapPin } from 'lucide-react';
import { resolveAssetUrl } from '../../lib/api';
import type { UnitTourHotspot } from '../../types/domain';

interface PanoramaHotspotPickerProps {
    panoramaUrl: string;
    hotspots: UnitTourHotspot[];
    activeHotspotId: string | null;
    onSelectHotspot: (id: string) => void;
    onPickCoords: (yaw: number, pitch: number) => void;
}

/**
 * Interactive equirectangular 2:1 panorama canvas for Admin.
 * Clicking anywhere on the 2:1 panorama computes spherical yaw (-180..180) and pitch (90..-90)
 * matching Three.js SphereGeometry(-1, 1, 1) projection.
 */
export function PanoramaHotspotPicker({
    panoramaUrl,
    hotspots,
    activeHotspotId,
    onSelectHotspot,
    onPickCoords,
}: PanoramaHotspotPickerProps) {
    const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const u = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const v = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
        const yaw = Math.round((u * 360 - 180) * 10) / 10;
        const pitch = Math.round((90 - v * 180) * 10) / 10;
        onPickCoords(yaw, pitch);
    };

    return (
        <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#524E46]">
                <span className="inline-flex items-center gap-1 font-semibold text-[#1C1B18]">
                    <Crosshair className="h-3.5 w-3.5 text-[#9A6B3F]" />
                    Visual Hotspot Picker (Klik langsung di foto 360° untuk menempatkan panah aktif)
                </span>
                <span className="font-mono-tech text-[10px] text-[#666159]">
                    {activeHotspotId ? 'Mode: Menempatkan hotspot terpilih' : 'Pilih hotspot di bawah terlebih dahulu'}
                </span>
            </div>

            <div
                onClick={handleClick}
                className="relative aspect-[2/1] w-full overflow-hidden rounded-xl border border-[#C7BCAA] bg-[#1C1B18] cursor-crosshair select-none"
            >
                <img
                    src={resolveAssetUrl(panoramaUrl, '/assets/panoramas/pano-living.svg')}
                    alt="Preview Panorama 360"
                    className="h-full w-full object-cover pointer-events-none"
                />
                {/* Horizon & Center Guides */}
                <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-white/30" />
                <div className="pointer-events-none absolute inset-y-0 left-1/2 border-l border-dashed border-white/25" />

                {hotspots.map((hs, idx) => {
                    const leftPct = Math.max(2, Math.min(98, (((hs.yaw + 180) % 360) + 360) % 360 / 3.6));
                    const topPct = Math.max(4, Math.min(96, ((90 - hs.pitch) / 180) * 100));
                    const isSelected = hs.id === activeHotspotId;
                    return (
                        <button
                            key={hs.id}
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                onSelectHotspot(hs.id);
                            }}
                            style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                            title={`${hs.label} (Yaw ${hs.yaw}°, Pitch ${hs.pitch}°)`}
                            className={`absolute -translate-x-1/2 -translate-y-1/2 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-md transition cursor-pointer whitespace-nowrap ${
                                isSelected
                                    ? 'bg-[#9A6B3F] text-white ring-4 ring-[#9A6B3F]/40 z-20'
                                    : 'bg-[#FAF8F4]/95 text-[#1C1B18] border border-[#1C1B18]/20 hover:bg-[#9A6B3F] hover:text-white z-10'
                            }`}
                        >
                            <span className="font-mono-tech text-[10px]">{idx + 1}.</span>
                            <span className="max-w-[120px] truncate">{hs.label || 'Hotspot'}</span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

interface FloorplanPinPickerProps {
    floorplanUrl: string;
    x: number;
    y: number;
    roomName: string;
    onPick: (x: number, y: number) => void;
}

/**
 * Interactive 2D floorplan picker. Clicking sets room pin (floorplan_x, floorplan_y in 0..100%).
 */
export function FloorplanPinPicker({ floorplanUrl, x, y, roomName, onPick }: FloorplanPinPickerProps) {
    const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const px = Math.round(Math.max(4, Math.min(96, ((e.clientX - rect.left) / rect.width) * 100)));
        const py = Math.round(Math.max(4, Math.min(96, ((e.clientY - rect.top) / rect.height) * 100)));
        onPick(px, py);
    };

    return (
        <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#524E46]">
                <span className="inline-flex items-center gap-1 font-semibold text-[#1C1B18]">
                    <MapPin className="h-3.5 w-3.5 text-[#9A6B3F]" />
                    Visual Pin Denah (Klik di gambar denah)
                </span>
                <span className="font-mono-tech text-[10px] text-[#666159]">
                    X: {x}% · Y: {y}%
                </span>
            </div>
            <div
                onClick={handleClick}
                className="relative h-40 w-full overflow-hidden rounded-xl border border-[#C7BCAA] bg-[#F2EFE9] cursor-crosshair select-none"
            >
                <img
                    src={resolveAssetUrl(floorplanUrl, '/assets/arch/floorplan-lantai-1.svg')}
                    alt="Denah Lantai"
                    className="h-full w-full object-contain opacity-75 pointer-events-none"
                />
                <div
                    style={{ left: `${x}%`, top: `${y}%` }}
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#9A6B3F] text-white shadow-md ring-4 ring-[#9A6B3F]/30">
                        <MapPin className="h-3.5 w-3.5" />
                    </span>
                    <span className="mt-1 rounded bg-[#1C1B18]/85 px-1.5 py-0.5 text-[10px] font-semibold text-white whitespace-nowrap">
                        {roomName || 'Titik Ini'}
                    </span>
                </div>
            </div>
        </div>
    );
}
