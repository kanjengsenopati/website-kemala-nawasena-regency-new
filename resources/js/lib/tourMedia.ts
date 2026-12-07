export type TourViewMode = 'equirectangular' | 'curved' | 'flat';

export const EQUIRECTANGULAR_RATIO = 2.0;
export const EQUIRECTANGULAR_TOLERANCE = 0.03;
export const CURVED_MIN_RATIO = 1.15;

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
 * Memeriksa apakah media diizinkan menggunakan mode Putar 360° Penuh (equirectangular 2:1 ± 0.03).
 * Jika dimensi belum tersedia, hanya mengizinkan aset panorama bawaan `/assets/panoramas/`.
 */
export function isEquirectangularAllowed(url: string, dims?: ImageDimensions | null): boolean {
    if (dims && Number.isFinite(dims.width) && Number.isFinite(dims.height) && dims.width > 0 && dims.height > 0) {
        return isEquirectangularDimensions(dims.width, dims.height);
    }
    return url.includes('/assets/panoramas/');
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
 * Menentukan mode tampilan efektif ('equirectangular' | 'curved' | 'flat') berdasarkan override eksplisit
 * dan hasil deteksi rasio aspek alami gambar.
 * - Rasio 2:1 (±0.03) → 'equirectangular' (Putar 360° Penuh)
 * - Landscape / Wide non-2:1 (rasio >= 1.15, mis. 1.51:1, 16:9, 4.52:1) → 'curved' (Panorama Interaktif 3D)
 * - Portrait / Persegi (rasio < 1.15) → 'flat' (Foto Statis Proporsional)
 */
export function resolveEffectiveViewMode(
    url: string,
    explicitMode?: TourViewMode | null,
    dims?: ImageDimensions | null,
): TourViewMode {
    if (explicitMode === 'flat') return 'flat';
    if (explicitMode === 'curved') return 'curved';

    const hasValidDims =
        Boolean(dims && Number.isFinite(dims.width) && Number.isFinite(dims.height) && dims.width > 0 && dims.height > 0);

    if (explicitMode === 'equirectangular') {
        if (hasValidDims && dims && !isEquirectangularDimensions(dims.width, dims.height)) {
            return dims.width / dims.height >= CURVED_MIN_RATIO ? 'curved' : 'flat';
        }
        return 'equirectangular';
    }

    if (hasValidDims && dims) {
        if (isEquirectangularDimensions(dims.width, dims.height)) {
            return 'equirectangular';
        }
        return dims.width / dims.height >= CURVED_MIN_RATIO ? 'curved' : 'flat';
    }

    return url.includes('/assets/panoramas/') ? 'equirectangular' : 'curved';
}

export interface CurvedArcConfig {
    /** Total bentangan sudut horizontal busur lengkung (derajat, selalu < 360° agar bebas seam) */
    hSpanDeg: number;
    /** Total bentangan sudut vertikal efektif pada jarak radius silinder (derajat, tanpa distorsi) */
    vSpanDeg: number;
    /** Tinggi silinder pada radius R=500 (unit Three.js), eksak = arcWidth / imgRatio */
    arcHeight: number;
    /** FOV default kamera yang optimal untuk rasio foto ini */
    defaultFovDeg: number;
    /** Batas zoom-in (FOV minimum) */
    minFovDeg: number;
    /** Batas zoom-out (FOV maksimum, dibatasi agar hFovDeg tidak melampaui hSpanDeg) */
    maxFovDeg: number;
    /** Batas rotasi yaw maksimum (± derajat dari tengah, >= 0) agar tepi kiri/kanan tidak pernah terbuka */
    maxYawDeg: number;
    /** Batas rotasi pitch maksimum (± derajat dari tengah, >= 0) */
    maxPitchDeg: number;
}

/**
 * Menghitung parameter silinder lengkung proporsional (Aspect-Preserving Curved Cylinder) pada radius R=500
 * terhadap rasio aspek gambar, FOV kamera, dan aspek rasio panggung.
 */
export function computeCurvedArc(
    imgW: number,
    imgH: number,
    fovDeg?: number,
    stageAspect = 16 / 9,
): CurvedArcConfig {
    const imgRatio =
        Number.isFinite(imgW) && Number.isFinite(imgH) && imgW > 0 && imgH > 0 ? imgW / imgH : 16 / 9;

    // Bentangan horizontal 132°–236° tergantung rasio aspek foto (selalu < 360° agar bebas seam)
    const hSpanDeg = Math.max(132, Math.min(236, Math.round(105 + imgRatio * 24)));
    const hSpanRad = (hSpanDeg * Math.PI) / 180;
    const arcWidth = 500 * hSpanRad;
    const arcHeight = arcWidth / imgRatio;
    const vSpanDeg = (2 * Math.atan(arcHeight / 1000) * 180) / Math.PI;

    const safeAspect = Number.isFinite(stageAspect) && stageAspect > 0.4 ? stageAspect : 16 / 9;
    const halfSafeHSpanRad = ((hSpanDeg - 6) * Math.PI) / 360;
    const safeMaxFovForAspect =
        halfSafeHSpanRad >= (88 * Math.PI) / 180
            ? 180
            : (2 * Math.atan(Math.tan(halfSafeHSpanRad) / safeAspect) * 180) / Math.PI;

    let baseDefaultFov: number;
    let minFovDeg: number;
    let maxFovDeg: number;
    if (vSpanDeg >= 58) {
        baseDefaultFov = 56;
        minFovDeg = 36;
        maxFovDeg = Math.max(minFovDeg, Math.min(68, Math.floor(safeMaxFovForAspect)));
    } else {
        baseDefaultFov = Math.round(Math.min(54, Math.max(48, vSpanDeg + 5)));
        minFovDeg = 34;
        maxFovDeg = Math.max(minFovDeg, Math.min(60, Math.floor(safeMaxFovForAspect)));
    }
    const defaultFovDeg = Math.min(baseDefaultFov, maxFovDeg);

    const requestedFov = typeof fovDeg === 'number' && Number.isFinite(fovDeg) ? fovDeg : defaultFovDeg;
    const activeFov = Math.max(minFovDeg, Math.min(maxFovDeg, requestedFov));
    const vHalfRad = ((activeFov * Math.PI) / 180) / 2;
    const hFovDeg = (2 * Math.atan(Math.tan(vHalfRad) * safeAspect) * 180) / Math.PI;

    const maxYawDeg = Math.max(0, (hSpanDeg - hFovDeg) / 2 - 1.5);
    const maxPitchDeg = Math.max(0, (vSpanDeg - activeFov) / 2 - 1.5);

    return {
        hSpanDeg,
        vSpanDeg,
        arcHeight,
        defaultFovDeg,
        minFovDeg,
        maxFovDeg,
        maxYawDeg,
        maxPitchDeg,
    };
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
