import type { GpanoMetadata } from '../types/domain';

export interface GpanoSphereArc {
    phiStart: number;
    phiLength: number;
    thetaStart: number;
    thetaLength: number;
    minYawDeg: number;
    maxYawDeg: number;
    minPitchDeg: number;
    maxPitchDeg: number;
    centerYawDeg: number;
    centerPitchDeg: number;
}

function extractTagValue(xmp: string, tagName: string): string | null {
    // Support both attribute syntax GPano:Tag="value" and element syntax <GPano:Tag>value</GPano:Tag>
    const attrRe = new RegExp(`GPano:${tagName}\\s*=\\s*["']([^"']+)["']`, 'i');
    const attrMatch = xmp.match(attrRe);
    if (attrMatch?.[1] != null) return attrMatch[1].trim();

    const elemRe = new RegExp(`<GPano:${tagName}[^>]*>([^<]+)</GPano:${tagName}>`, 'i');
    const elemMatch = xmp.match(elemRe);
    if (elemMatch?.[1] != null) return elemMatch[1].trim();

    return null;
}

function parseFiniteNum(val: string | null): number | null {
    if (val === null || val === '') return null;
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
}

/**
 * Mem-parse string blok XMP dari file JPEG Photo Sphere Android (namespace GPano).
 * Mengembalikan null bila tidak ditemukan metadata GPano yang valid.
 */
export function parseGpanoFromXmpText(xmpText: string): GpanoMetadata | null {
    if (!xmpText || !xmpText.includes('GPano:')) {
        return null;
    }

    const projectionType = extractTagValue(xmpText, 'ProjectionType')?.toLowerCase() ?? 'equirectangular';
    const useViewerRaw = extractTagValue(xmpText, 'UsePanoramaViewer');
    if (useViewerRaw && useViewerRaw.toLowerCase() === 'false') {
        return null;
    }

    const fullWidth = parseFiniteNum(extractTagValue(xmpText, 'FullPanoWidthPixels'));
    const fullHeight = parseFiniteNum(extractTagValue(xmpText, 'FullPanoHeightPixels'));
    const croppedWidth = parseFiniteNum(extractTagValue(xmpText, 'CroppedAreaImageWidthPixels'));
    const croppedHeight = parseFiniteNum(extractTagValue(xmpText, 'CroppedAreaImageHeightPixels'));
    const croppedLeft = parseFiniteNum(extractTagValue(xmpText, 'CroppedAreaLeftPixels')) ?? 0;
    const croppedTop = parseFiniteNum(extractTagValue(xmpText, 'CroppedAreaTopPixels')) ?? 0;
    const poseHeading = parseFiniteNum(extractTagValue(xmpText, 'PoseHeadingDegrees'));

    if (!fullWidth || !fullHeight || fullWidth <= 0 || fullHeight <= 0) {
        return null;
    }

    const cw = croppedWidth && croppedWidth > 0 ? Math.min(croppedWidth, fullWidth) : fullWidth;
    const ch = croppedHeight && croppedHeight > 0 ? Math.min(croppedHeight, fullHeight) : fullHeight;
    const isPartial = cw < fullWidth * 0.985 || ch < fullHeight * 0.985;

    return {
        projection_type: projectionType,
        full_width: Math.round(fullWidth),
        full_height: Math.round(fullHeight),
        cropped_width: Math.round(cw),
        cropped_height: Math.round(ch),
        cropped_left: Math.max(0, Math.round(croppedLeft)),
        cropped_top: Math.max(0, Math.round(croppedTop)),
        pose_heading: poseHeading != null ? Math.round(poseHeading * 10) / 10 : null,
        is_partial: isPartial,
    };
}

/**
 * Membaca header awal file JPEG (hingga 256 KB) di browser untuk mengekstrak metadata GPano XMP
 * dari Android Photo Sphere / kamera 360° tanpa library eksternal.
 */
export async function parseGpanoFromFile(file: File): Promise<GpanoMetadata | null> {
    if (!file || typeof file.slice !== 'function') return null;
    try {
        // XMP APP1 packet pada JPEG hampir selalu berada di 256 KB pertama
        const slice = file.slice(0, Math.min(file.size, 262144));
        const buffer = await slice.arrayBuffer();
        const text = new TextDecoder('latin1').decode(new Uint8Array(buffer));
        const startIdx = text.indexOf('<x:xmpmeta');
        const endIdx = startIdx >= 0 ? text.indexOf('</x:xmpmeta>', startIdx) : -1;
        const xmpBlock = startIdx >= 0 && endIdx > startIdx ? text.slice(startIdx, endIdx + 12) : text;
        return parseGpanoFromXmpText(xmpBlock);
    } catch {
        return null;
    }
}

/**
 * Menghitung parameter busur THREE.SphereGeometry untuk Android Partial Photo Sphere
 * sehingga foto terpetakan presisi pada porsi bola 360° aslinya tanpa distorsi & tanpa seam.
 */
export function computeGpanoSphereArc(gpano: GpanoMetadata): GpanoSphereArc {
    const fullW = Math.max(1, gpano.full_width);
    const fullH = Math.max(1, gpano.full_height);
    const cropW = Math.max(1, Math.min(gpano.cropped_width, fullW));
    const cropH = Math.max(1, Math.min(gpano.cropped_height, fullH));
    const top = Math.max(0, Math.min(gpano.cropped_top, fullH - cropH));

    const phiLength = (cropW / fullW) * Math.PI * 2;
    const thetaLength = (cropH / fullH) * Math.PI;

    // Pusatkan busur horizontal pada lon = 0° (sumbu +X pada sphere scale(-1,1,1))
    const phiStart = -phiLength / 2;
    const thetaStart = (top / fullH) * Math.PI;

    const hSpanDeg = (phiLength * 180) / Math.PI;
    const vTopDeg = 90 - (thetaStart * 180) / Math.PI;
    const vBotDeg = 90 - ((thetaStart + thetaLength) * 180) / Math.PI;

    const centerPitchDeg = (vTopDeg + vBotDeg) / 2;
    const safeHPad = Math.min(28, hSpanDeg * 0.18);
    const safeVPad = Math.min(18, ((vTopDeg - vBotDeg) / 2) * 0.25);

    const maxYawDeg = Math.max(4, hSpanDeg / 2 - safeHPad);
    const minYawDeg = -maxYawDeg;
    const maxPitchDeg = Math.max(centerPitchDeg, vTopDeg - safeVPad);
    const minPitchDeg = Math.min(centerPitchDeg, vBotDeg + safeVPad);

    return {
        phiStart,
        phiLength,
        thetaStart,
        thetaLength,
        minYawDeg,
        maxYawDeg,
        minPitchDeg,
        maxPitchDeg,
        centerYawDeg: 0,
        centerPitchDeg,
    };
}
