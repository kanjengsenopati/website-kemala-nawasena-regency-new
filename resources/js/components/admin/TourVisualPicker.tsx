import { useEffect, useRef, useState } from 'react';
import { Crosshair, MapPin } from 'lucide-react';
import { resolveAssetUrl } from '../../lib/api';
import {
    coordsToYawPitch,
    getCachedImageDimensions,
    probeImageDimensions,
    resolveEffectiveViewMode,
    resolveFlatHotspotPercent,
    yawPitchToPercent,
    type ImageDimensions,
    type TourViewMode,
} from '../../lib/tourMedia';
import type { UnitTourHotspot } from '../../types/domain';

interface PanoramaHotspotPickerProps {
    panoramaUrl: string;
    viewMode?: TourViewMode | null;
    hotspots: UnitTourHotspot[];
    activeHotspotId: string | null;
    onSelectHotspot: (id: string) => void;
    onPickCoords: (yaw: number, pitch: number, x?: number, y?: number) => void;
    onImageMetaDetected?: (meta: { width: number; height: number; detectedMode: TourViewMode }) => void;
}

/**
 * Picker visual interaktif untuk Admin (mendukung mode panorama 360° 2:1 maupun foto datar proporsional).
 * Mengembalikan koordinat yaw/pitch dan persentase (x, y) secara sinkron saat diklik.
 */
export function PanoramaHotspotPicker({
    panoramaUrl,
    viewMode = null,
    hotspots,
    activeHotspotId,
    onSelectHotspot,
    onPickCoords,
    onImageMetaDetected,
}: PanoramaHotspotPickerProps) {
    const resolvedUrl = resolveAssetUrl(panoramaUrl, '/assets/panoramas/pano-living.svg');
    const [dims, setDims] = useState<ImageDimensions | null>(() => getCachedImageDimensions(resolvedUrl) ?? null);

    const onMetaRef = useRef(onImageMetaDetected);
    onMetaRef.current = onImageMetaDetected;

    const lastReportedRef = useRef<string>('');

    const reportDetectedMeta = (url: string, measured: ImageDimensions) => {
        if (measured.width <= 0 || measured.height <= 0) return;
        const signature = `${url}|${measured.width}x${measured.height}`;
        if (lastReportedRef.current === signature) return;
        lastReportedRef.current = signature;
        onMetaRef.current?.({
            width: measured.width,
            height: measured.height,
            detectedMode: resolveEffectiveViewMode(url, null, measured),
        });
    };

    useEffect(() => {
        let cancelled = false;
        const cached = getCachedImageDimensions(resolvedUrl);
        setDims(cached ?? null);
        if (cached && cached.width > 0 && cached.height > 0) {
            reportDetectedMeta(resolvedUrl, cached);
        }

        void probeImageDimensions(resolvedUrl).then((measured) => {
            if (cancelled || !measured) return;
            setDims(measured);
            reportDetectedMeta(resolvedUrl, measured);
        });

        return () => {
            cancelled = true;
        };
    }, [resolvedUrl]);

    const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
        const img = e.currentTarget;
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
            const measured = { width: img.naturalWidth, height: img.naturalHeight };
            setDims((prev) =>
                prev && prev.width === measured.width && prev.height === measured.height ? prev : measured,
            );
            reportDetectedMeta(resolvedUrl, measured);
        }
    };

    const effectiveMode = resolveEffectiveViewMode(resolvedUrl, viewMode, dims);
    const isEquirectangular = effectiveMode === 'equirectangular';
    const frameDims = dims && dims.width > 0 && dims.height > 0 ? dims : { width: 16, height: 9 };

    const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const u = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const v = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
        const { yaw, pitch, x, y } = coordsToYawPitch(u, v);
        onPickCoords(yaw, pitch, x, y);
    };

    const renderHotspots = () =>
        hotspots.map((hs, idx) => {
            let leftPct: number;
            let topPct: number;
            let tooltipText: string;

            if (!isEquirectangular) {
                const pos = resolveFlatHotspotPercent(hs);
                leftPct = pos.x;
                topPct = pos.y;
                tooltipText =
                    effectiveMode === 'curved'
                        ? `${hs.label} (Yaw ${hs.yaw}°, Pitch ${hs.pitch}° · X ${Math.round(leftPct * 10) / 10}%, Y ${Math.round(topPct * 10) / 10}%)`
                        : `${hs.label} (X ${Math.round(leftPct * 10) / 10}%, Y ${Math.round(topPct * 10) / 10}%)`;
            } else {
                const panoPos = yawPitchToPercent(hs.yaw, hs.pitch);
                leftPct = Math.max(2, Math.min(98, panoPos.x));
                topPct = Math.max(4, Math.min(96, panoPos.y));
                tooltipText = `${hs.label} (Yaw ${hs.yaw}°, Pitch ${hs.pitch}°)`;
            }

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
                    title={tooltipText}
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
        });

    const headerTitle =
        effectiveMode === 'flat'
            ? 'Visual Hotspot Picker — Foto Statis (Klik langsung di foto datar untuk menempatkan panah aktif)'
            : effectiveMode === 'curved'
              ? 'Visual Hotspot Picker — Panorama Melengkung (Klik langsung di foto wide untuk menempatkan panah aktif)'
              : 'Visual Hotspot Picker — Panorama 360° (Klik langsung di foto 360° untuk menempatkan panah aktif)';

    return (
        <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#524E46]">
                <span className="inline-flex items-center gap-1 font-semibold text-[#1C1B18]">
                    <Crosshair className="h-3.5 w-3.5 text-[#9A6B3F]" />
                    {headerTitle}
                </span>
                <span className="font-mono-tech text-[10px] text-[#666159]">
                    {activeHotspotId ? 'Mode: Menempatkan hotspot terpilih' : 'Pilih hotspot di bawah terlebih dahulu'}
                </span>
            </div>
            <p className="text-[11px] leading-relaxed text-[#524E46]">
                Pilih salah satu baris hotspot di bawah terlebih dahulu, lalu <strong>klik langsung titik tujuan pada gambar</strong> (mendukung foto datar, panorama melengkung, atau 360°). Koordinat <strong>Yaw</strong>, <strong>Pitch</strong>, <strong>X%</strong>, dan <strong>Y%</strong> terisi otomatis sesuai titik klik Anda.
            </p>

            {!isEquirectangular ? (
                <div className="flex justify-center rounded-xl border border-[#C7BCAA] bg-[#141311] p-2">
                    <div
                        data-picker-mode={effectiveMode}
                        onClick={handleClick}
                        style={{
                            aspectRatio: `${frameDims.width} / ${frameDims.height}`,
                            width: `min(100%, ${Math.floor(420 * (frameDims.width / frameDims.height))}px)`,
                        }}
                        className="relative overflow-hidden rounded-lg bg-[#1C1B18] cursor-crosshair select-none"
                    >
                        <img
                            src={resolvedUrl}
                            alt={
                                effectiveMode === 'curved'
                                    ? 'Preview Panorama Melengkung Proporsional'
                                    : 'Preview Foto Datar Proporsional'
                            }
                            onLoad={handleImageLoad}
                            className="block h-full w-full select-none pointer-events-none"
                        />
                        {/* Panduan Pusat Proporsional */}
                        <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-white/25" />
                        <div className="pointer-events-none absolute inset-y-0 left-1/2 border-l border-dashed border-white/20" />
                        {renderHotspots()}
                    </div>
                </div>
            ) : (
                <div
                    data-picker-mode="equirectangular"
                    onClick={handleClick}
                    className="relative aspect-[2/1] w-full overflow-hidden rounded-xl border border-[#C7BCAA] bg-[#1C1B18] cursor-crosshair select-none"
                >
                    <img
                        src={resolvedUrl}
                        alt="Preview Panorama 360"
                        onLoad={handleImageLoad}
                        className="h-full w-full object-cover pointer-events-none"
                    />
                    {/* Horizon & Center Guides */}
                    <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-white/30" />
                    <div className="pointer-events-none absolute inset-y-0 left-1/2 border-l border-dashed border-white/25" />
                    {renderHotspots()}
                </div>
            )}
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
            <p className="text-[11px] leading-relaxed text-[#524E46]">
                Klik langsung lokasi ruangan pada gambar denah untuk memperbarui titik pin posisi (<strong>Denah X%</strong> dan <strong>Denah Y%</strong>) yang tampil pada peta mini di viewer publik.
            </p>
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
