export type TourViewMode = 'equirectangular' | 'flat';

export const EQUIRECTANGULAR_RATIO = 2.0;
export const EQUIRECTANGULAR_TOLERANCE = 0.03;

export interface ImageDimensions {
    width: number;
    height: number;
}

const dimensionCache = new Map<string, ImageDimensions | null>();
const inflightProbes = new Map<string, Promise<ImageDimensions | null>>();

/**
 * Mengambil dimensi gambar yang sudah tersimpan di cache in-memory (jika ada).
 */
export function getCachedImageDimensions(url: string): ImageDimensions | null | undefined {
    const key = url.trim();
    if (!key) return undefined;
    return dimensionCache.get(key);
}

/**
 * Memeriksa apakah dimensi gambar memenuhi rasio equirectangular 360° (2:1 ± toleransi).
 */
export function isEquirectangularDimensions(width: number, height: number): boolean {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
        return false;
    }
    const ratio = width / height;
    return Math.abs(ratio - EQUIRECTANGULAR_RATIO) <= EQUIRECTANGULAR_TOLERANCE + 1e-9;
}

/**
 * Mengukur naturalWidth & naturalHeight gambar secara asinkron dengan cache in-memory.
 * Menangani URL kosong, cache browser (`complete`), error muat, serta SVG non-raster.
 */
export function probeImageDimensions(url: string): Promise<ImageDimensions | null> {
    const key = url.trim();
    if (!key || typeof Image === 'undefined') {
        return Promise.resolve(null);
    }

    if (dimensionCache.has(key)) {
        return Promise.resolve(dimensionCache.get(key) ?? null);
    }

    const existing = inflightProbes.get(key);
    if (existing) {
        return existing;
    }

    const promise = new Promise<ImageDimensions | null>((resolve) => {
        const img = new Image();
        let settled = false;

        const finish = (dims: ImageDimensions | null) => {
            if (settled) return;
            settled = true;
            dimensionCache.set(key, dims);
            inflightProbes.delete(key);
            resolve(dims);
        };

        img.onload = () => {
            if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                finish({ width: img.naturalWidth, height: img.naturalHeight });
            } else {
                finish(null);
            }
        };

        img.onerror = () => {
            finish(null);
        };

        img.src = key;

        if (img.complete) {
            if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                finish({ width: img.naturalWidth, height: img.naturalHeight });
            } else if (key.toLowerCase().includes('.svg') || key.startsWith('data:image/svg+xml')) {
                finish(null);
            }
        }
    });

    inflightProbes.set(key, promise);
    return promise;
}

/**
 * Menentukan mode tampilan efektif ('equirectangular' | 'flat') berdasarkan override eksplisit
 * dan hasil deteksi rasio aspek alami gambar.
 */
export function resolveEffectiveViewMode(
    url: string,
    explicitMode?: TourViewMode | null,
    dims?: ImageDimensions | null,
): TourViewMode {
    if (explicitMode === 'flat') return 'flat';
    if (explicitMode === 'equirectangular') return 'equirectangular';

    if (dims && dims.width > 0 && dims.height > 0) {
        return isEquirectangularDimensions(dims.width, dims.height) ? 'equirectangular' : 'flat';
    }

    return url.includes('/assets/panoramas/') ? 'equirectangular' : 'flat';
}

/**
 * Menghitung ukuran bingkai gambar tepat (proporsional 0% crop) di dalam panggung.
 */
export function computeContainedFrame(
    stageW: number,
    stageH: number,
    imgW: number,
    imgH: number,
): { width: number; height: number } {
    if (!Number.isFinite(stageW) || !Number.isFinite(stageH) || stageW <= 0 || stageH <= 0) {
        return { width: 0, height: 0 };
    }

    const imgRatio =
        Number.isFinite(imgW) && Number.isFinite(imgH) && imgW > 0 && imgH > 0 ? imgW / imgH : 16 / 9;
    const stageRatio = stageW / stageH;

    const width = stageRatio > imgRatio ? stageH * imgRatio : stageW;
    const height = stageRatio > imgRatio ? stageH : stageW / imgRatio;

    return { width, height };
}

/**
 * Mengonversi koordinat klik ternormalisasi (u, v dalam rentang 0..1) menjadi yaw, pitch, x (%), dan y (%).
 */
export function coordsToYawPitch(
    u: number,
    v: number,
): { yaw: number; pitch: number; x: number; y: number } {
    const cu = Math.max(0, Math.min(1, Number.isFinite(u) ? u : 0.5));
    const cv = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0.5));

    const yaw = Math.round((cu * 360 - 180) * 10) / 10;
    const pitch = Math.round((90 - cv * 180) * 10) / 10;
    const x = Math.round(cu * 1000) / 10;
    const y = Math.round(cv * 1000) / 10;

    return { yaw, pitch, x, y };
}

/**
 * Mengonversi yaw (-180..180) dan pitch (-90..90) menjadi persentase frame (0..100).
 */
export function yawPitchToPercent(yaw: number, pitch: number): { x: number; y: number } {
    const safeYaw = Number.isFinite(yaw) ? yaw : 0;
    const safePitch = Number.isFinite(pitch) ? pitch : 0;

    const rawX =
        Math.abs(safeYaw - 180) <= 1e-9
            ? 100
            : ((((safeYaw + 180) % 360) + 360) % 360) / 3.6;
    const rawY = ((90 - safePitch) / 180) * 100;

    const x = Math.round(Math.max(0, Math.min(100, rawX)) * 100) / 100;
    const y = Math.round(Math.max(0, Math.min(100, rawY)) * 100) / 100;

    return { x, y };
}

/**
 * Mengonversi persentase frame (0..100) menjadi yaw (-180..180) dan pitch (-90..90).
 */
export function percentToYawPitch(x: number, y: number): { yaw: number; pitch: number } {
    const cx = Math.max(0, Math.min(100, Number.isFinite(x) ? x : 50));
    const cy = Math.max(0, Math.min(100, Number.isFinite(y) ? y : 50));

    const yaw = Math.round(((cx / 100) * 360 - 180) * 10) / 10;
    const pitch = Math.round((90 - (cy / 100) * 180) * 10) / 10;

    return { yaw, pitch };
}

/**
 * Mengambil koordinat persentase hotspot mode datar dengan fallback konsisten dari yaw/pitch.
 */
export function resolveFlatHotspotPercent(hs: {
    x?: number | null;
    y?: number | null;
    yaw: number;
    pitch: number;
}): { x: number; y: number } {
    if (hs.x != null && hs.y != null && Number.isFinite(hs.x) && Number.isFinite(hs.y)) {
        return {
            x: Math.max(0, Math.min(100, hs.x)),
            y: Math.max(0, Math.min(100, hs.y)),
        };
    }
    return yawPitchToPercent(hs.yaw, hs.pitch);
}
