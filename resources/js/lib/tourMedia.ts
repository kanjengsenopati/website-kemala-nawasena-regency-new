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

const featheredUrlCache = new Map<string, string>();
const featheredInflight = new Map<string, Promise<string>>();

/**
 * Menghaluskan batas sambungan tepi kiri (0°) dan tepi kanan (360°) menggunakan cosine cross-fade
 * pada offscreen canvas agar loop 360° horizontal menyatu mulus tanpa garis potongan vertikal.
 * Mengembalikan URL asli secara aman bila gambar adalah SVG atau terkena batasan CORS.
 */
export function createSeamFeatheredUrl(url: string): Promise<string> {
    const key = url.trim();
    if (
        !key ||
        typeof document === 'undefined' ||
        typeof Image === 'undefined' ||
        key.toLowerCase().includes('.svg') ||
        key.startsWith('data:image/svg+xml')
    ) {
        return Promise.resolve(key);
    }

    const cached = featheredUrlCache.get(key);
    if (cached) return Promise.resolve(cached);

    const inflight = featheredInflight.get(key);
    if (inflight) return inflight;

    const promise = new Promise<string>((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            try {
                const w = img.naturalWidth;
                const h = img.naturalHeight;
                if (!w || !h || w < 64 || h < 32) {
                    featheredUrlCache.set(key, key);
                    resolve(key);
                    return;
                }

                // Batasi lebar canvas maksimum 4096px agar ringan di GPU & memori mobile
                const scale = w > 4096 ? 4096 / w : 1;
                const cw = Math.round(w * scale);
                const ch = Math.round(h * scale);

                const canvas = document.createElement('canvas');
                canvas.width = cw;
                canvas.height = ch;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    featheredUrlCache.set(key, key);
                    resolve(key);
                    return;
                }

                ctx.drawImage(img, 0, 0, cw, ch);

                const blendPx = Math.min(44, Math.max(16, Math.round(cw * 0.025)));
                const leftData = ctx.getImageData(0, 0, blendPx, ch);
                const rightData = ctx.getImageData(cw - blendPx, 0, blendPx, ch);
                const ld = leftData.data;
                const rd = rightData.data;

                // Cosine cross-fade simetris di kedua ujung sehingga kolom x=0 identik dengan x=cw-1
                for (let x = 0; x < blendPx; x++) {
                    const t = (x + 0.5) / blendPx; // 0 di tepi luar -> 1 di sisi dalam
                    const alpha = 0.5 * (1 - Math.cos(Math.PI * t)); // 0 -> 1 mulus
                    const wSelf = 0.5 + 0.5 * alpha; // 0.5 di tepi, 1.0 di dalam
                    const wOther = 1 - wSelf; // 0.5 di tepi, 0.0 di dalam
                    const rx = blendPx - 1 - x;

                    for (let y = 0; y < ch; y++) {
                        const li = (y * blendPx + x) * 4;
                        const ri = (y * blendPx + rx) * 4;

                        const lr = ld[li];
                        const lg = ld[li + 1];
                        const lb = ld[li + 2];
                        const rr = rd[ri];
                        const rg = rd[ri + 1];
                        const rb = rd[ri + 2];

                        ld[li] = Math.round(lr * wSelf + rr * wOther);
                        ld[li + 1] = Math.round(lg * wSelf + rg * wOther);
                        ld[li + 2] = Math.round(lb * wSelf + rb * wOther);

                        rd[ri] = Math.round(rr * wSelf + lr * wOther);
                        rd[ri + 1] = Math.round(rg * wSelf + lg * wOther);
                        rd[ri + 2] = Math.round(rb * wSelf + lb * wOther);
                    }
                }

                ctx.putImageData(leftData, 0, 0);
                ctx.putImageData(rightData, cw - blendPx, 0);

                canvas.toBlob(
                    (blob) => {
                        if (!blob) {
                            featheredUrlCache.set(key, key);
                            resolve(key);
                            return;
                        }
                        const objUrl = URL.createObjectURL(blob);
                        featheredUrlCache.set(key, objUrl);
                        resolve(objUrl);
                    },
                    'image/jpeg',
                    0.92,
                );
            } catch {
                featheredUrlCache.set(key, key);
                resolve(key);
            }
        };
        img.onerror = () => {
            featheredUrlCache.set(key, key);
            resolve(key);
        };
        img.src = key;
    }).finally(() => {
        featheredInflight.delete(key);
    });

    featheredInflight.set(key, promise);
    return promise;
}
