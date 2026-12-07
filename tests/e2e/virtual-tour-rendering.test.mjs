/**
 * Pengujian Acceptance & Regression E2E (Black-Box) — Rendering Tur Virtual (M3 / SPEC.md §6)
 *
 * Menjalankan Chromium headless via `playwright-core` terhadap server Laravel lokal (`php artisan serve`)
 * untuk memverifikasi:
 *   - Skenario A: Foto Non-360° `TYPE GHANIA` default pada `/` dan `/hunian/type-ghania` (Desktop & Mobile)
 *   - Skenario B: Unggahan/Pemilihan Foto Non-360° Baru di Admin tanpa set mode manual (16:9, Portrait, 4:3)
 *   - Skenario C: Preservasi Panorama 360° `TYPE TANAKA` pada `/` dan `/hunian/type-tanaka` & perpindahan unit
 *   - Skenario D: Kebersihan runtime (0 pageerror, 0 console.error, 0 HTTP >= 400, 0 warning passive listener)
 *
 * Cara menjalankan mandiri:
 *   node --test tests/e2e/virtual-tour-rendering.test.mjs
 */

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');

let serverProcess = null;
let browser = null;
let config = null;
let apiHelpers = null;
let browserHelpers = null;
let fixtureHelpers = null;
let isolationHelpers = null;

function findFreePort() {
    return new Promise((resolve, reject) => {
        const srv = net.createServer();
        srv.unref();
        srv.on('error', reject);
        srv.listen(0, '127.0.0.1', () => {
            const addr = srv.address();
            const port = typeof addr === 'object' && addr ? addr.port : 0;
            srv.close((err) => {
                if (err) reject(err);
                else resolve(port);
            });
        });
    });
}

async function waitForServerReady(baseUrl, timeoutMs = 20000) {
    const deadline = Date.now() + timeoutMs;
    let lastErr = '';
    while (Date.now() < deadline) {
        try {
            const res = await fetch(`${baseUrl}/api/v1/health`, {
                headers: { Accept: 'application/json' },
            });
            if (res.status === 200) {
                const json = await res.json();
                if (json?.status === 'ok') return;
            }
            lastErr = `HTTP ${res.status}`;
        } catch (err) {
            lastErr = err?.message || String(err);
        }
        await new Promise((r) => setTimeout(r, 250));
    }
    throw new Error(`Server Laravel tidak siap di ${baseUrl} dalam ${timeoutMs}ms (${lastErr})`);
}

function stopServerProcess() {
    if (!serverProcess) return;
    const proc = serverProcess;
    serverProcess = null;
    try {
        if (process.platform === 'win32' && proc.pid) {
            spawn('taskkill', ['/PID', String(proc.pid), '/T', '/F'], {
                stdio: 'ignore',
                windowsHide: true,
            });
        } else {
            proc.kill('SIGTERM');
        }
    } catch {
        // abaikan jika proses sudah berhenti
    }
}

process.on('exit', stopServerProcess);

before(async () => {
    const useExisting = process.env.E2E_USE_EXISTING_SERVER === '1' && Boolean(process.env.BASE_URL);
    if (!useExisting) {
        const port = await findFreePort();
        const baseUrl = `http://127.0.0.1:${port}`;
        process.env.BASE_URL = baseUrl;

        serverProcess = spawn(
            'php',
            ['artisan', 'serve', '--host=127.0.0.1', `--port=${port}`],
            {
                cwd: ROOT_DIR,
                stdio: ['ignore', 'pipe', 'pipe'],
                windowsHide: true,
            }
        );

        let stderrBuf = '';
        serverProcess.stderr?.on('data', (chunk) => {
            stderrBuf += chunk.toString('utf8');
        });

        try {
            await waitForServerReady(baseUrl);
        } catch (err) {
            stopServerProcess();
            throw new Error(`${err.message}\nServer stderr:\n${stderrBuf}`);
        }
    }

    config = await import('../../playwright.config.mjs');
    apiHelpers = await import('./helpers/api.mjs');
    browserHelpers = await import('./helpers/browser.mjs');
    fixtureHelpers = await import('./helpers/fixtures.mjs');
    isolationHelpers = await import('./helpers/isolation.mjs');

    assert.ok(
        fs.existsSync(config.CHROME_PATH),
        `Binary Chrome tidak ditemukan di "${config.CHROME_PATH}". Atur E2E_CHROME_PATH jika perlu.`
    );

    browser = await browserHelpers.launchBrowser();
});

after(async () => {
    if (browser) {
        await browser.close();
        browser = null;
    }
    stopServerProcess();
});

// ---------------------------------------------------------------------------
// Helper Kolektor Runtime (termasuk warning passive event listener untuk Skenario D)
// ---------------------------------------------------------------------------

function createExtendedCollector() {
    const base = browserHelpers.createCollector();
    return {
        ...base,
        passiveWarnings: [],
        allWarnings: [],
    };
}

function attachExtendedCollectors(page, collector) {
    browserHelpers.attachPageCollectors(page, collector);
    page.on('console', (msg) => {
        if (msg.type() === 'warning') {
            const text = msg.text();
            collector.allWarnings.push(text);
            if (/passive\s+event\s+listener|unable\s+to\s+preventdefault/i.test(text)) {
                collector.passiveWarnings.push(text);
            }
        }
    });
}

const TRANSIENT_GOOGLE_FONTS_ERROR_RE =
    /ERR_CONNECTION_CLOSED|ERR_CONNECTION_RESET|ERR_NAME_NOT_RESOLVED|ERR_TIMED_OUT/;

function isTransientGoogleFontsNetworkError(entry) {
    const url = entry?.location?.url || '';
    const text = entry?.text || '';
    const isGoogleFontsUrl =
        url.startsWith('https://fonts.googleapis.com/') ||
        url.startsWith('https://fonts.gstatic.com/');
    return isGoogleFontsUrl && TRANSIENT_GOOGLE_FONTS_ERROR_RE.test(text);
}

function assertCleanTourRuntime(collector, options = {}) {
    const filteredCollector = {
        ...collector,
        consoleErrors: (collector.consoleErrors || []).filter(
            (entry) => !isTransientGoogleFontsNetworkError(entry)
        ),
    };
    browserHelpers.assertCleanRuntime(filteredCollector, options);
    assert.equal(
        collector.passiveWarnings.length,
        0,
        `Ditemukan warning passive event listener: ${JSON.stringify(collector.passiveWarnings)}`
    );
}

async function withTourPage(fn, options = {}) {
    const {
        mobile = false,
        viewport = mobile ? config.VIEWPORTS.mobile : config.VIEWPORTS.desktop,
        hasTouch = mobile,
        isMobile = mobile,
        initScript = null,
    } = options;

    const context = await browser.newContext({ viewport, hasTouch, isMobile });
    if (initScript) {
        await context.addInitScript(initScript);
    }
    const collector = createExtendedCollector();
    context.on('page', (newPage) => attachExtendedCollectors(newPage, collector));
    const page = await context.newPage();

    try {
        const result = await fn(page, collector, context);
        if (!options.skipRuntimeAssert) {
            assertCleanTourRuntime(collector, options);
        }
        return result;
    } finally {
        await context.close();
    }
}

// ---------------------------------------------------------------------------
// Helper Inspeksi DOM Tur Virtual
// ---------------------------------------------------------------------------

/**
 * Mengambil snapshot kondisi mode datar vs mode 360° pada VirtualTour360 yang sedang tampil
 * (terlingkup ketat di dalam kontainer #tur-360 atau #cluster-tour-360).
 */
async function inspectTourState(page, imgSrcFragment = null) {
    return page.evaluate((srcFrag) => {
        const root = document.querySelector('#tur-360, #cluster-tour-360');
        if (!root) {
            return {
                flatMetrics: null,
                canvasInfo: [],
                hasActiveCanvas: false,
                has360ToggleButton: false,
                hasEnabled360ToggleButton: false,
            };
        }

        const imgs = Array.from(root.querySelectorAll('img')).filter((img) => {
            const src = img.getAttribute('src') || '';
            const alt = (img.getAttribute('alt') || '').toLowerCase();
            if (alt.startsWith('denah')) return false;
            if (srcFrag) return src.includes(srcFrag);
            // Hanya ambil gambar panggung datar VirtualTour360 (punya atribut data-url atau bukan gambar denah/kartu luar)
            const rect = img.getBoundingClientRect();
            return img.hasAttribute('data-url') || (rect.width > 120 && rect.height > 120);
        });

        // Cari gambar datar yang benar-benar aktif terlihat di dalam panggung VirtualTour360
        const visibleFlatImg = imgs.find((img) => {
            const cs = window.getComputedStyle(img);
            const r = img.getBoundingClientRect();
            return cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0' && r.width > 150 && r.height > 150;
        }) || null;

        let flatMetrics = null;
        if (visibleFlatImg) {
            const imgRect = visibleFlatImg.getBoundingClientRect();
            const frameWrapper = visibleFlatImg.parentElement;
            const stageEl = frameWrapper?.parentElement || null;
            const stageRect = stageEl ? stageEl.getBoundingClientRect() : null;
            const transformStr = frameWrapper ? window.getComputedStyle(frameWrapper).transform : 'none';
            let scaleX = 1;
            let scaleY = 1;
            let tx = 0;
            let ty = 0;
            if (transformStr && transformStr !== 'none') {
                const m = new DOMMatrix(transformStr);
                scaleX = m.a;
                scaleY = m.d;
                tx = m.e;
                ty = m.f;
            }
            flatMetrics = {
                src: visibleFlatImg.getAttribute('src') || '',
                alt: visibleFlatImg.getAttribute('alt') || '',
                complete: visibleFlatImg.complete,
                naturalWidth: visibleFlatImg.naturalWidth,
                naturalHeight: visibleFlatImg.naturalHeight,
                renderedWidth: imgRect.width,
                renderedHeight: imgRect.height,
                renderedRatio: imgRect.height > 0 ? imgRect.width / imgRect.height : 0,
                left: imgRect.left,
                top: imgRect.top,
                right: imgRect.right,
                bottom: imgRect.bottom,
                scaleX,
                scaleY,
                tx,
                ty,
                stageWidth: stageRect?.width ?? 0,
                stageHeight: stageRect?.height ?? 0,
            };
        }

        const canvases = Array.from(root.querySelectorAll('canvas'));
        const canvasInfo = canvases.map((c) => {
            const parent = c.parentElement;
            const pcs = parent ? window.getComputedStyle(parent) : null;
            const ccs = window.getComputedStyle(c);
            const rect = c.getBoundingClientRect();
            return {
                width: c.width,
                height: c.height,
                rectWidth: rect.width,
                rectHeight: rect.height,
                parentOpacity: pcs ? pcs.opacity : '1',
                parentPointerEvents: pcs ? pcs.pointerEvents : 'auto',
                canvasOpacity: ccs.opacity,
                visible: rect.width > 0 && rect.height > 0 && (pcs ? Number(pcs.opacity) > 0 : true) && Number(ccs.opacity) > 0,
            };
        });

        const view360Btns = Array.from(root.querySelectorAll('button')).filter((b) =>
            /360°\s*View/i.test(b.textContent || '')
        );
        const activeOrEnabled360Btn = view360Btns.some((b) => {
            const cs = window.getComputedStyle(b);
            return cs.display !== 'none' && cs.visibility !== 'hidden' && !b.disabled;
        });

        return {
            flatMetrics,
            canvasInfo,
            hasActiveCanvas: canvasInfo.some((c) => c.visible),
            has360ToggleButton: view360Btns.length > 0,
            hasEnabled360ToggleButton: activeOrEnabled360Btn,
        };
    }, imgSrcFragment);
}

/**
 * Mengukur variasi piksel PNG hasil screenshot elemen <canvas> untuk memastikan WebGL ter-render non-blank.
 */
async function assertCanvasNonBlank(canvasLocator) {
    const pngBuf = await canvasLocator.screenshot();
    assert.ok(pngBuf.length > 2000, `Screenshot canvas terlalu kecil (${pngBuf.length} byte), indikasi blank.`);
    // Periksa keragaman byte pada payload IDAT PNG agar dipastikan bukan warna solid seragam
    const sample = new Set();
    const step = Math.max(1, Math.floor(pngBuf.length / 400));
    for (let i = 0; i < pngBuf.length; i += step) {
        sample.add(pngBuf[i]);
    }
    assert.ok(sample.size > 40, `Variasi byte screenshot canvas terlalu rendah (${sample.size}), indikasi blank.`);
}

// ===========================================================================
// SUITE PENGUJIAN VIRTUAL TOUR RENDERING
// ===========================================================================

describe('Tur Virtual — Rendering Proporsional Non-360° & Preservasi 360° (SPEC.md §6)', () => {
    // -----------------------------------------------------------------------
    // SKENARIO A: Foto Non-360° TYPE GHANIA Default pada / & /hunian/type-ghania
    // -----------------------------------------------------------------------
    it('Skenario A1 [Desktop 1440x900]: TYPE GHANIA di Beranda (/) tampil otomatis mode datar proporsional, hotspot akurat, navigasi Lt. 2, dan kontrol zoom/pan/denah/fullscreen', async () => {
        await withTourPage(async (page) => {
            const res = await browserHelpers.gotoAndWait(page, '/', 'networkidle');
            assert.equal(res.status(), 200, 'Beranda / harus merespons HTTP 200');

            const tourSection = page.locator('#tur-360');
            await tourSection.scrollIntoViewIfNeeded();

            // Klik tab TYPE GHANIA pada pemilih unit tur virtual
            const ghaniaTab = tourSection.getByRole('button', { name: /TYPE GHANIA/i }).first();
            await ghaniaTab.click();

            // Tunggu gambar datar ghania-01-fasad.jpg termuat penuh (tanpa canvas 360° aktif)
            const flatImg = tourSection.locator('img[src*="ghania-01-fasad.jpg"]').first();
            await flatImg.waitFor({ state: 'visible', timeout: 15000 });
            await page.waitForFunction(() => {
                const img = document.querySelector('#tur-360 img[src*="ghania-01-fasad.jpg"]');
                return Boolean(img && img.complete && img.naturalWidth === 1920);
            });

            const state = await inspectTourState(page, 'ghania-01-fasad.jpg');
            assert.ok(state.flatMetrics, 'Elemen <img> datar ghania-01-fasad.jpg harus aktif terlihat');
            assert.equal(state.hasActiveCanvas, false, 'Canvas WebGL 360° TIDAK boleh aktif untuk foto non-360°');
            assert.equal(
                state.hasEnabled360ToggleButton,
                false,
                'Tombol 360° View tidak boleh aktif/enabled pada foto non-2:1'
            );

            // Verifikasi dimensi natural, rasio proporsional 16:9 (±0.02), dan scale === 1
            assert.equal(state.flatMetrics.naturalWidth, 1920, 'naturalWidth harus 1920');
            assert.equal(state.flatMetrics.naturalHeight, 1080, 'naturalHeight harus 1080');
            const expectedRatio = 1920 / 1080;
            assert.ok(
                Math.abs(state.flatMetrics.renderedRatio - expectedRatio) <= 0.02,
                `Rasio ter-render (${state.flatMetrics.renderedRatio.toFixed(4)}) harus cocok dengan 16:9 (${expectedRatio.toFixed(4)} ± 0.02)`
            );
            assert.ok(
                Math.abs(state.flatMetrics.scaleX - 1) <= 0.01,
                `Scale awal harus 1.0, ditemukan ${state.flatMetrics.scaleX}`
            );

            // Verifikasi tombol hotspot berada di dalam bounding rect <img>
            const hotspotBtn = tourSection.getByRole('button', { name: 'Maju ke Carport & Teras Depan' }).first();
            await hotspotBtn.waitFor({ state: 'visible' });
            const hsBox = await hotspotBtn.boundingBox();
            assert.ok(hsBox, 'Bounding box hotspot harus ada');
            const hsCenterX = hsBox.x + hsBox.width / 2;
            const hsCenterY = hsBox.y + hsBox.height / 2;
            assert.ok(
                hsCenterX >= state.flatMetrics.left &&
                    hsCenterX <= state.flatMetrics.right &&
                    hsCenterY >= state.flatMetrics.top &&
                    hsCenterY <= state.flatMetrics.bottom,
                `Hotspot (${hsCenterX.toFixed(1)}, ${hsCenterY.toFixed(1)}) harus berada di dalam bounding rect <img>`
            );

            // Klik hotspot -> pindah ke ruangan ke-2 (Carport & Teras Depan)
            await hotspotBtn.click();
            const room2Img = tourSection.locator('img[src*="ghania-02-carport.jpg"]').first();
            await room2Img.waitFor({ state: 'visible', timeout: 10000 });
            const sectionTextRoom2 = await tourSection.innerText();
            assert.match(sectionTextRoom2, /Carport\s*&\s*Teras\s*Depan/i, 'Judul ruangan harus berpindah ke Carport & Teras Depan');

            // Navigasi ke Lantai 2 via tombol Lt. 2
            const lt2Btn = tourSection.getByRole('button', { name: /^Lt\.\s*2$/i }).first();
            await lt2Btn.click();
            await page.waitForFunction(() => {
                const txt = document.querySelector('#tur-360')?.textContent || '';
                return /Lantai\s*2/i.test(txt) && /ghania-08|ghania-09|View Lantai 1|Selasar Lantai 2/i.test(document.querySelector('#tur-360')?.innerHTML || '');
            });

            // Kembali ke ruangan 1 atau uji Zoom In, Pan, Zoom Out, Reset pada mode datar
            const zoomInBtn = tourSection.locator('button[aria-label="Perbesar pandangan"]').first();
            const zoomOutBtn = tourSection.locator('button[aria-label="Perkecil pandangan"]').first();
            const resetBtn = tourSection.locator('button[aria-label="Atur ulang sudut pandang"]').first();

            await zoomInBtn.click();
            await zoomInBtn.click();
            await page.waitForTimeout(300);

            const zoomedState = await inspectTourState(page);
            assert.ok(zoomedState.flatMetrics.scaleX > 1.05, `Zoom In harus menaikkan scale > 1, aktual: ${zoomedState.flatMetrics.scaleX}`);

            // Uji wheel zoom pada mode datar (untuk memastikan tidak ada passive event listener warning di Skenario D)
            const curBox = await tourSection.locator('img[src*="ghania-"]').first().boundingBox();
            assert.ok(curBox);
            await page.mouse.move(curBox.x + curBox.width / 2, curBox.y + curBox.height / 2);
            await page.mouse.wheel(0, -120);
            await page.waitForTimeout(200);

            // Uji drag/pan saat zoomed dan pastikan tidak keluar frame (ter-clamp)
            const centerX = curBox.x + curBox.width / 2;
            const centerY = curBox.y + curBox.height / 2;
            await page.mouse.move(centerX, centerY);
            await page.mouse.down();
            await page.mouse.move(centerX + 500, centerY + 500, { steps: 6 });
            await page.mouse.up();
            await page.waitForTimeout(150);

            const pannedState = await inspectTourState(page);
            const maxX = Math.max(0, (pannedState.flatMetrics.renderedWidth - pannedState.flatMetrics.stageWidth) / 2);
            const maxY = Math.max(0, (pannedState.flatMetrics.renderedHeight - pannedState.flatMetrics.stageHeight) / 2);
            assert.ok(
                Math.abs(pannedState.flatMetrics.tx) <= maxX + 3,
                `Pan X (${pannedState.flatMetrics.tx}) melebihi batas clamp (${maxX})`
            );
            assert.ok(
                Math.abs(pannedState.flatMetrics.ty) <= maxY + 3,
                `Pan Y (${pannedState.flatMetrics.ty}) melebihi batas clamp (${maxY})`
            );

            // Uji Zoom Out & Reset
            await zoomOutBtn.click();
            await page.waitForTimeout(250);
            const afterZoomOut = await inspectTourState(page);
            assert.ok(afterZoomOut.flatMetrics.scaleX < zoomedState.flatMetrics.scaleX + 0.3);

            await resetBtn.click();
            await page.waitForTimeout(300);
            const resetState = await inspectTourState(page);
            assert.ok(Math.abs(resetState.flatMetrics.scaleX - 1) <= 0.01, `Reset harus mengembalikan scale ke 1, aktual: ${resetState.flatMetrics.scaleX}`);
            assert.ok(Math.abs(resetState.flatMetrics.tx) <= 1 && Math.abs(resetState.flatMetrics.ty) <= 1, 'Reset harus mengembalikan posisi pan ke (0, 0)');

            // Uji Denah toggle
            const denahBtn = tourSection.getByRole('button', { name: /^Denah$/i }).first();
            const denahHeading = tourSection.getByText(/DENAH LANTAI/i).first();
            assert.equal(await denahHeading.isVisible(), true, 'Overlay Denah awalnya terlihat di desktop');
            await denahBtn.click();
            assert.equal(await denahHeading.isVisible(), false, 'Klik Denah harus menyembunyikan overlay Denah');
            await denahBtn.click();
            assert.equal(await denahHeading.isVisible(), true, 'Klik Denah lagi harus menampilkan overlay Denah');

            // Uji Layar Penuh + ResizeObserver re-clamp
            await zoomInBtn.click();
            await zoomInBtn.click();
            await page.waitForTimeout(250);
            const fsBtn = tourSection.getByRole('button', { name: /Layar Penuh/i }).first();
            await fsBtn.click();
            await page.waitForTimeout(350);

            // Simulasikan resize viewport saat fullscreen / zoomed untuk memicu ResizeObserver re-clamp
            await page.setViewportSize({ width: 1100, height: 760 });
            await page.waitForTimeout(300);
            const fsState = await inspectTourState(page);
            assert.ok(
                Math.abs(fsState.flatMetrics.renderedRatio - expectedRatio) <= 0.02,
                'Rasio gambar saat Layar Penuh / resize harus tetap proporsional 16:9'
            );

            const closeFsBtn = page.getByRole('button', { name: /^Tutup$/i }).first();
            await closeFsBtn.click();
            await page.setViewportSize(config.VIEWPORTS.desktop);
            await page.waitForTimeout(250);
        });
    });

    it('Skenario A2 [Mobile 390x844]: /hunian/type-ghania merender mode datar proporsional tanpa pemotongan dan hotspot tetap di dalam frame', async () => {
        await withTourPage(
            async (page) => {
                const res = await browserHelpers.gotoAndWait(page, '/hunian/type-ghania', 'networkidle');
                assert.equal(res.status(), 200, '/hunian/type-ghania harus merespons HTTP 200');

                const tourSection = page.locator('#cluster-tour-360');
                await tourSection.waitFor({ state: 'visible' });
                await tourSection.scrollIntoViewIfNeeded();

                const flatImg = tourSection.locator('img[src*="ghania-01-fasad.jpg"]').first();
                await flatImg.waitFor({ state: 'visible', timeout: 15000 });
                await page.waitForFunction(() => {
                    const img = document.querySelector('#cluster-tour-360 img[src*="ghania-01-fasad.jpg"]');
                    return Boolean(img && img.complete && img.naturalWidth === 1920);
                });

                const state = await inspectTourState(page, 'ghania-01-fasad.jpg');
                assert.equal(state.hasActiveCanvas, false, 'Canvas WebGL tidak boleh aktif di mobile untuk TYPE GHANIA');
                assert.equal(state.flatMetrics.naturalWidth, 1920);
                assert.equal(state.flatMetrics.naturalHeight, 1080);

                const expectedRatio = 1920 / 1080;
                assert.ok(
                    Math.abs(state.flatMetrics.renderedRatio - expectedRatio) <= 0.02,
                    `Rasio mobile (${state.flatMetrics.renderedRatio.toFixed(4)}) harus cocok 16:9 (${expectedRatio.toFixed(4)} ± 0.02)`
                );
                assert.ok(Math.abs(state.flatMetrics.scaleX - 1) <= 0.01, 'Scale awal mobile harus 1.0');
                assert.ok(
                    state.flatMetrics.renderedWidth <= 390,
                    `Lebar ter-render (${state.flatMetrics.renderedWidth}) tidak boleh melampaui viewport 390px`
                );

                // Klik hotspot di mobile -> berpindah ke ruangan ke-2
                const hotspotBtn = tourSection.getByRole('button', { name: 'Maju ke Carport & Teras Depan' }).first();
                await hotspotBtn.waitFor({ state: 'visible' });
                const hsBox = await hotspotBtn.boundingBox();
                assert.ok(hsBox);
                const cx = hsBox.x + hsBox.width / 2;
                const cy = hsBox.y + hsBox.height / 2;
                assert.ok(
                    cx >= state.flatMetrics.left &&
                        cx <= state.flatMetrics.right &&
                        cy >= state.flatMetrics.top &&
                        cy <= state.flatMetrics.bottom,
                    'Hotspot di mobile harus berada di dalam bounding rect <img>'
                );

                await hotspotBtn.click();
                await tourSection.locator('img[src*="ghania-02-carport.jpg"]').first().waitFor({ state: 'visible' });
            },
            { mobile: true }
        );
    });

    // -----------------------------------------------------------------------
    // SKENARIO B: Unggahan/Pemilihan Foto Non-360° Baru di Admin Tanpa Set Mode Manual
    // -----------------------------------------------------------------------
    it('Skenario B1: Unggah foto 16:9 baru di Admin dengan Mode Tampilan Otomatis (null), klik PanoramaHotspotPicker, tidak tertimpa saat edit ulang, dan UI publik otomatis mode datar tanpa flash 360°', async () => {
        const runId = isolationHelpers.createRunId();
        const cleanup = new isolationHelpers.CleanupStack();
        const { token } = await apiHelpers.loginAdmin();

        const testClusterSlug = `klaster-uji-tour-${runId}`;
        const testUnitName = `UNIT UJI NON360 ${runId}`;

        try {
            // 1. Buat klaster + unit sementara via API untuk isolasi total dari data seeded
            const clusterRes = await apiHelpers.createResource('/api/v1/admin/clusters', token, {
                name: `Klaster Uji Tour ${runId}`,
                slug: testClusterSlug,
                tagline: 'Klaster uji sementara E2E',
                description: 'Pengujian black-box deteksi otomatis tur virtual.',
                architectural_style: 'Kontemporer Tropis 2 Lantai',
                location_zone: 'Mangunsari, Sidomukti — Salatiga',
                starting_price: 950000000,
                total_units: 1,
                available_units: 1,
                status: 'available',
                cover_image: '/assets/production/type-ghania.jpg',
                siteplan_zone_code: `ZONA-UJI-${runId}`,
                is_featured: false,
                is_published: true,
            });
            assert.equal(clusterRes.status, 201, `Gagal buat klaster uji: ${clusterRes.text}`);
            const clusterId = clusterRes.json?.data?.id;
            cleanup.push(() => apiHelpers.deleteResource(`/api/v1/admin/clusters/${clusterId}`, token), 'hapus klaster uji');

            const unitRes = await apiHelpers.createResource('/api/v1/admin/unit-types', token, {
                cluster_id: clusterId,
                name: testUnitName,
                type_label: 'Tipe Uji 16:9',
                price: 950000000,
                land_area_sqm: 72,
                building_area_sqm: 90,
                floors: 2,
                bedrooms: 3,
                bathrooms: 2,
                carports: 1,
                status: 'available',
                is_featured: false,
                is_published: true,
                tour_rooms: [
                    {
                        id: `room-uji-1-${runId}`,
                        name: 'Ruang Fasad Uji',
                        description: 'Pengujian unggah gambar datar otomatis',
                        initial_yaw: 0,
                        panorama_image: '/assets/panoramas/real/pano-real-teras.jpg',
                        view_mode: null,
                        floor_level: 1,
                        floor_label: 'Lantai 1',
                        zone: 'outdoor',
                        floorplan_x: 30,
                        floorplan_y: 70,
                        hotspots: [
                            {
                                id: `hs-uji-1-${runId}`,
                                label: 'Target Titik Uji',
                                target_room_id: `room-uji-2-${runId}`,
                                yaw: 0,
                                pitch: 0,
                                kind: 'walk',
                            },
                        ],
                    },
                    {
                        id: `room-uji-2-${runId}`,
                        name: 'Ruang Kedua Uji',
                        description: 'Tujuan hotspot uji',
                        initial_yaw: 0,
                        panorama_image: '/assets/production/ghania-tour/ghania-02-carport.jpg',
                        view_mode: null,
                        floor_level: 1,
                        floor_label: 'Lantai 1',
                        zone: 'indoor',
                        floorplan_x: 60,
                        floorplan_y: 45,
                        hotspots: [],
                    },
                ],
            });
            assert.equal(unitRes.status, 201, `Gagal buat unit uji: ${unitRes.text}`);
            const unitId = unitRes.json?.data?.id;
            cleanup.push(() => apiHelpers.deleteResource(`/api/v1/admin/unit-types/${unitId}`, token), 'hapus unit uji');

            let uploadedUrl = '';
            const targetClickX = 68;
            const targetClickY = 62;

            // 2. Login Admin UI -> Edit unit -> Tab Tur Virtual 360° -> Unggah foto 16:9 (1280x720) tanpa set mode manual
            await withTourPage(async (page) => {
                await browserHelpers.loginAdminUi(page);
                await browserHelpers.gotoAndWait(page, '/admin/units', 'networkidle');

                const unitRow = page.locator('tr').filter({ hasText: testUnitName }).first();
                await unitRow.waitFor({ state: 'visible' });
                await unitRow.getByRole('button', { name: /^Edit$/i }).click();

                await page.getByRole('button', { name: /Tur Virtual 360°/i }).click();

                // Pastikan ruangan pertama terbuka (expand jika perlu)
                const uploadInput = page.locator('input[type="file"]').first();
                if ((await uploadInput.count()) === 0) {
                    await page.getByText('Ruang Fasad Uji').first().click();
                }

                // Verifikasi dropdown Mode Tampilan awal berada pada Otomatis ("")
                const modeSelect = page.locator('select').filter({
                    has: page.locator('option', { hasText: /Otomatis/i }),
                }).first();
                await modeSelect.waitFor({ state: 'visible' });
                assert.equal(await modeSelect.inputValue(), '', 'Dropdown Mode Tampilan awal harus Otomatis (nilai kosong/null)');

                // Unggah PNG 16:9 (1280x720)
                const png16x9 = fixtureHelpers.createValidPngBuffer(1280, 720);
                const uploadPromise = page.waitForResponse(
                    (r) => r.url().includes('/api/v1/admin/media/upload') && r.request().method() === 'POST'
                );
                await page.locator('input[type="file"]').first().setInputFiles({
                    name: `fasad-uji-16x9-${runId}.png`,
                    mimeType: 'image/png',
                    buffer: png16x9,
                });
                const upRes = await uploadPromise;
                assert.equal(upRes.status(), 201, 'Upload foto 16:9 harus mengembalikan HTTP 201');
                const upJson = await upRes.json();
                uploadedUrl = upJson.url;
                if (upJson.path) {
                    const diskPath = path.join(ROOT_DIR, 'storage', 'app', 'public', upJson.path);
                    cleanup.push(() => fs.rmSync(diskPath, { force: true }), 'hapus file upload uji 16:9');
                }

                // Tunggu PanoramaHotspotPicker memuat gambar baru & ukur rasio proporsionalnya
                const pickerImg = page.locator(`[data-picker-mode] img[src*="${uploadedUrl}"]`).first();
                await pickerImg.waitFor({ state: 'visible', timeout: 10000 });
                await page.waitForFunction((u) => {
                    const el = document.querySelector(`[data-picker-mode] img[src*="${u}"]`);
                    return Boolean(el && el.complete && el.naturalWidth === 1280 && el.naturalHeight === 720);
                }, uploadedUrl);

                const pickerBox = await pickerImg.boundingBox();
                assert.ok(pickerBox && pickerBox.height > 0);
                const pickerRatio = pickerBox.width / pickerBox.height;
                assert.ok(
                    Math.abs(pickerRatio - 16 / 9) <= 0.02,
                    `PanoramaHotspotPicker harus menampilkan rasio proporsional 16:9 (~1.7778), bukan 2:1. Aktual: ${pickerRatio.toFixed(4)}`
                );

                // Klik baris hotspot agar aktif lalu scroll picker ke viewport dan ukur ulang boundingBox sebelum klik
                await page.locator('input[value="Target Titik Uji"]').first().click();
                await pickerImg.scrollIntoViewIfNeeded();
                const activePickerBox = await pickerImg.boundingBox();
                assert.ok(activePickerBox && activePickerBox.height > 0);
                const clickX = activePickerBox.x + (activePickerBox.width * targetClickX) / 100;
                const clickY = activePickerBox.y + (activePickerBox.height * targetClickY) / 100;
                await page.mouse.click(clickX, clickY);

                // Verifikasi koordinat yaw, pitch, x, y diperbarui di UI / payload simpan
                const putPromise = page.waitForResponse(
                    (r) => r.url().includes(`/api/v1/admin/unit-types/${unitId}`) && r.request().method() === 'PUT'
                );
                await page.getByRole('button', { name: /Simpan Unit/i }).click();
                const putRes = await putPromise;
                assert.equal(putRes.status(), 200, 'Simpan unit uji harus mengembalikan HTTP 200');
                const savedUnit = (await putRes.json())?.data;
                const savedRoom1 = savedUnit?.tour_rooms?.[0];
                const savedHs = savedRoom1?.hotspots?.[0];
                assert.ok(savedHs, 'Hotspot harus tersimpan pada ruangan pertama');
                assert.ok(
                    savedHs.x != null && Math.abs(Number(savedHs.x) - targetClickX) <= 2,
                    `Koordinat x tersimpan (${savedHs.x}) harus mendekati ${targetClickX}%`
                );
                assert.ok(
                    savedHs.y != null && Math.abs(Number(savedHs.y) - targetClickY) <= 2,
                    `Koordinat y tersimpan (${savedHs.y}) harus mendekati ${targetClickY}%`
                );

                // Buka ulang modal edit dan pastikan onImageMetaDetected TIDAK menimpa view_mode tersimpan
                await page.reload({ waitUntil: 'networkidle' });
                const unitRow2 = page.locator('tr').filter({ hasText: testUnitName }).first();
                await unitRow2.waitFor({ state: 'visible' });
                await unitRow2.getByRole('button', { name: /^Edit$/i }).click();
                await page.getByRole('button', { name: /Tur Virtual 360°/i }).click();

                const modeSelectReload = page.locator('select').filter({
                    has: page.locator('option', { hasText: /Otomatis/i }),
                }).first();
                if ((await modeSelectReload.count()) === 0) {
                    await page.getByText('Ruang Fasad Uji').first().click();
                }
                await modeSelectReload.waitFor({ state: 'visible' });
                // Tunggu sejenak agar onImageMetaDetected selesai dijalankan
                await page.waitForTimeout(350);
                assert.equal(
                    await modeSelectReload.inputValue(),
                    '',
                    'Membuka ulang modal edit TIDAK boleh menimpa dropdown view_mode tersimpan (harus tetap Otomatis)'
                );
            });

            // 3. Buka halaman publik unit uji -> verifikasi otomatis mode datar TANPA flash bola 360° + hotspot posisi sama (±2%)
            await withTourPage(
                async (page) => {
                    const res = await browserHelpers.gotoAndWait(page, `/hunian/${testClusterSlug}`, 'networkidle');
                    assert.equal(res.status(), 200, `Halaman publik /hunian/${testClusterSlug} harus 200`);

                    const tourSection = page.locator('#cluster-tour-360');
                    await tourSection.waitFor({ state: 'visible' });
                    await tourSection.scrollIntoViewIfNeeded();

                    const pubImg = tourSection.locator(`img[src*="${uploadedUrl}"]`).first();
                    await pubImg.waitFor({ state: 'visible', timeout: 15000 });
                    await page.waitForFunction((u) => {
                        const el = document.querySelector(`#cluster-tour-360 img[src*="${u}"]`);
                        return Boolean(el && el.complete && el.naturalWidth === 1280);
                    }, uploadedUrl);

                    // Pastikan tidak ada flash bola 360° selama probing/loading
                    const canvasFlashed = await page.evaluate(() => Boolean(window.__e2eCanvasFlashed));
                    assert.equal(canvasFlashed, false, 'Canvas WebGL 360° TIDAK boleh berkedip/flash saat memuat foto non-360° berstatus view_mode=null');

                    const pubState = await inspectTourState(page, uploadedUrl);
                    assert.equal(pubState.hasActiveCanvas, false, 'Canvas 360° harus tersembunyi pada UI publik foto non-360°');
                    assert.ok(
                        Math.abs(pubState.flatMetrics.renderedRatio - 16 / 9) <= 0.02,
                        `Rasio publik (${pubState.flatMetrics.renderedRatio.toFixed(4)}) harus proporsional 16:9`
                    );
                    assert.ok(Math.abs(pubState.flatMetrics.scaleX - 1) <= 0.01, 'Scale publik harus 1.0');

                    // Cek koordinat persentase hotspot relatif terhadap frame <img> publik (±2% dari Admin)
                    const hsBtn = tourSection.getByRole('button', { name: 'Target Titik Uji' }).first();
                    await hsBtn.waitFor({ state: 'visible' });
                    const hsBox = await hsBtn.boundingBox();
                    assert.ok(hsBox);
                    const actualPctX = ((hsBox.x + hsBox.width / 2 - pubState.flatMetrics.left) / pubState.flatMetrics.renderedWidth) * 100;
                    const actualPctY = ((hsBox.y + hsBox.height / 2 - pubState.flatMetrics.top) / pubState.flatMetrics.renderedHeight) * 100;
                    assert.ok(
                        Math.abs(actualPctX - targetClickX) <= 2,
                        `Posisi X hotspot publik (${actualPctX.toFixed(2)}%) harus cocok dengan Admin (${targetClickX}% ± 2%)`
                    );
                    assert.ok(
                        Math.abs(actualPctY - targetClickY) <= 2,
                        `Posisi Y hotspot publik (${actualPctY.toFixed(2)}%) harus cocok dengan Admin (${targetClickY}% ± 2%)`
                    );
                },
                {
                    initScript: () => {
                        window.__e2eCanvasFlashed = false;
                        const checkCanvas = () => {
                            const canvases = document.querySelectorAll('#cluster-tour-360 canvas');
                            for (const c of canvases) {
                                const parent = c.parentElement;
                                const op = parent ? Number(window.getComputedStyle(parent).opacity) : 0;
                                const rect = c.getBoundingClientRect();
                                if (rect.width > 50 && rect.height > 50 && op > 0.05) {
                                    window.__e2eCanvasFlashed = true;
                                }
                            }
                        };
                        const obs = new MutationObserver(checkCanvas);
                        window.addEventListener('DOMContentLoaded', () => {
                            obs.observe(document.body, {
                                attributes: true,
                                childList: true,
                                subtree: true,
                                attributeFilter: ['class', 'style'],
                            });
                        });
                    },
                }
            );
        } finally {
            await cleanup.runAll();
        }
    });

    it('Skenario B2: Variasi rasio Portrait (720x808) dan 4:3 (800x600) dengan view_mode otomatis (null) tampil proporsional di Admin Picker & UI Publik', async () => {
        const runId = isolationHelpers.createRunId();
        const cleanup = new isolationHelpers.CleanupStack();
        const { token } = await apiHelpers.loginAdmin();

        const testClusterSlug = `klaster-rasio-${runId}`;
        const testUnitName = `UNIT RASIO VARIASI ${runId}`;

        try {
            // Unggah PNG 4:3 (800x600) via API untuk variasi rasio 4:3
            const png4x3 = fixtureHelpers.createValidPngBuffer(800, 600);
            const up4x3 = await apiHelpers.uploadMedia(token, png4x3, `uji-4x3-${runId}.png`, 'image/png');
            assert.equal(up4x3.status, 201);
            const url4x3 = up4x3.json.url;
            if (up4x3.json.path) {
                const diskPath = path.join(ROOT_DIR, 'storage', 'app', 'public', up4x3.json.path);
                cleanup.push(() => fs.rmSync(diskPath, { force: true }), 'hapus file upload 4:3');
            }

            const clusterRes = await apiHelpers.createResource('/api/v1/admin/clusters', token, {
                name: `Klaster Rasio ${runId}`,
                slug: testClusterSlug,
                tagline: 'Klaster uji rasio portrait dan 4:3',
                description: 'Klaster pengujian rasio portrait dan 4:3.',
                architectural_style: 'Kontemporer Tropis 1 Lantai',
                location_zone: 'Mangunsari, Sidomukti — Salatiga',
                starting_price: 900000000,
                total_units: 1,
                available_units: 1,
                status: 'available',
                cover_image: '/assets/production/type-ghania.jpg',
                siteplan_zone_code: `ZONA-RASIO-${runId}`,
                is_featured: false,
                is_published: true,
            });
            assert.equal(clusterRes.status, 201);
            const clusterId = clusterRes.json.data.id;
            cleanup.push(() => apiHelpers.deleteResource(`/api/v1/admin/clusters/${clusterId}`, token), 'hapus klaster rasio');

            const portraitUrl = '/assets/production/type-ghania.jpg'; // 720x808
            const unitRes = await apiHelpers.createResource('/api/v1/admin/unit-types', token, {
                cluster_id: clusterId,
                name: testUnitName,
                type_label: 'Tipe Variasi Rasio',
                price: 900000000,
                land_area_sqm: 70,
                building_area_sqm: 90,
                floors: 1,
                bedrooms: 2,
                bathrooms: 2,
                carports: 1,
                status: 'available',
                is_featured: false,
                is_published: true,
                tour_rooms: [
                    {
                        id: `room-portrait-${runId}`,
                        name: 'Ruang Portrait',
                        description: 'Foto portrait 720x808',
                        initial_yaw: 0,
                        panorama_image: portraitUrl,
                        view_mode: null,
                        floor_level: 1,
                        floor_label: 'Lantai 1',
                        zone: 'outdoor',
                        floorplan_x: 35,
                        floorplan_y: 65,
                        hotspots: [
                            {
                                id: `hs-port-to-43-${runId}`,
                                label: 'Ke Ruang 4:3',
                                target_room_id: `room-4x3-${runId}`,
                                yaw: 0,
                                pitch: 0,
                                x: 50,
                                y: 50,
                                kind: 'walk',
                            },
                        ],
                    },
                    {
                        id: `room-4x3-${runId}`,
                        name: 'Ruang 4:3',
                        description: 'Foto 4:3 800x600',
                        initial_yaw: 0,
                        panorama_image: url4x3,
                        view_mode: null,
                        floor_level: 1,
                        floor_label: 'Lantai 1',
                        zone: 'indoor',
                        floorplan_x: 65,
                        floorplan_y: 40,
                        hotspots: [],
                    },
                ],
            });
            assert.equal(unitRes.status, 201);
            const unitId = unitRes.json.data.id;
            cleanup.push(() => apiHelpers.deleteResource(`/api/v1/admin/unit-types/${unitId}`, token), 'hapus unit rasio');

            // 1. Cek Admin PanoramaHotspotPicker untuk gambar portrait (720/808 = 0.8911)
            await withTourPage(async (page) => {
                await browserHelpers.loginAdminUi(page);
                await browserHelpers.gotoAndWait(page, '/admin/units', 'networkidle');

                const row = page.locator('tr').filter({ hasText: testUnitName }).first();
                await row.waitFor({ state: 'visible' });
                await row.getByRole('button', { name: /^Edit$/i }).click();
                await page.getByRole('button', { name: /Tur Virtual 360°/i }).click();

                const pickerImg = page.locator(`[data-picker-mode] img[src*="${portraitUrl}"]`).first();
                if ((await pickerImg.count()) === 0) {
                    await page.getByText('Ruang Portrait').first().click();
                }
                await pickerImg.waitFor({ state: 'visible', timeout: 10000 });
                await page.waitForFunction((u) => {
                    const el = document.querySelector(`[data-picker-mode] img[src*="${u}"]`);
                    return Boolean(el && el.complete && el.naturalWidth === 720);
                }, portraitUrl);

                const box = await pickerImg.boundingBox();
                assert.ok(box && box.height > 0);
                const actualRatio = box.width / box.height;
                const expectedPortraitRatio = 720 / 808;
                assert.ok(
                    Math.abs(actualRatio - expectedPortraitRatio) <= 0.02,
                    `Picker portrait harus berasio ${expectedPortraitRatio.toFixed(4)} ± 0.02, aktual: ${actualRatio.toFixed(4)}`
                );
            });

            // 2. Cek UI Publik untuk Portrait (720x808) lalu pindah ke Ruang 4:3 (800x600)
            await withTourPage(async (page) => {
                await browserHelpers.gotoAndWait(page, `/hunian/${testClusterSlug}`, 'networkidle');
                const tourSection = page.locator('#cluster-tour-360');
                await tourSection.waitFor({ state: 'visible' });

                const portraitImg = tourSection.locator(`img[src*="${portraitUrl}"]`).first();
                await portraitImg.waitFor({ state: 'visible', timeout: 15000 });
                await page.waitForFunction((u) => {
                    const el = document.querySelector(`#cluster-tour-360 img[src*="${u}"]`);
                    return Boolean(el && el.complete && el.naturalWidth === 720);
                }, portraitUrl);

                const portState = await inspectTourState(page, portraitUrl);
                assert.equal(portState.hasActiveCanvas, false);
                assert.ok(
                    Math.abs(portState.flatMetrics.renderedRatio - 720 / 808) <= 0.02,
                    `Rasio portrait publik (${portState.flatMetrics.renderedRatio.toFixed(4)}) harus cocok 720/808 (${(720 / 808).toFixed(4)})`
                );
                assert.ok(Math.abs(portState.flatMetrics.scaleX - 1) <= 0.01);

                // Klik hotspot menuju Ruang 4:3
                await tourSection.getByRole('button', { name: 'Ke Ruang 4:3' }).first().click();
                const img4x3 = tourSection.locator(`img[src*="${url4x3}"]`).first();
                await img4x3.waitFor({ state: 'visible', timeout: 15000 });
                await page.waitForFunction((u) => {
                    const el = document.querySelector(`#cluster-tour-360 img[src*="${u}"]`);
                    return Boolean(el && el.complete && el.naturalWidth === 800);
                }, url4x3);

                const state4x3 = await inspectTourState(page, url4x3);
                assert.equal(state4x3.hasActiveCanvas, false);
                assert.ok(
                    Math.abs(state4x3.flatMetrics.renderedRatio - 4 / 3) <= 0.02,
                    `Rasio 4:3 publik (${state4x3.flatMetrics.renderedRatio.toFixed(4)}) harus cocok 1.3333`
                );
                assert.ok(Math.abs(state4x3.flatMetrics.scaleX - 1) <= 0.01);
            });
        } finally {
            await cleanup.runAll();
        }
    });

    // -----------------------------------------------------------------------
    // SKENARIO C: Preservasi Panorama 360° TYPE TANAKA & Perpindahan Unit
    // -----------------------------------------------------------------------
    it('Skenario C1: TYPE TANAKA di / dan /hunian/type-tanaka terbuka otomatis mode 360° View, canvas WebGL non-blank, Kompas & Putar tampil, dan hotspot lantai berfungsi', async () => {
        // 1. Cek di Beranda /
        await withTourPage(async (page) => {
            await browserHelpers.gotoAndWait(page, '/', 'networkidle');
            const tourSection = page.locator('#tur-360');
            await tourSection.scrollIntoViewIfNeeded();

            const tanakaTab = tourSection.getByRole('button', { name: /TYPE TANAKA/i }).first();
            await tanakaTab.click();

            // Pastikan tekstur panorama 360° selesai dimuat & canvas aktif
            await page.waitForFunction(() => {
                const sec = document.querySelector('#tur-360');
                const canvas = sec?.querySelector('canvas');
                const txt = sec?.textContent || '';
                return Boolean(canvas && canvas.width > 0 && !/Menyiapkan panorama 4K/i.test(txt));
            }, null, { timeout: 20000 });
            await page.waitForTimeout(300);

            const state = await inspectTourState(page);
            assert.equal(state.hasActiveCanvas, true, 'TYPE TANAKA harus mengaktifkan <canvas> WebGL 360°');
            assert.equal(state.flatMetrics, null, 'Mode datar <img> tidak boleh tampil untuk TYPE TANAKA 360°');

            const canvasLocator = tourSection.locator('canvas').first();
            await assertCanvasNonBlank(canvasLocator);

            // Kompas & tombol Putar tampil
            await tourSection.getByText(/0°\s*[UTBS]/i).first().waitFor({ state: 'visible' });
            await tourSection.getByRole('button', { name: /Putar/i }).first().waitFor({ state: 'visible' });

            // Klik hotspot lantai -> transisi ke ruangan berikutnya (Depan Pintu Utama)
            const hsBtn = tourSection.locator('button[aria-label="Maju ke Depan Pintu Utama"]').first();
            await hsBtn.waitFor({ state: 'visible', timeout: 10000 });
            await hsBtn.click();

            await page.waitForFunction(() => {
                const txt = document.querySelector('#tur-360')?.textContent || '';
                return /Depan Pintu Utama/i.test(txt);
            }, null, { timeout: 15000 });
        });

        // 2. Cek di /hunian/type-tanaka
        await withTourPage(async (page) => {
            const res = await browserHelpers.gotoAndWait(page, '/hunian/type-tanaka', 'networkidle');
            assert.equal(res.status(), 200);

            const tourSection = page.locator('#cluster-tour-360');
            await tourSection.waitFor({ state: 'visible' });
            await tourSection.scrollIntoViewIfNeeded();

            await page.waitForFunction(() => {
                const sec = document.querySelector('#cluster-tour-360');
                const canvas = sec?.querySelector('canvas');
                const txt = sec?.textContent || '';
                return Boolean(canvas && canvas.width > 0 && !/Menyiapkan panorama 4K/i.test(txt));
            }, null, { timeout: 20000 });
            await page.waitForTimeout(300);

            const state = await inspectTourState(page);
            assert.equal(state.hasActiveCanvas, true, '/hunian/type-tanaka harus aktif di mode 360° WebGL');
            await assertCanvasNonBlank(tourSection.locator('canvas').first());
        });
    });

    it('Skenario C2: Perpindahan antar-unit (TYPE TANAKA -> TYPE GHANIA -> TYPE RAFANDRA dan langsung TYPE TANAKA -> TYPE RAFANDRA) mereset activeRoomId ke ruangan ke-1 & initial_yaw', async () => {
        await withTourPage(async (page) => {
            await browserHelpers.gotoAndWait(page, '/', 'networkidle');
            const tourSection = page.locator('#tur-360');
            await tourSection.scrollIntoViewIfNeeded();

            // Mulai dari TYPE TANAKA, pindah ke ruangan ke-3 (Ruang Tamu & Area Tangga, initial_yaw = 10)
            await tourSection.getByRole('button', { name: /TYPE TANAKA/i }).first().click();
            await page.waitForTimeout(350);
            const room3Pill = tourSection.getByRole('button', { name: /03\.\s*Ruang Tamu/i }).first();
            await room3Pill.click();
            await page.waitForFunction(() => /03/.test(document.querySelector('#tur-360')?.textContent || ''));

            // Pindah ke TYPE GHANIA -> harus reset ke ruangan ke-1 Ghania (Fasad Depan Unit Ghania No. 26) dalam mode datar
            await tourSection.getByRole('button', { name: /TYPE GHANIA/i }).first().click();
            await tourSection.locator('img[src*="ghania-01-fasad.jpg"]').first().waitFor({ state: 'visible', timeout: 15000 });
            const ghaniaText = await tourSection.innerText();
            assert.match(ghaniaText, /Lantai 1\s*·\s*01/i, 'Pindah ke TYPE GHANIA harus reset ke ruangan 01');
            assert.match(ghaniaText, /Fasad Depan Unit Ghania/i);

            // Pindah ke TYPE RAFANDRA -> harus reset ke ruangan ke-1 (01. Teras & Carport Depan), mode 360° aktif, kompas 0°
            await tourSection.getByRole('button', { name: /TYPE RAFANDRA/i }).first().click();
            await page.waitForFunction(() => {
                const sec = document.querySelector('#tur-360');
                const txt = sec?.textContent || '';
                const canvas = sec?.querySelector('canvas');
                const parentOp = canvas?.parentElement ? Number(window.getComputedStyle(canvas.parentElement).opacity) : 0;
                return /Lantai 1\s*·\s*01/.test(txt) && /Teras\s*&\s*Carport\s*Depan/i.test(txt) && parentOp > 0.5;
            }, null, { timeout: 15000 });

            const rafText = await tourSection.innerText();
            assert.match(rafText, /0°\s*U/i, 'Kompas harus reset ke initial_yaw 0° saat berpindah ke TYPE RAFANDRA');

            // Sekarang di TYPE RAFANDRA pindah ke ruangan ke-2 (room-pintu yang ID-nya sama dengan TYPE TANAKA)
            const rafRoom2 = tourSection.getByRole('button', { name: /02\.\s*Depan Pintu Utama/i }).first();
            await rafRoom2.click();
            await page.waitForFunction(() => /Lantai 1\s*·\s*02/.test(document.querySelector('#tur-360')?.textContent || ''));

            // Pindah langsung dari TYPE RAFANDRA (room-pintu) ke TYPE TANAKA (juga punya room-pintu!) -> wajib reset ke 01!
            await tourSection.getByRole('button', { name: /TYPE TANAKA/i }).first().click();
            await page.waitForFunction(() => {
                const txt = document.querySelector('#tur-360')?.textContent || '';
                return /Lantai 1\s*·\s*01/.test(txt) && /Teras\s*&\s*Carport\s*Depan/i.test(txt);
            }, null, { timeout: 15000 });

            const tanakaResetText = await tourSection.innerText();
            assert.match(tanakaResetText, /0°\s*U/i, 'Kompas TYPE TANAKA harus reset ke initial_yaw 0° saat pindah dari unit dengan room ID identik');
        });
    });
});
