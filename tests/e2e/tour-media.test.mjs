import assert from 'node:assert/strict';
import fs from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const tsSource = fs.readFileSync(path.join(ROOT, 'resources/js/lib/tourMedia.ts'), 'utf8');
const jsSource = stripTypeScriptTypes(tsSource);
const tourMedia = await import(`data:text/javascript;base64,${Buffer.from(jsSource, 'utf8').toString('base64')}`);

const {
    EQUIRECTANGULAR_RATIO,
    EQUIRECTANGULAR_TOLERANCE,
    computeContainedFrame,
    computeCurvedArc,
    coordsToYawPitch,
    getCachedImageDimensions,
    isEquirectangularAllowed,
    isEquirectangularDimensions,
    percentToYawPitch,
    probeImageDimensions,
    resolveEffectiveViewMode,
    resolveFlatHotspotPercent,
    yawPitchToPercent,
} = tourMedia;

test('isEquirectangularDimensions memisahkan rasio 2:1 (±0.03 inklusif) dan foto non-360°', () => {
    assert.equal(EQUIRECTANGULAR_RATIO, 2.0);
    assert.equal(EQUIRECTANGULAR_TOLERANCE, 0.03);

    // Tepat di batas bawah & atas sesuai SPEC.md (1.97 <= ratio <= 2.03)
    assert.equal(isEquirectangularDimensions(1969, 1000), false, '1.969 harus ditolak');
    assert.equal(isEquirectangularDimensions(1970, 1000), true, '1.970 tepat batas bawah harus diterima');
    assert.equal(isEquirectangularDimensions(4096, 2048), true, '4096x2048 (2.0) harus diterima');
    assert.equal(isEquirectangularDimensions(4000, 2000), true, '4000x2000 (2.0) harus diterima');
    assert.equal(isEquirectangularDimensions(2030, 1000), true, '2.030 tepat batas atas harus diterima');
    assert.equal(isEquirectangularDimensions(2031, 1000), false, '2.031 harus ditolak');

    // Aset produksi non-360°
    assert.equal(isEquirectangularDimensions(1920, 1080), false);
    assert.equal(isEquirectangularDimensions(1600, 832), false);
    assert.equal(isEquirectangularDimensions(1600, 842), false);
    assert.equal(isEquirectangularDimensions(5000, 3000), false);
    assert.equal(isEquirectangularDimensions(720, 808), false);
    assert.equal(isEquirectangularDimensions(1000, 1000), false);
    assert.equal(isEquirectangularDimensions(2560, 1080), false);

    // Dimensi tidak valid / degenerate
    for (const [w, h] of [
        [0, 0],
        [1920, 0],
        [0, 1080],
        [-1920, 1080],
        [1920, -1080],
        [-4000, -2000],
        [Number.NaN, 1000],
        [Number.POSITIVE_INFINITY, 1000],
        [2000, Number.POSITIVE_INFINITY],
    ]) {
        assert.equal(isEquirectangularDimensions(w, h), false, `(${w}x${h}) harus false`);
    }
});

test('resolveEffectiveViewMode menangani override eksplisit, 2:1 (360°), landscape wide (curved), dan portrait (flat)', () => {
    assert.equal(resolveEffectiveViewMode('/assets/panoramas/pano-living.svg', null, null), 'equirectangular');
    assert.equal(resolveEffectiveViewMode('/assets/panoramas/pano-living.svg', null, { width: 0, height: 0 }), 'equirectangular');
    assert.equal(resolveEffectiveViewMode('/assets/panoramas/pano-living.svg', 'flat', null), 'flat');
    assert.equal(resolveEffectiveViewMode('/assets/panoramas/pano-living.svg', 'curved', null), 'curved');
    assert.equal(resolveEffectiveViewMode('/assets/arch/floorplan-lantai-1.svg', 'equirectangular', null), 'equirectangular');
    assert.equal(resolveEffectiveViewMode('/media/uploads/2026/12/photo.jpg', null, null), 'curved');
    assert.equal(resolveEffectiveViewMode('/media/uploads/2026/12/photo.jpg', null, { width: 1024, height: 676 }), 'curved');
    assert.equal(resolveEffectiveViewMode('/media/uploads/2026/12/photo.jpg', null, { width: 1920, height: 1080 }), 'curved');
    assert.equal(resolveEffectiveViewMode('/media/uploads/2026/12/portrait.jpg', null, { width: 720, height: 1080 }), 'flat');
    assert.equal(resolveEffectiveViewMode('/media/uploads/2026/12/square.jpg', null, { width: 1000, height: 1000 }), 'flat');
    assert.equal(resolveEffectiveViewMode('/media/uploads/2026/12/pano.jpg', null, { width: 4096, height: 2048 }), 'equirectangular');
    assert.equal(resolveEffectiveViewMode('/media/uploads/2026/12/pano.jpg', 'flat', { width: 4096, height: 2048 }), 'flat');

    // Guard wajib R1: legacy explicitMode 'equirectangular' dengan dimensi non-2:1 diarahkan otomatis
    assert.equal(
        resolveEffectiveViewMode('/media/uploads/strip.jpg', 'equirectangular', { width: 1520, height: 336 }),
        'curved',
    );
    assert.equal(
        resolveEffectiveViewMode('/media/uploads/portrait.jpg', 'equirectangular', { width: 720, height: 1080 }),
        'flat',
    );

    // isEquirectangularAllowed konsisten memeriksa rasio 2:1 atau fallback /assets/panoramas/
    assert.equal(isEquirectangularAllowed('/media/uploads/strip.jpg', { width: 1520, height: 336 }), false);
    assert.equal(isEquirectangularAllowed('/media/uploads/pano.jpg', { width: 4096, height: 2048 }), true);
    assert.equal(isEquirectangularAllowed('/assets/panoramas/pano-living.svg', null), true);
    assert.equal(isEquirectangularAllowed('/media/uploads/unknown.jpg', null), false);

    const arcWide = computeCurvedArc(1024, 676, 58, 16 / 9);
    assert.ok(arcWide.hSpanDeg >= 132 && arcWide.hSpanDeg <= 168);
    assert.ok(arcWide.maxYawDeg >= 6 && arcWide.maxPitchDeg >= 4);
});

test('computeCurvedArc menghitung silinder lengkung proporsional bebas distorsi & aman pada strip ultra-wide dan ultrawide viewport', () => {
    const stripArc = computeCurvedArc(1520, 336, 50, 1214 / 550);
    const expectedArcWidth = 500 * ((stripArc.hSpanDeg * Math.PI) / 180);
    const expectedArcHeight = expectedArcWidth / (1520 / 336);
    assert.ok(stripArc.hSpanDeg < 360 && stripArc.hSpanDeg >= 200 && stripArc.hSpanDeg <= 236, `hSpanDeg=${stripArc.hSpanDeg}`);
    assert.ok(Math.abs(stripArc.arcHeight - expectedArcHeight) < 1e-6, `arcHeight=${stripArc.arcHeight} != ${expectedArcHeight}`);
    assert.ok(stripArc.vSpanDeg > 43 && stripArc.vSpanDeg < 47, `vSpanDeg=${stripArc.vSpanDeg} harus ~44.8°, bukan dipaksa >= 66°`);
    assert.equal(stripArc.defaultFovDeg, 50);
    assert.ok(stripArc.maxYawDeg > 20, `maxYawDeg=${stripArc.maxYawDeg} harus > 20°`);
    assert.equal(stripArc.maxPitchDeg, 0);

    // Kasus viewport ultrawide (3.0) dengan foto 4:3 (800x600)
    const ultrawideArc = computeCurvedArc(800, 600, 68, 3.0);
    assert.ok(ultrawideArc.maxYawDeg >= 0, `maxYawDeg=${ultrawideArc.maxYawDeg} tidak boleh negatif`);
    const vHalfRad = ((ultrawideArc.maxFovDeg * Math.PI) / 180) / 2;
    const hFovAtMax = (2 * Math.atan(Math.tan(vHalfRad) * 3.0) * 180) / Math.PI;
    assert.ok(
        hFovAtMax < ultrawideArc.hSpanDeg,
        `hFovAtMax (${hFovAtMax.toFixed(2)}°) harus < hSpanDeg (${ultrawideArc.hSpanDeg}°)`,
    );
});

test('computeContainedFrame menjaga rasio aspek eksak tanpa melampaui panggung pada desktop/mobile/ekstrem', () => {
    const stages = [
        [1214, 550],
        [348, 460],
        [1440, 900],
        [100, 900],
    ];
    const imgs = [
        [1920, 1080],
        [720, 808],
        [4000, 2000],
        [1000, 1000],
        [1600, 832],
        [1600, 842],
        [5000, 3000],
        [2560, 1080],
        [0, 0],
        [Number.NaN, 1080],
    ];

    for (const [sw, sh] of stages) {
        for (const [iw, ih] of imgs) {
            const frame = computeContainedFrame(sw, sh, iw, ih);
            const expectedRatio =
                Number.isFinite(iw) && Number.isFinite(ih) && iw > 0 && ih > 0 ? iw / ih : 16 / 9;
            assert.ok(frame.width > 0 && frame.height > 0);
            assert.ok(frame.width <= sw + 1e-9, `width ${frame.width} <= ${sw}`);
            assert.ok(frame.height <= sh + 1e-9, `height ${frame.height} <= ${sh}`);
            assert.ok(
                Math.abs(frame.width / frame.height - expectedRatio) < 1e-9,
                `rasio frame ${frame.width / frame.height} != ${expectedRatio}`,
            );
        }
    }

    assert.deepEqual(computeContainedFrame(0, 0, 1920, 1080), { width: 0, height: 0 });
    assert.deepEqual(computeContainedFrame(-100, 550, 1920, 1080), { width: 0, height: 0 });
    assert.deepEqual(computeContainedFrame(Number.NaN, 550, 1920, 1080), { width: 0, height: 0 });
});

test('koordinat hotspot round-trip konsisten termasuk batas tepi kanan (u=1 / yaw=+180)', () => {
    assert.deepEqual(coordsToYawPitch(0, 0), { yaw: -180, pitch: 90, x: 0, y: 0 });
    assert.deepEqual(coordsToYawPitch(0.5, 0.5), { yaw: 0, pitch: 0, x: 50, y: 50 });
    assert.deepEqual(coordsToYawPitch(1, 1), { yaw: 180, pitch: -90, x: 100, y: 100 });
    assert.deepEqual(coordsToYawPitch(-0.5, 1.5), { yaw: -180, pitch: -90, x: 0, y: 100 });
    assert.deepEqual(coordsToYawPitch(Number.NaN, Number.POSITIVE_INFINITY), { yaw: 0, pitch: 0, x: 50, y: 50 });

    assert.deepEqual(yawPitchToPercent(0, -10), { x: 50, y: 55.56 });
    assert.deepEqual(yawPitchToPercent(-180, 0), { x: 0, y: 50 });
    assert.deepEqual(yawPitchToPercent(180, 0), { x: 100, y: 50 }, 'yaw=+180 harus memetakan ke tepi kanan x=100%, bukan x=0%');

    const roundTrip = percentToYawPitch(56, 66);
    assert.deepEqual(yawPitchToPercent(roundTrip.yaw, roundTrip.pitch), { x: 56, y: 66 });

    assert.deepEqual(resolveFlatHotspotPercent({ x: 0, y: 0, yaw: 45, pitch: 20 }), { x: 0, y: 0 });
    assert.deepEqual(resolveFlatHotspotPercent({ x: null, y: null, yaw: 0, pitch: -10 }), { x: 50, y: 55.56 });
    assert.deepEqual(resolveFlatHotspotPercent({ x: Number.NaN, y: 50, yaw: 0, pitch: -10 }), { x: 50, y: 55.56 });
    assert.deepEqual(resolveFlatHotspotPercent({ x: -10, y: 120, yaw: 0, pitch: 0 }), { x: 0, y: 100 });
});

test('probeImageDimensions menangani URL kosong, cache, SVG complete, error, dan inflight dedup', async () => {
    const prevImage = globalThis.Image;
    let mode = 'async';
    try {
        globalThis.Image = class MockImage {
            constructor() {
                this.naturalWidth = 0;
                this.naturalHeight = 0;
                this.complete = false;
                this.onload = null;
                this.onerror = null;
            }
            set src(_val) {
                if (mode === 'sync-complete') {
                    this.complete = true;
                    this.naturalWidth = 1920;
                    this.naturalHeight = 1080;
                } else if (mode === 'svg-complete') {
                    this.complete = true;
                    this.naturalWidth = 0;
                    this.naturalHeight = 0;
                } else if (mode === 'error') {
                    setTimeout(() => this.onerror?.(), 2);
                } else {
                    setTimeout(() => {
                        this.complete = true;
                        this.naturalWidth = 1600;
                        this.naturalHeight = 832;
                        this.onload?.();
                    }, 2);
                }
            }
        };

        assert.equal(await probeImageDimensions('   '), null);

        mode = 'sync-complete';
        assert.deepEqual(await probeImageDimensions('/probe/sync-16-9.jpg'), { width: 1920, height: 1080 });
        assert.deepEqual(getCachedImageDimensions('/probe/sync-16-9.jpg'), { width: 1920, height: 1080 });

        mode = 'svg-complete';
        assert.equal(await probeImageDimensions('/assets/panoramas/probe-test.svg'), null);

        mode = 'error';
        assert.equal(await probeImageDimensions('/probe/broken.jpg'), null);

        mode = 'async';
        const p1 = probeImageDimensions('/probe/async.jpg');
        const p2 = probeImageDimensions('/probe/async.jpg');
        assert.equal(p1, p2);
        assert.deepEqual(await p1, { width: 1600, height: 832 });
    } finally {
        globalThis.Image = prevImage;
    }
});

test('audit statis public/build/manifest.json & tidak ada label usang 16:9', () => {
    assert.equal(fs.existsSync(path.join(ROOT, 'public/hot')), false, 'public/hot tidak boleh ada');

    const manifestPath = path.join(ROOT, 'public/build/manifest.json');
    assert.equal(fs.existsSync(manifestPath), true, 'manifest.json harus ada');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

    for (const entry of Object.values(manifest)) {
        const assetPath = path.join(ROOT, 'public/build', entry.file);
        assert.equal(fs.existsSync(assetPath), true, `Aset manifest ${entry.file} harus ada`);
        assert.ok(fs.statSync(assetPath).size > 0, `Aset manifest ${entry.file} tidak boleh kosong`);
        for (const cssFile of entry.css ?? []) {
            const cssPath = path.join(ROOT, 'public/build', cssFile);
            assert.equal(fs.existsSync(cssPath), true, `CSS manifest ${cssFile} harus ada`);
        }
    }

    const mainJs = path.join(ROOT, 'public/build', manifest['resources/js/main.tsx'].file);
    const bundleContent = fs.readFileSync(mainJs, 'utf8');
    assert.equal(bundleContent.includes('Foto 16:9'), false, 'Bundle tidak boleh mengandung label Foto 16:9');
    assert.equal(bundleContent.includes('Walkthrough 16:9'), false, 'Bundle tidak boleh mengandung label Walkthrough 16:9');
    assert.equal(bundleContent.includes('Foto Proporsional'), true);
    assert.equal(bundleContent.includes('Walkthrough Foto'), true);
});

test('gpanoParser mem-parse XMP Android Photo Sphere full 360° dan partial sphere secara akurat', async () => {
    const gpanoTs = fs.readFileSync(path.join(ROOT, 'resources/js/lib/gpanoParser.ts'), 'utf8');
    const gpanoJs = stripTypeScriptTypes(gpanoTs);
    const gpanoMod = await import(`data:text/javascript;base64,${Buffer.from(gpanoJs, 'utf8').toString('base64')}`);

    const fullXmp = `
        <x:xmpmeta xmlns:x="adobe:ns:meta/">
          <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
            <rdf:Description xmlns:GPano="http://ns.google.com/photos/1.0/panorama/"
              GPano:ProjectionType="equirectangular"
              GPano:UsePanoramaViewer="True"
              GPano:FullPanoWidthPixels="8000"
              GPano:FullPanoHeightPixels="4000"
              GPano:CroppedAreaImageWidthPixels="8000"
              GPano:CroppedAreaImageHeightPixels="4000"
              GPano:CroppedAreaLeftPixels="0"
              GPano:CroppedAreaTopPixels="0"
              GPano:PoseHeadingDegrees="125.4" />
          </rdf:RDF>
        </x:xmpmeta>
    `;
    const parsedFull = gpanoMod.parseGpanoFromXmpText(fullXmp);
    assert.ok(parsedFull);
    assert.equal(parsedFull.is_partial, false);
    assert.equal(parsedFull.full_width, 8000);
    assert.equal(parsedFull.pose_heading, 125.4);

    const partialXmp = `
        <x:xmpmeta><rdf:Description
          GPano:ProjectionType="equirectangular"
          GPano:FullPanoWidthPixels="6000"
          GPano:FullPanoHeightPixels="3000"
          GPano:CroppedAreaImageWidthPixels="3000"
          GPano:CroppedAreaImageHeightPixels="1500"
          GPano:CroppedAreaLeftPixels="1500"
          GPano:CroppedAreaTopPixels="750"
        /></x:xmpmeta>
    `;
    const parsedPartial = gpanoMod.parseGpanoFromXmpText(partialXmp);
    assert.ok(parsedPartial);
    assert.equal(parsedPartial.is_partial, true);
    const arc = gpanoMod.computeGpanoSphereArc(parsedPartial);
    assert.ok(Math.abs(arc.phiLength - Math.PI) < 1e-6);
    assert.ok(Math.abs(arc.thetaLength - Math.PI / 2) < 1e-6);
    assert.equal(gpanoMod.parseGpanoFromXmpText('plain jpeg without xmp'), null);
});
