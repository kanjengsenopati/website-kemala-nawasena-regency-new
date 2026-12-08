import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function srgbToLinear(c) {
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function linearToSrgb(c) {
    return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
}

test('VirtualTour360.tsx menyertakan #include <colorspace_fragment> dan konfigurasi sRGB preservasi pencahayaan', () => {
    const src = fs.readFileSync(
        path.join(ROOT, 'resources/js/components/public/VirtualTour360.tsx'),
        'utf8',
    );

    assert.equal(
        src.includes('tex.colorSpace = THREE.SRGBColorSpace'),
        true,
        'Tekstur WebGL wajib memakai THREE.SRGBColorSpace',
    );
    assert.equal(
        src.includes('renderer.outputColorSpace = THREE.SRGBColorSpace'),
        true,
        'Renderer WebGL wajib memakai outputColorSpace = THREE.SRGBColorSpace',
    );
    assert.equal(
        src.includes('renderer.toneMapping = THREE.NoToneMapping'),
        true,
        'ToneMapping wajib NoToneMapping agar pencahayaan foto asli tidak berubah',
    );

    const sampleIdx = src.indexOf('gl_FragColor = texture2D(uTex, vec2(u, 1.0 - v));');
    const chunkIdx = src.indexOf('#include <colorspace_fragment>');
    assert.ok(sampleIdx > 0, 'PANNINI_FRAG_SHADER harus memanggil texture2D(uTex, ...)');
    assert.ok(
        chunkIdx > sampleIdx,
        '#include <colorspace_fragment> wajib berada tepat setelah gl_FragColor = texture2D(...)',
    );
});

test('Konversi round-trip sRGB EOTF -> OETF mempertahankan luminance asli 1:1 (tanpa penggelapan gamma)', () => {
    const midtones = [0.25, 0.45, 0.65, 0.85];
    for (const original of midtones) {
        const linear = srgbToLinear(original);
        const restored = linearToSrgb(linear);
        assert.ok(
            Math.abs(restored - original) < 1e-6,
            `Nilai sRGB ${original} harus pulih identik (${restored})`,
        );
        // Pastikan tanpa OETF (bug lama) nilainya memang lebih gelap signifikan dari sRGB asli
        assert.ok(linear < original * 0.85, `Linear ${linear} tanpa OETF lebih gelap dari ${original}`);
    }
});

test('Bundle produksi di public/build/manifest.json memuat #include <colorspace_fragment>', () => {
    const manifestPath = path.join(ROOT, 'public/build/manifest.json');
    assert.equal(fs.existsSync(manifestPath), true, 'manifest.json harus ada');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const mainEntry = manifest['resources/js/main.tsx'];
    assert.ok(mainEntry?.file, 'Entry resources/js/main.tsx harus ada di manifest.json');

    const bundle = fs.readFileSync(path.join(ROOT, 'public/build', mainEntry.file), 'utf8');
    assert.equal(
        bundle.includes('#include <colorspace_fragment>'),
        true,
        'Bundle produksi wajib memuat #include <colorspace_fragment>',
    );
});
