/**
 * Pengujian Acceptance & Regression E2E (Black-Box) — Rendering Tur Virtual (M3 / SPEC.md §4.2)
 *
 * Menjalankan Chromium headless via `playwright-core` terhadap server Laravel lokal (`php artisan serve`)
 * untuk memverifikasi lintas perangkat Desktop (1440×900) dan Mobile (390×844):
 *   - Skenario A: TYPE GHANIA 16:9 otomatis mode `curved` (Panorama 3D), canvas WebGL non-blank,
 *                 toggle `Foto Proporsional` (16:9 eksak + zoom/pan/clamp/denah/fullscreen), hotspot & Lt. 2
 *   - Skenario B: Sampel nyata 1520×336 (4.52:1) & override legacy `equirectangular` -> auto-route/lock `curved`,
 *                 Admin picker tanpa crop 2:1, sinkronisasi koordinat hotspot, label kolom & panduan narasi
 *                 Bahasa Indonesia, serta viewer publik bebas flash 360°, pan horizontal terbatas (tanpa seam),
 *                 dan proporsi vertikal alami
 *   - Skenario B2: Variasi rasio Portrait (720×808 -> `flat`, termasuk transisi dari 360° tanpa glide)
 *                  dan 4:3 (800×600 -> `curved`)
 *   - Skenario C: Preservasi 360° penuh TYPE TANAKA & TYPE RAFANDRA (4096×2048), kompas 0° U, transisi glide,
 *                 dan reset antar-unit akurat
 *   - Skenario D: Kebersihan runtime (0 pageerror, 0 console.error, 0 HTTP >= 400, 0 passive listener warning)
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

const REAL_PANORAMIC_STRIP_PATH =
    'C:/Users/asus/.gemini/antigravity/brain/d2203bb7-8f69-4fb8-953d-1ecc98f377eb/.user_uploaded/media_1796632891257_f30fba18.jpg';
const SCREENSHOT_DIR = process.env.E2E_SCREENSHOT_DIR
    ? path.resolve(process.env.E2E_SCREENSHOT_DIR)
    : null;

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

    if (SCREENSHOT_DIR) {
        fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
    }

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
// Helper Kolektor Runtime & Screenshot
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
    /ERR_CONNECTION_CLOSED|ERR_CONNECTION_RESET|ERR_NAME_NOT_RESOLVED|ERR_TIMED_OUT|ERR_NETWORK_CHANGED/;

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

async function maybeSaveScreenshot(locatorOrPage, filename) {
    if (!SCREENSHOT_DIR) return;
    await locatorOrPage.screenshot({ path: path.join(SCREENSHOT_DIR, filename) });
}

// ---------------------------------------------------------------------------
// Helper Inspeksi DOM & Interaksi Tur Virtual
// ---------------------------------------------------------------------------

/**
 * Mengambil snapshot lengkap kondisi mode datar / curved / 360° pada VirtualTour360.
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
                hasCurvedToggleButton: false,
                hasProportionalButton: false,
                compassText: '',
                hudMode: null,
            };
        }

        const imgs = Array.from(root.querySelectorAll('img')).filter((img) => {
            const src = img.getAttribute('src') || '';
            const alt = (img.getAttribute('alt') || '').toLowerCase();
            if (alt.startsWith('denah')) return false;
            if (srcFrag) return src.includes(srcFrag);
            const rect = img.getBoundingClientRect();
            return img.hasAttribute('data-url') || (rect.width > 120 && rect.height > 120);
        });

        const visibleFlatImg =
            imgs.find((img) => {
                const cs = window.getComputedStyle(img);
                const r = img.getBoundingClientRect();
                return (
                    cs.display !== 'none' &&
                    cs.visibility !== 'hidden' &&
                    cs.opacity !== '0' &&
                    r.width > 150 &&
                    r.height > 150
                );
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
                left: rect.left,
                top: rect.top,
                right: rect.right,
                bottom: rect.bottom,
                parentOpacity: pcs ? pcs.opacity : '1',
                parentPointerEvents: pcs ? pcs.pointerEvents : 'auto',
                canvasOpacity: ccs.opacity,
                visible:
                    rect.width > 0 &&
                    rect.height > 0 &&
                    (pcs ? Number(pcs.opacity) > 0 : true) &&
                    Number(ccs.opacity) > 0,
            };
        });

        const buttons = Array.from(root.querySelectorAll('button'));
        const view360Btns = buttons.filter((b) => /360°\s*View/i.test(b.textContent || ''));
        const activeOrEnabled360Btn = view360Btns.some((b) => {
            const cs = window.getComputedStyle(b);
            return cs.display !== 'none' && cs.visibility !== 'hidden' && !b.disabled;
        });
        const curvedBtns = buttons.filter((b) => /Panorama\s*3D/i.test(b.textContent || ''));
        const hasCurvedToggleButton = curvedBtns.some((b) => {
            const cs = window.getComputedStyle(b);
            return cs.display !== 'none' && cs.visibility !== 'hidden' && !b.disabled;
        });
        const propBtns = buttons.filter((b) => /Foto\s*Proporsional/i.test(b.textContent || ''));
        const hasProportionalButton = propBtns.some((b) => {
            const cs = window.getComputedStyle(b);
            return cs.display !== 'none' && cs.visibility !== 'hidden';
        });

        // Baca HUD Kompas ("Sudut: ±X° · Panorama Melengkung" atau "X° U/TL/T/...")
        const spans = Array.from(root.querySelectorAll('span'));
        const compassSpan = spans.find((s) => {
            const t = (s.textContent || '').trim();
            return /^(Sudut:\s*[+-]?\d+°\s*·\s*Panorama\s*Melengkung|Panorama\s*[+-]?\d+°|\d+°\s*[UTBS]{1,2})$/i.test(t);
        });
        const compassText = compassSpan ? (compassSpan.textContent || '').trim() : '';
        const hudMode = /^(Sudut:|Panorama)/i.test(compassText)
            ? 'curved'
            : /^\d+°/i.test(compassText)
              ? '360'
              : null;

        return {
            flatMetrics,
            canvasInfo,
            hasActiveCanvas: canvasInfo.some((c) => c.visible),
            has360ToggleButton: view360Btns.length > 0,
            hasEnabled360ToggleButton: activeOrEnabled360Btn,
            hasCurvedToggleButton,
            hasProportionalButton,
            compassText,
            hudMode,
        };
    }, imgSrcFragment);
}

function parseCurvedDegrees(compassText) {
    const m = String(compassText || '').match(/(?:Sudut:|Panorama)\s*([+-]?\d+)°/i);
    return m ? Number(m[1]) : null;
}

/**
 * Mengukur variasi piksel PNG hasil screenshot elemen <canvas> untuk memastikan WebGL ter-render non-blank.
 */
async function assertCanvasNonBlank(canvasLocator) {
    const pngBuf = await canvasLocator.screenshot();
    assert.ok(pngBuf.length > 2000, `Screenshot canvas terlalu kecil (${pngBuf.length} byte), indikasi blank.`);
    const sample = new Set();
    const step = Math.max(1, Math.floor(pngBuf.length / 400));
    for (let i = 0; i < pngBuf.length; i += step) {
        sample.add(pngBuf[i]);
    }
    assert.ok(sample.size > 40, `Variasi byte screenshot canvas terlalu rendah (${sample.size}), indikasi blank.`);
}

/**
 * Regresi Gate 2 (Mobile 390x844): Memastikan seluruh kontrol top bar (termasuk `Layar Penuh`)
 * berada utuh di dalam bounding box kartu viewer tanpa terpotong di tepi kanan kartu.
 */
async function assertTopBarControlsInsideCard(page, rootSelector = '#cluster-tour-360') {
    const tourSection = page.locator(rootSelector);
    const fsBtn = tourSection.getByRole('button', { name: /Layar Penuh/i }).first();
    await fsBtn.waitFor({ state: 'visible', timeout: 10000 });

    const metrics = await page.evaluate((sel) => {
        const root = document.querySelector(sel);
        if (!root) return null;
        const canvas = root.querySelector('canvas');
        const cardEl =
            canvas?.closest('.rounded-2xl') ||
            Array.from(root.querySelectorAll('div')).find((d) => {
                const cls = d.className || '';
                return typeof cls === 'string' && cls.includes('rounded-2xl') && d.querySelector('canvas');
            });
        if (!cardEl) return null;

        const cardRect = cardEl.getBoundingClientRect();
        // Top bar adalah child pertama dari kartu viewer (di atas stage canvas)
        const topBarEl = cardEl.firstElementChild;
        if (!topBarEl) return null;
        const topBarRect = topBarEl.getBoundingClientRect();

        const visibleButtons = Array.from(topBarEl.querySelectorAll('button'))
            .filter((btn) => {
                const cs = window.getComputedStyle(btn);
                const r = btn.getBoundingClientRect();
                return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0;
            })
            .map((btn) => {
                const r = btn.getBoundingClientRect();
                return {
                    label: (btn.textContent || '').trim(),
                    x: r.x,
                    y: r.y,
                    width: r.width,
                    height: r.height,
                    right: r.x + r.width,
                };
            });

        return {
            viewportWidth: window.innerWidth,
            card: {
                x: cardRect.x,
                width: cardRect.width,
                right: cardRect.x + cardRect.width,
            },
            topBar: {
                scrollWidth: topBarEl.scrollWidth,
                clientWidth: topBarEl.clientWidth,
                right: topBarRect.x + topBarRect.width,
            },
            buttons: visibleButtons,
        };
    }, rootSelector);

    assert.ok(metrics, `Gagal membaca metrik kartu & top bar di ${rootSelector}`);
    assert.ok(
        metrics.topBar.scrollWidth <= metrics.topBar.clientWidth + 1,
        `Top bar melampaui lebar kartu (scrollWidth=${metrics.topBar.scrollWidth} > clientWidth=${metrics.topBar.clientWidth})`
    );
    const fsMetrics = metrics.buttons.find((b) => /Layar\s*Penuh/i.test(b.label));
    assert.ok(fsMetrics, 'Tombol Layar Penuh harus ditemukan dan terlihat di top bar');
    for (const btn of metrics.buttons) {
        assert.ok(
            btn.x >= metrics.card.x - 0.5 && btn.right <= metrics.card.right + 0.5,
            `Tombol top bar "${btn.label}" (${btn.x.toFixed(1)}..${btn.right.toFixed(1)}) terpotong/keluar dari batas kartu (${metrics.card.x.toFixed(1)}..${metrics.card.right.toFixed(1)})`
        );
        assert.ok(
            btn.right <= metrics.viewportWidth + 0.5,
            `Tombol top bar "${btn.label}" (right=${btn.right.toFixed(1)}) melampaui viewport (${metrics.viewportWidth}px)`
        );
    }
}

/**
 * Menunggu hingga canvas WebGL aktif dalam mode curved (`Sudut: ±...° · Panorama Melengkung`) & non-blank.
 */
async function waitForCurvedCanvasReady(page, rootSelector = '#tur-360') {
    await page.waitForFunction(
        (sel) => {
            const sec = document.querySelector(sel);
            if (!sec) return false;
            const canvas = sec.querySelector('canvas');
            if (!canvas || canvas.width <= 0 || canvas.height <= 0) return false;
            const parentOp = canvas.parentElement
                ? Number(window.getComputedStyle(canvas.parentElement).opacity)
                : 0;
            if (parentOp <= 0.5) return false;
            const txt = sec.textContent || '';
            if (/Menyiapkan panorama 4K|Menyiapkan panorama 3D|Memuat sudut pandang/i.test(txt)) return false;
            return /(?:Sudut:\s*[+-]?\d+°\s*·\s*Panorama\s*Melengkung|Panorama\s*[+-]?\d+°)/i.test(txt);
        },
        rootSelector,
        { timeout: 25000 }
    );
    await page.waitForTimeout(350);
}

/**
 * Melakukan drag pointer (mouse pada desktop atau touch CDP pada mobile) di atas panggung canvas.
 */
async function dragTourStage(page, canvasBox, deltaX, deltaY = 0, { mobile = false, steps = 14 } = {}) {
    const startX = Math.round(canvasBox.x + canvasBox.width / 2);
    const startY = Math.round(canvasBox.y + canvasBox.height / 2);
    const endX = Math.round(
        Math.max(canvasBox.x + 8, Math.min(canvasBox.x + canvasBox.width - 8, startX + deltaX))
    );
    const endY = Math.round(
        Math.max(canvasBox.y + 8, Math.min(canvasBox.y + canvasBox.height - 8, startY + deltaY))
    );

    if (mobile) {
        const mStartX = Math.round(deltaX >= 0 ? canvasBox.x + 24 : canvasBox.x + canvasBox.width - 24);
        const mEndX = Math.round(
            Math.max(canvasBox.x + 12, Math.min(canvasBox.x + canvasBox.width - 12, mStartX + deltaX))
        );
        const mStartY = Math.round(canvasBox.y + 84);
        const mEndY = Math.round(
            Math.max(canvasBox.y + 12, Math.min(canvasBox.y + canvasBox.height - 12, mStartY + deltaY))
        );
        await page.evaluate(
            ({ x1, y1, x2, y2, nSteps }) => {
                const root = document.querySelector('#cluster-tour-360, #tur-360');
                const canvas = root?.querySelector('canvas');
                const stage = canvas?.parentElement?.parentElement;
                if (!stage) return;
                const mk = (x, y) =>
                    new Touch({
                        identifier: 1,
                        target: stage,
                        clientX: x,
                        clientY: y,
                        pageX: x,
                        pageY: y,
                    });
                const tStart = mk(x1, y1);
                stage.dispatchEvent(
                    new TouchEvent('touchstart', {
                        bubbles: true,
                        cancelable: true,
                        touches: [tStart],
                        targetTouches: [tStart],
                        changedTouches: [tStart],
                    })
                );
                for (let i = 1; i <= nSteps; i++) {
                    const t = i / nSteps;
                    const tMove = mk(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t);
                    stage.dispatchEvent(
                        new TouchEvent('touchmove', {
                            bubbles: true,
                            cancelable: true,
                            touches: [tMove],
                            targetTouches: [tMove],
                            changedTouches: [tMove],
                        })
                    );
                }
                const tEnd = mk(x2, y2);
                stage.dispatchEvent(
                    new TouchEvent('touchend', {
                        bubbles: true,
                        cancelable: true,
                        touches: [],
                        targetTouches: [],
                        changedTouches: [tEnd],
                    })
                );
            },
            { x1: mStartX, y1: mStartY, x2: mEndX, y2: mEndY, nSteps: steps }
        );
    } else {
        await page.mouse.move(startX, startY);
        await page.mouse.down();
        await page.mouse.move(endX, endY, { steps });
        await page.mouse.up();
    }
    await page.waitForTimeout(450);
}

/**
 * InitScript untuk memastikan tidak ada flash bola 360° penuh (`Street View 360°` / `0° U`)
 * selama loading/probing ruangan non-2:1.
 */
function non360NoFlashInitScript() {
    window.__e2e360FlashDetected = false;
    window.__e2eFlashDetails = [];
    const inspect = () => {
        const root = document.querySelector('#cluster-tour-360, #tur-360');
        if (!root) return;
        const canvases = root.querySelectorAll('canvas');
        let canvasVisible = false;
        for (const c of canvases) {
            const parent = c.parentElement;
            const op = parent ? Number(window.getComputedStyle(parent).opacity) : 0;
            const rect = c.getBoundingClientRect();
            if (rect.width > 50 && rect.height > 50 && op > 0.05) {
                canvasVisible = true;
            }
        }
        if (!canvasVisible) return;
        const spans = Array.from(root.querySelectorAll('span'));
        const has360Compass = spans.some((s) => /^\d+°\s*[UTBS]{1,2}$/i.test((s.textContent || '').trim()));
        const has360Badge = spans.some((s) => /Street View 360°/i.test((s.textContent || '').trim()));
        if (has360Compass || has360Badge) {
            window.__e2e360FlashDetected = true;
            window.__e2eFlashDetails.push({ has360Compass, has360Badge });
        }
    };
    const obs = new MutationObserver(inspect);
    window.addEventListener('DOMContentLoaded', () => {
        obs.observe(document.body, {
            attributes: true,
            childList: true,
            subtree: true,
            characterData: true,
            attributeFilter: ['class', 'style'],
        });
    });
}

// ===========================================================================
// SUITE PENGUJIAN VIRTUAL TOUR RENDERING
// ===========================================================================

describe('Tur Virtual — Panorama Melengkung Non-360°, Admin Labels & Preservasi 360° (SPEC.md §4.2)', () => {
    // -----------------------------------------------------------------------
    // SKENARIO A: Foto 16:9 TYPE GHANIA Default -> Otomatis Curved + Toggle Foto Proporsional
    // -----------------------------------------------------------------------
    it('Skenario A1 [Desktop 1440x900]: TYPE GHANIA di Beranda (/) otomatis mode curved (Panorama 3D), canvas non-blank, toggle Foto Proporsional (16:9 eksak + zoom/pan/clamp/denah/fullscreen), & navigasi Lt. 2', async () => {
        await withTourPage(async (page) => {
            const res = await browserHelpers.gotoAndWait(page, '/', 'domcontentloaded');
            assert.equal(res.status(), 200, 'Beranda / harus merespons HTTP 200');

            const tourSection = page.locator('#tur-360');
            await tourSection.waitFor({ state: 'visible', timeout: 20000 });
            await tourSection.scrollIntoViewIfNeeded();

            const ghaniaTab = tourSection.getByRole('button', { name: /TYPE GHANIA/i }).first();
            await ghaniaTab.click();

            await waitForCurvedCanvasReady(page, '#tur-360');

            const curvedState = await inspectTourState(page);
            assert.equal(curvedState.hasActiveCanvas, true, 'TYPE GHANIA default harus merender <canvas> WebGL mode curved');
            assert.equal(curvedState.hudMode, 'curved', `HUD kompas harus mode curved (Panorama ±°), aktual: "${curvedState.compassText}"`);
            assert.equal(curvedState.hasEnabled360ToggleButton, false, 'Tombol 360° View TIDAK boleh aktif pada foto 16:9');
            assert.equal(curvedState.hasCurvedToggleButton, true, 'Tombol Panorama 3D harus tampil pada foto 16:9');
            assert.equal(curvedState.hasProportionalButton, true, 'Tombol Foto Proporsional harus tampil pada foto 16:9');
            assert.equal(curvedState.flatMetrics, null, 'Mode datar <img> belum aktif sebelum user klik Foto Proporsional');

            const canvasLocator = tourSection.locator('canvas').first();
            await assertCanvasNonBlank(canvasLocator);
            await maybeSaveScreenshot(tourSection, 'public-ghania-desktop-curved.png');

            // Pastikan hotspot terlihat di dalam bounding box canvas curved
            const hotspotBtn = tourSection.getByRole('button', { name: 'Maju ke Carport & Teras Depan' }).first();
            await hotspotBtn.waitFor({ state: 'visible', timeout: 10000 });
            const hsCurvedBox = await hotspotBtn.boundingBox();
            const canvasBox = await canvasLocator.boundingBox();
            assert.ok(hsCurvedBox && canvasBox);
            assert.ok(
                hsCurvedBox.x + hsCurvedBox.width / 2 >= canvasBox.x &&
                    hsCurvedBox.x + hsCurvedBox.width / 2 <= canvasBox.x + canvasBox.width &&
                    hsCurvedBox.y + hsCurvedBox.height / 2 >= canvasBox.y &&
                    hsCurvedBox.y + hsCurvedBox.height / 2 <= canvasBox.y + canvasBox.height,
                'Hotspot curved harus berada di dalam bounding box <canvas>'
            );

            // Toggle ke Foto Proporsional -> verifikasi <img> 16:9 eksak + zoom/pan/clamp/denah/fullscreen
            await tourSection.getByRole('button', { name: /Foto Proporsional/i }).first().click();

            const flatImg = tourSection.locator('img[src*="ghania-01-fasad.jpg"]').first();
            await flatImg.waitFor({ state: 'visible', timeout: 15000 });
            await page.waitForFunction(() => {
                const img = document.querySelector('#tur-360 img[src*="ghania-01-fasad.jpg"]');
                return Boolean(img && img.complete && img.naturalWidth === 1920);
            });

            const flatState = await inspectTourState(page, 'ghania-01-fasad.jpg');
            assert.ok(flatState.flatMetrics, 'Setelah klik Foto Proporsional, <img> datar harus terlihat');
            assert.equal(flatState.hasActiveCanvas, false, 'Canvas WebGL harus tersembunyi saat Foto Proporsional aktif');
            assert.equal(flatState.flatMetrics.naturalWidth, 1920);
            assert.equal(flatState.flatMetrics.naturalHeight, 1080);

            const expectedRatio = 1920 / 1080;
            assert.ok(
                Math.abs(flatState.flatMetrics.renderedRatio - expectedRatio) <= 0.02,
                `Rasio ter-render (${flatState.flatMetrics.renderedRatio.toFixed(4)}) harus cocok 16:9 (${expectedRatio.toFixed(4)} ± 0.02)`
            );
            assert.ok(Math.abs(flatState.flatMetrics.scaleX - 1) <= 0.01);

            // Verifikasi hotspot di Foto Proporsional cocok dengan koordinat seeded (56%, 66% ± 2%)
            const hsFlatBox = await tourSection
                .getByRole('button', { name: 'Maju ke Carport & Teras Depan' })
                .first()
                .boundingBox();
            assert.ok(hsFlatBox);
            const flatPctX =
                ((hsFlatBox.x + hsFlatBox.width / 2 - flatState.flatMetrics.left) /
                    flatState.flatMetrics.renderedWidth) *
                100;
            const flatPctY =
                ((hsFlatBox.y + hsFlatBox.height / 2 - flatState.flatMetrics.top) /
                    flatState.flatMetrics.renderedHeight) *
                100;
            assert.ok(Math.abs(flatPctX - 56) <= 2, `Hotspot X flat (${flatPctX.toFixed(1)}%) harus ~56%`);
            assert.ok(Math.abs(flatPctY - 66) <= 2, `Hotspot Y flat (${flatPctY.toFixed(1)}%) harus ~66%`);

            // Uji Zoom In, Wheel Zoom, Drag Clamp, Zoom Out, Reset pada Foto Proporsional
            const zoomInBtn = tourSection.locator('button[aria-label="Perbesar pandangan"]').first();
            const zoomOutBtn = tourSection.locator('button[aria-label="Perkecil pandangan"]').first();
            const resetBtn = tourSection.locator('button[aria-label="Atur ulang sudut pandang"]').first();

            await zoomInBtn.click();
            await zoomInBtn.click();
            await page.waitForTimeout(300);

            const zoomedState = await inspectTourState(page, 'ghania-01-fasad.jpg');
            assert.ok(zoomedState.flatMetrics.scaleX > 1.05, `Zoom In harus menaikkan scale > 1`);

            const curBox = await flatImg.boundingBox();
            assert.ok(curBox);
            await page.mouse.move(curBox.x + curBox.width / 2, curBox.y + curBox.height / 2);
            await page.mouse.wheel(0, -120);
            await page.waitForTimeout(200);

            const cx = curBox.x + curBox.width / 2;
            const cy = curBox.y + curBox.height / 2;
            await page.mouse.move(cx, cy);
            await page.mouse.down();
            await page.mouse.move(cx + 500, cy + 500, { steps: 6 });
            await page.mouse.up();
            await page.waitForTimeout(150);

            const pannedState = await inspectTourState(page, 'ghania-01-fasad.jpg');
            const maxX = Math.max(0, (pannedState.flatMetrics.renderedWidth - pannedState.flatMetrics.stageWidth) / 2);
            const maxY = Math.max(0, (pannedState.flatMetrics.renderedHeight - pannedState.flatMetrics.stageHeight) / 2);
            assert.ok(Math.abs(pannedState.flatMetrics.tx) <= maxX + 3, 'Pan X melebihi batas clamp');
            assert.ok(Math.abs(pannedState.flatMetrics.ty) <= maxY + 3, 'Pan Y melebihi batas clamp');

            await zoomOutBtn.click();
            await page.waitForTimeout(250);
            await resetBtn.click();
            await page.waitForFunction(() => {
                const img = document.querySelector('#tur-360 img[src*="ghania-01-fasad.jpg"]');
                const wrapper = img?.parentElement;
                if (!wrapper) return false;
                const tr = window.getComputedStyle(wrapper).transform;
                if (!tr || tr === 'none') return true;
                const m = new DOMMatrix(tr);
                return Math.abs(m.a - 1) <= 0.01 && Math.abs(m.e) <= 1 && Math.abs(m.f) <= 1;
            }, null, { timeout: 5000 });

            const resetState = await inspectTourState(page, 'ghania-01-fasad.jpg');
            assert.ok(Math.abs(resetState.flatMetrics.scaleX - 1) <= 0.01);
            assert.ok(Math.abs(resetState.flatMetrics.tx) <= 1 && Math.abs(resetState.flatMetrics.ty) <= 1);

            // Denah toggle
            const denahBtn = tourSection.getByRole('button', { name: /^Denah$/i }).first();
            const denahHeading = tourSection.getByText(/DENAH LANTAI/i).first();
            assert.equal(await denahHeading.isVisible(), true);
            await denahBtn.click();
            assert.equal(await denahHeading.isVisible(), false);
            await denahBtn.click();
            assert.equal(await denahHeading.isVisible(), true);

            // Layar Penuh + ResizeObserver re-clamp
            await zoomInBtn.click();
            await zoomInBtn.click();
            await page.waitForTimeout(250);
            await tourSection.getByRole('button', { name: /Layar Penuh/i }).first().click();
            await page.waitForTimeout(350);
            await page.setViewportSize({ width: 1100, height: 760 });
            await page.waitForTimeout(300);

            const fsState = await inspectTourState(page, 'ghania-01-fasad.jpg');
            assert.ok(Math.abs(fsState.flatMetrics.renderedRatio - expectedRatio) <= 0.02);

            await page.getByRole('button', { name: /^Tutup$/i }).first().click();
            await page.setViewportSize(config.VIEWPORTS.desktop);
            await page.waitForTimeout(250);

            // Kembali ke Panorama 3D, klik hotspot -> Ruangan ke-2 (Carport & Teras Depan), lalu Lt. 2
            await tourSection.getByRole('button', { name: /Panorama 3D/i }).first().click();
            await waitForCurvedCanvasReady(page, '#tur-360');

            await tourSection.getByRole('button', { name: 'Maju ke Carport & Teras Depan' }).first().click();
            await page.waitForFunction(() => {
                const txt = document.querySelector('#tur-360')?.textContent || '';
                return /Carport\s*&\s*Teras\s*Depan/i.test(txt);
            });

            await tourSection.getByRole('button', { name: /^Lt\.\s*2$/i }).first().click();
            await page.waitForFunction(() => {
                const txt = document.querySelector('#tur-360')?.textContent || '';
                return /Lantai\s*2/i.test(txt) && /View Lantai 1|Selasar Lantai 2/i.test(txt);
            });
        });
    });

    it('Skenario A2 [Mobile 390x844]: /hunian/type-ghania otomatis mode curved, canvas non-blank, hotspot & Lt. 2 berfungsi, dan Foto Proporsional muat penuh <= 390px', async () => {
        await withTourPage(
            async (page) => {
                const res = await browserHelpers.gotoAndWait(page, '/hunian/type-ghania', 'domcontentloaded');
                assert.equal(res.status(), 200, '/hunian/type-ghania harus merespons HTTP 200');

                const tourSection = page.locator('#cluster-tour-360');
                await tourSection.waitFor({ state: 'visible', timeout: 20000 });
                await tourSection.scrollIntoViewIfNeeded();

                await waitForCurvedCanvasReady(page, '#cluster-tour-360');
                const curvedState = await inspectTourState(page);
                assert.equal(curvedState.hasActiveCanvas, true);
                assert.equal(curvedState.hudMode, 'curved');
                assert.equal(curvedState.hasEnabled360ToggleButton, false);

                await assertCanvasNonBlank(tourSection.locator('canvas').first());
                await assertTopBarControlsInsideCard(page, '#cluster-tour-360');

                // Pastikan kontainer stage terlihat utuh di tengah viewport mobile (bebas sticky header & fixed bottom nav)
                await tourSection.locator('canvas').first().evaluate((el) => el.scrollIntoView({ block: 'center' }));
                await page.waitForTimeout(200);

                // Klik hotspot di mode curved mobile -> berpindah ke Carport & Teras Depan
                const hotspotBtn = tourSection.getByRole('button', { name: 'Maju ke Carport & Teras Depan' }).first();
                await hotspotBtn.waitFor({ state: 'visible', timeout: 10000 });
                await hotspotBtn.click();
                await page.waitForFunction(() => {
                    const txt = document.querySelector('#cluster-tour-360')?.textContent || '';
                    return /Carport\s*&\s*Teras\s*Depan/i.test(txt);
                });

                // Uji toggle Foto Proporsional di mobile
                const propBtn = tourSection.getByRole('button', { name: /Foto Proporsional/i }).first();
                await propBtn.evaluate((el) => el.scrollIntoView({ block: 'center' }));
                await propBtn.click();
                const flatImg = tourSection.locator('img[src*="ghania-02-carport.jpg"]').first();
                await flatImg.waitFor({ state: 'visible', timeout: 20000 });
                await page.waitForFunction(() => {
                    const img = document.querySelector('#cluster-tour-360 img[src*="ghania-02-carport.jpg"]');
                    return Boolean(img && img.complete && img.naturalWidth === 1920);
                });
                const flatState = await inspectTourState(page, 'ghania-02-carport.jpg');
                assert.equal(flatState.hasActiveCanvas, false);
                assert.ok(Math.abs(flatState.flatMetrics.renderedRatio - 1920 / 1080) <= 0.02);
                assert.ok(flatState.flatMetrics.renderedWidth <= 390);

                // Navigasi ke Lt. 2 di mobile
                await tourSection.getByRole('button', { name: /^Lt\.\s*2$/i }).first().click();
                await page.waitForFunction(() => {
                    const txt = document.querySelector('#cluster-tour-360')?.textContent || '';
                    return /Lantai\s*2/i.test(txt);
                });
            },
            { mobile: true }
        );
    });

    // -----------------------------------------------------------------------
    // SKENARIO B: Sampel Nyata 1520×336 (4.52:1) & Override Legacy equirectangular
    // -----------------------------------------------------------------------
    it('Skenario B1: Upload sampel 1520×336 (4.52:1) di Admin, lock Putar 360° Penuh, TourVisualPicker bebas crop & sinkron, label Yaw/Pitch & panduan narasi, serta viewer publik Desktop & Mobile bebas flash/seam dan pan terbatas', async () => {
        assert.ok(
            fs.existsSync(REAL_PANORAMIC_STRIP_PATH),
            `Sampel panoramic 1520x336 tidak ditemukan di ${REAL_PANORAMIC_STRIP_PATH}`
        );
        const stripBuffer = fs.readFileSync(REAL_PANORAMIC_STRIP_PATH);

        const runId = isolationHelpers.createRunId();
        const cleanup = new isolationHelpers.CleanupStack();
        const { token } = await apiHelpers.loginAdmin();

        const testClusterSlug = `klaster-strip-${runId}`;
        const testUnitName = `UNIT STRIP 452 ${runId}`;

        try {
            // 1. Buat klaster + unit sementara.
            //    - Room 1 dimulai sebagai legacy equirectangular agar kita uji upload baru mereset ke Otomatis & mengunci 360°.
            //    - Room 2 kita siapkan nanti dengan foto 1520x336 + legacy view_mode='equirectangular' untuk verifikasi override otomatis.
            const clusterRes = await apiHelpers.createResource('/api/v1/admin/clusters', token, {
                name: `Klaster Strip ${runId}`,
                slug: testClusterSlug,
                tagline: 'Klaster uji strip 1520x336',
                description: 'Pengujian black-box panorama melengkung non-2:1.',
                architectural_style: 'Kontemporer Tropis 2 Lantai',
                location_zone: 'Mangunsari, Sidomukti — Salatiga',
                starting_price: 980000000,
                total_units: 1,
                available_units: 1,
                status: 'available',
                cover_image: '/assets/production/type-ghania.jpg',
                siteplan_zone_code: `ZONA-STRIP-${runId}`,
                is_featured: false,
                is_published: true,
            });
            assert.equal(clusterRes.status, 201, `Gagal buat klaster uji: ${clusterRes.text}`);
            const clusterId = clusterRes.json?.data?.id;
            cleanup.push(() => apiHelpers.deleteResource(`/api/v1/admin/clusters/${clusterId}`, token), 'hapus klaster strip');

            const unitRes = await apiHelpers.createResource('/api/v1/admin/unit-types', token, {
                cluster_id: clusterId,
                name: testUnitName,
                type_label: 'Tipe Strip 4.52:1',
                price: 980000000,
                land_area_sqm: 72,
                building_area_sqm: 95,
                floors: 2,
                bedrooms: 3,
                bathrooms: 2,
                carports: 1,
                status: 'available',
                is_featured: false,
                is_published: true,
                tour_rooms: [
                    {
                        id: `room-strip-1-${runId}`,
                        name: 'Halaman Strip Wide',
                        description: 'Ruangan uji panorama melengkung 1520x336',
                        initial_yaw: 0,
                        panorama_image: '/assets/panoramas/real/pano-real-teras.jpg',
                        view_mode: 'equirectangular',
                        floor_level: 1,
                        floor_label: 'Lantai 1',
                        zone: 'outdoor',
                        floorplan_x: 30,
                        floorplan_y: 70,
                        hotspots: [
                            {
                                id: `hs-strip-1-${runId}`,
                                label: 'Masuk Ruang Tujuan',
                                target_room_id: `room-strip-2-${runId}`,
                                yaw: 8,
                                pitch: -12,
                                kind: 'walk',
                            },
                        ],
                    },
                    {
                        id: `room-strip-2-${runId}`,
                        name: 'Ruang Tujuan Legacy',
                        description: 'Tujuan klik hotspot dari strip 1520x336',
                        initial_yaw: 0,
                        panorama_image: '/assets/production/ghania-tour/ghania-02-carport.jpg',
                        view_mode: null,
                        floor_level: 1,
                        floor_label: 'Lantai 1',
                        zone: 'indoor',
                        floorplan_x: 62,
                        floorplan_y: 44,
                        hotspots: [],
                    },
                ],
            });
            assert.equal(unitRes.status, 201, `Gagal buat unit strip: ${unitRes.text}`);
            const unitId = unitRes.json?.data?.id;
            cleanup.push(() => apiHelpers.deleteResource(`/api/v1/admin/unit-types/${unitId}`, token), 'hapus unit strip');

            let uploadedStripUrl = '';
            const targetClickX = 64;
            const targetClickY = 58;

            // 2. Admin UI: Upload sampel nyata 1520x336, verifikasi auto-route/lock 360°, picker tanpa crop 2:1, label & panduan
            await withTourPage(async (page) => {
                await browserHelpers.loginAdminUi(page);
                await browserHelpers.gotoAndWait(page, '/admin/units', 'domcontentloaded');

                // Verifikasi terlebih dahulu sinkronisasi picker Ghania (x=56%, y=66%) di Admin
                const ghaniaRow = page.locator('tr').filter({ hasText: /TYPE GHANIA/i }).first();
                await ghaniaRow.waitFor({ state: 'visible' });
                await ghaniaRow.getByRole('button', { name: /^Edit$/i }).click();
                await page.getByRole('button', { name: /Tur Virtual 360°/i }).click();

                const ghaniaPicker = page.locator('[data-picker-mode="curved"]').first();
                await ghaniaPicker.waitFor({ state: 'visible', timeout: 10000 });
                const ghaniaPin = ghaniaPicker.getByRole('button', { name: /Maju ke Carport & Teras Depan/i }).first();
                await ghaniaPin.waitFor({ state: 'visible' });
                const [gpBox, gPinBox] = await Promise.all([ghaniaPicker.boundingBox(), ghaniaPin.boundingBox()]);
                assert.ok(gpBox && gPinBox);
                const gPinPctX = ((gPinBox.x + gPinBox.width / 2 - gpBox.x) / gpBox.width) * 100;
                const gPinPctY = ((gPinBox.y + gPinBox.height / 2 - gpBox.y) / gpBox.height) * 100;
                assert.ok(
                    Math.abs(gPinPctX - 56) <= 2 && Math.abs(gPinPctY - 66) <= 2,
                    `Pin Ghania di Admin picker (${gPinPctX.toFixed(1)}%, ${gPinPctY.toFixed(1)}%) harus sinkron dengan viewer publik (56%, 66% ± 2%)`
                );
                await page.getByRole('button', { name: /^Batal$/i }).first().click();

                // Edit unit uji strip
                const unitRow = page.locator('tr').filter({ hasText: testUnitName }).first();
                await unitRow.waitFor({ state: 'visible' });
                await unitRow.getByRole('button', { name: /^Edit$/i }).click();
                await page.getByRole('button', { name: /Tur Virtual 360°/i }).click();

                const uploadInput = page.locator('input[type="file"]').first();
                if ((await uploadInput.count()) === 0) {
                    await page.getByText('Halaman Strip Wide').first().click();
                }

                // Upload sampel nyata 1520x336
                const uploadPromise = page.waitForResponse(
                    (r) => r.url().includes('/api/v1/admin/media/upload') && r.request().method() === 'POST'
                );
                await page.locator('input[type="file"]').first().setInputFiles({
                    name: `sample-strip-1520x336-${runId}.jpg`,
                    mimeType: 'image/jpeg',
                    buffer: stripBuffer,
                });
                const upRes = await uploadPromise;
                assert.equal(upRes.status(), 201, 'Upload sampel 1520x336 harus mengembalikan HTTP 201');
                const upJson = await upRes.json();
                uploadedStripUrl = upJson.url;
                if (upJson.path) {
                    const diskPath = path.join(ROOT_DIR, 'storage', 'app', 'public', upJson.path);
                    cleanup.push(() => fs.rmSync(diskPath, { force: true }), 'hapus file upload strip 1520x336');
                }

                // Tunggu TourVisualPicker memuat foto sampel wide (~4.52:1) dalam mode 'curved' tanpa crop 2:1
                const pickerContainer = page.locator('[data-picker-mode="curved"]').first();
                await pickerContainer.waitFor({ state: 'visible', timeout: 10000 });
                const pickerImg = pickerContainer.locator(`img[src*="${uploadedStripUrl}"]`).first();
                await pickerImg.waitFor({ state: 'visible', timeout: 10000 });
                await page.waitForFunction((u) => {
                    const el = document.querySelector(`[data-picker-mode="curved"] img[src*="${u}"]`);
                    return Boolean(el && el.complete && el.naturalWidth >= 1000 && el.naturalHeight >= 200);
                }, uploadedStripUrl);

                const naturalDims = await pickerImg.evaluate((el) => ({
                    w: el.naturalWidth,
                    h: el.naturalHeight,
                }));
                const expectedStripRatio = naturalDims.w / naturalDims.h;
                assert.ok(
                    expectedStripRatio >= 4.4 && expectedStripRatio <= 4.65,
                    `Sampel strip harus berasio ~4.52:1, aktual: ${naturalDims.w}x${naturalDims.h} (${expectedStripRatio.toFixed(4)})`
                );

                const pickerBox = await pickerImg.boundingBox();
                assert.ok(pickerBox && pickerBox.height > 0);
                const pickerRatio = pickerBox.width / pickerBox.height;
                assert.ok(
                    Math.abs(pickerRatio - expectedStripRatio) <= 0.05,
                    `TourVisualPicker [data-picker-mode="curved"] harus menampilkan seluruh strip 4.52:1 (${expectedStripRatio.toFixed(4)}) tanpa crop 2:1. Aktual: ${pickerRatio.toFixed(4)}`
                );

                // Verifikasi kartu Putar 360° Penuh terkunci (disabled) dan label Terkunci tampil
                const card360 = page.locator('button').filter({ hasText: /Putar 360° Penuh/i }).first();
                await card360.waitFor({ state: 'visible' });
                assert.equal(
                    await card360.isDisabled(),
                    true,
                    'Kartu Putar 360° Penuh wajib disabled/terkunci untuk foto non-2:1 (1520x336)'
                );
                assert.match(
                    await card360.innerText(),
                    /Terkunci|Butuh\s*2:1/i,
                    'Kartu Putar 360° Penuh harus menampilkan badge terkunci'
                );

                // Verifikasi label kolom eksplisit & panduan narasi Bahasa Indonesia di Panel Admin
                const formText = await page.locator('form').first().innerText();
                assert.match(formText, /Arah Horizontal\s*\/\s*Yaw/i, 'Harus ada label kolom eksplisit Arah Horizontal / Yaw (°)');
                assert.match(formText, /Sudut Vertikal\s*\/\s*Pitch/i, 'Harus ada label kolom eksplisit Sudut Vertikal / Pitch (°)');
                assert.match(formText, /Arah Awal Kamera|Initial Yaw/i, 'Harus ada label/panduan Arah Awal Kamera / Initial Yaw');
                assert.match(formText, /Visual Hotspot Picker/i, 'Harus ada header Visual Hotspot Picker');
                assert.match(formText, /Visual Pin Denah/i, 'Harus ada header Visual Pin Denah');
                assert.match(formText, /-180°[\s\S]{0,40}180°|kiri.*kanan/i, 'Panduan narasi Yaw harus menjelaskan kiri-kanan / rentang sudut');
                assert.match(formText, /-90°[\s\S]{0,40}90°|atas.*bawah|lantai/i, 'Panduan narasi Pitch harus menjelaskan atas-bawah / lantai-atap');

                const uploadDoneBtn = page.getByRole('button', { name: /^Selesai$/i }).first();
                if ((await uploadDoneBtn.count()) > 0 && (await uploadDoneBtn.isVisible())) {
                    await uploadDoneBtn.click();
                    await page.waitForTimeout(200);
                }

                await maybeSaveScreenshot(page.locator('form').first(), 'admin-1520x336-tour-tab.png');

                // Klik baris hotspot agar aktif lalu klik picker pada posisi target
                await page.locator('input[value="Masuk Ruang Tujuan"]').first().click();
                await pickerImg.scrollIntoViewIfNeeded();
                const activePickerBox = await pickerImg.boundingBox();
                assert.ok(activePickerBox);
                await page.mouse.click(
                    activePickerBox.x + (activePickerBox.width * targetClickX) / 100,
                    activePickerBox.y + (activePickerBox.height * targetClickY) / 100
                );

                // Simpan dan verifikasi payload PUT menyimpan view_mode: null (otomatis) & koordinat ter-update
                const putPromise = page.waitForResponse(
                    (r) => r.url().includes(`/api/v1/admin/unit-types/${unitId}`) && r.request().method() === 'PUT'
                );
                await page.getByRole('button', { name: /Simpan Unit/i }).click();
                const putRes = await putPromise;
                assert.equal(putRes.status(), 200);
                const savedUnit = (await putRes.json())?.data;
                const savedRoom1 = savedUnit?.tour_rooms?.[0];
                assert.equal(
                    savedRoom1?.view_mode ?? null,
                    null,
                    'Upload foto non-2:1 pada ruangan yang sebelumnya equirectangular wajib mereset view_mode ke Otomatis (null)'
                );
                const savedHs = savedRoom1?.hotspots?.[0];
                assert.ok(savedHs && Math.abs(Number(savedHs.x) - targetClickX) <= 2);
                assert.ok(savedHs && Math.abs(Number(savedHs.y) - targetClickY) <= 2);

                // Cek juga VirtualToursAdminPage (/admin/virtual-tours) bebas teks usang "equirectangular 2:1" / "URL panorama 2:1"
                await browserHelpers.gotoAndWait(page, '/admin/virtual-tours', 'domcontentloaded');
                const addSceneBtn = page.getByRole('button', { name: /Tambah Ruangan 360°/i }).first();
                await addSceneBtn.waitFor({ state: 'visible', timeout: 15000 });
                await addSceneBtn.click();
                const toursText = await page.locator('main').innerText();
                assert.equal(
                    /URL panorama 2:1/i.test(toursText),
                    false,
                    'VirtualToursAdminPage tidak boleh memakai teks usang "URL panorama 2:1"'
                );
                assert.match(toursText, /Yaw/i, 'VirtualToursAdminPage harus menampilkan label input Yaw');
                assert.match(toursText, /Pitch/i, 'VirtualToursAdminPage harus menampilkan label input Pitch');
            });

            // 3. Simulasikan juga kondisi legacy database: paksa view_mode='equirectangular' via API pada foto 1520x336!
            //    Pastikan Admin & Public viewer tetap mengarahkannya/menguncinya otomatis ke 'curved' tanpa 360° flash / seam!
            const legacyRooms = [
                {
                    id: `room-strip-1-${runId}`,
                    name: 'Halaman Strip Wide',
                    description: 'Data legacy view_mode equirectangular pada foto 1520x336',
                    initial_yaw: 0,
                    panorama_image: uploadedStripUrl,
                    view_mode: 'equirectangular',
                    floor_level: 1,
                    floor_label: 'Lantai 1',
                    zone: 'outdoor',
                    floorplan_x: 30,
                    floorplan_y: 70,
                    hotspots: [
                        {
                            id: `hs-strip-1-${runId}`,
                            label: 'Masuk Ruang Tujuan',
                            target_room_id: `room-strip-2-${runId}`,
                            yaw: 8,
                            pitch: -12,
                            x: targetClickX,
                            y: targetClickY,
                            kind: 'walk',
                        },
                    ],
                },
                {
                    id: `room-strip-2-${runId}`,
                    name: 'Ruang Tujuan Legacy',
                    description: 'Tujuan klik hotspot dari strip 1520x336',
                    initial_yaw: 0,
                    panorama_image: '/assets/production/ghania-tour/ghania-02-carport.jpg',
                    view_mode: null,
                    floor_level: 1,
                    floor_label: 'Lantai 1',
                    zone: 'indoor',
                    floorplan_x: 62,
                    floorplan_y: 44,
                    hotspots: [],
                },
            ];
            const legacyPatch = await apiHelpers.updateResource(`/api/v1/admin/unit-types/${unitId}`, token, {
                cluster_id: clusterId,
                name: testUnitName,
                type_label: 'Tipe Strip 4.52:1',
                price: 980000000,
                land_area_sqm: 72,
                building_area_sqm: 95,
                floors: 2,
                bedrooms: 3,
                bathrooms: 2,
                carports: 1,
                status: 'available',
                is_featured: false,
                is_published: true,
                tour_rooms: legacyRooms,
            });
            assert.equal(legacyPatch.status, 200);

            // Verifikasi di Admin bahwa legacy equirectangular pada foto strip wide tetap terkunci ke Panorama Interaktif
            await withTourPage(async (page) => {
                await browserHelpers.loginAdminUi(page);
                await browserHelpers.gotoAndWait(page, '/admin/units', 'domcontentloaded');
                const row = page.locator('tr').filter({ hasText: testUnitName }).first();
                await row.waitFor({ state: 'visible' });
                await row.getByRole('button', { name: /^Edit$/i }).click();
                await page.getByRole('button', { name: /Tur Virtual 360°/i }).click();

                await page.locator('[data-picker-mode="curved"]').first().waitFor({ state: 'visible', timeout: 10000 });
                const card360 = page.locator('button').filter({ hasText: /Putar 360° Penuh/i }).first();
                assert.equal(
                    await card360.isDisabled(),
                    true,
                    'Ruangan legacy view_mode=equirectangular dengan foto 1520x336 wajib mengunci kartu Putar 360° Penuh'
                );
            });

            // 4. Public Viewer Desktop (1440x900): bebas 360° flash, mode curved non-blank, bounded horizontal pan, proporsi alami, hotspot clickable
            await withTourPage(
                async (page) => {
                    const res = await browserHelpers.gotoAndWait(page, `/hunian/${testClusterSlug}`, 'domcontentloaded');
                    assert.equal(res.status(), 200);

                    const tourSection = page.locator('#cluster-tour-360');
                    await tourSection.waitFor({ state: 'visible', timeout: 20000 });
                    await tourSection.scrollIntoViewIfNeeded();

                    await waitForCurvedCanvasReady(page, '#cluster-tour-360');

                    const flashed = await page.evaluate(() => Boolean(window.__e2e360FlashDetected));
                    assert.equal(
                        flashed,
                        false,
                        'Viewer publik TIDAK boleh menampilkan flash bola 360° pada foto 1520x336 (termasuk data legacy equirectangular)'
                    );

                    const stateCenter = await inspectTourState(page);
                    assert.equal(stateCenter.hasActiveCanvas, true);
                    assert.equal(stateCenter.hudMode, 'curved');
                    assert.equal(stateCenter.hasEnabled360ToggleButton, false);

                    const canvasLoc = tourSection.locator('canvas').first();
                    await assertCanvasNonBlank(canvasLoc);
                    await maybeSaveScreenshot(tourSection, 'public-1520x336-desktop-center.png');

                    // Uji pan mentok kiri (drag mouse ke kanan) -> harus bergerak lalu ter-clamp (< 125°) dan bebas seam 360°
                    const cBox = await canvasLoc.boundingBox();
                    assert.ok(cBox);
                    await dragTourStage(page, cBox, 700, 0, { mobile: false });
                    const left1 = parseCurvedDegrees((await inspectTourState(page)).compassText);
                    assert.ok(left1 !== null && left1 < -15 && left1 > -125, `Pan kiri harus terbatas & tidak 360°, aktual: ${left1}°`);
                    await dragTourStage(page, cBox, 700, 0, { mobile: false });
                    const left2 = parseCurvedDegrees((await inspectTourState(page)).compassText);
                    assert.ok(Math.abs(left2 - left1) <= 2, `Pan kiri ke-2 harus ter-clamp di batas kiri (${left1}° vs ${left2}°)`);
                    await assertCanvasNonBlank(canvasLoc);
                    await maybeSaveScreenshot(tourSection, 'public-1520x336-desktop-left.png');

                    // Uji pan mentok kanan (drag mouse ke kiri) -> harus bergerak ke positif lalu ter-clamp (< 125°)
                    await dragTourStage(page, cBox, -800, 0, { mobile: false });
                    await dragTourStage(page, cBox, -800, 0, { mobile: false });
                    const right1 = parseCurvedDegrees((await inspectTourState(page)).compassText);
                    assert.ok(right1 !== null && right1 > 15 && right1 < 125, `Pan kanan harus terbatas & tidak 360°, aktual: ${right1}°`);
                    await dragTourStage(page, cBox, -700, 0, { mobile: false });
                    const right2 = parseCurvedDegrees((await inspectTourState(page)).compassText);
                    assert.ok(Math.abs(right2 - right1) <= 2, `Pan kanan ke-2 harus ter-clamp di batas kanan (${right1}° vs ${right2}°)`);
                    await assertCanvasNonBlank(canvasLoc);
                    await maybeSaveScreenshot(tourSection, 'public-1520x336-desktop-right.png');

                    // Reset pandangan kembali ke 0°
                    await tourSection.locator('button[aria-label="Atur ulang sudut pandang"]').first().click();
                    await page.waitForTimeout(450);

                    // Verifikasi proporsi alami pada Foto Proporsional (~4.52:1) & sinkronisasi posisi hotspot (±2%)
                    await tourSection.getByRole('button', { name: /Foto Proporsional/i }).first().click();
                    const propImg = tourSection.locator(`img[src*="${uploadedStripUrl}"]`).first();
                    await propImg.waitFor({ state: 'visible', timeout: 10000 });
                    await page.waitForFunction((u) => {
                        const el = document.querySelector(`#cluster-tour-360 img[src*="${u}"]`);
                        return Boolean(el && el.complete && el.naturalWidth >= 1000 && el.naturalHeight >= 200);
                    }, uploadedStripUrl);

                    const propState = await inspectTourState(page, uploadedStripUrl);
                    const natStripRatio = propState.flatMetrics.naturalWidth / propState.flatMetrics.naturalHeight;
                    assert.ok(
                        Math.abs(propState.flatMetrics.renderedRatio - natStripRatio) <= 0.05,
                        `Rasio proporsional strip harus ~${natStripRatio.toFixed(4)}, aktual: ${propState.flatMetrics.renderedRatio.toFixed(4)}`
                    );

                    const hsPropBox = await tourSection.getByRole('button', { name: 'Masuk Ruang Tujuan' }).first().boundingBox();
                    assert.ok(hsPropBox);
                    const pctX =
                        ((hsPropBox.x + hsPropBox.width / 2 - propState.flatMetrics.left) /
                            propState.flatMetrics.renderedWidth) *
                        100;
                    const pctY =
                        ((hsPropBox.y + hsPropBox.height / 2 - propState.flatMetrics.top) /
                            propState.flatMetrics.renderedHeight) *
                        100;
                    assert.ok(Math.abs(pctX - targetClickX) <= 2, `X publik (${pctX.toFixed(1)}%) harus cocok Admin (${targetClickX}% ± 2%)`);
                    assert.ok(Math.abs(pctY - targetClickY) <= 2, `Y publik (${pctY.toFixed(1)}%) harus cocok Admin (${targetClickY}% ± 2%)`);

                    // Kembali ke Panorama 3D & klik hotspot -> berpindah ke Ruang Tujuan Legacy
                    await tourSection.getByRole('button', { name: /Panorama 3D/i }).first().click();
                    await waitForCurvedCanvasReady(page, '#cluster-tour-360');
                    const hsBtn = tourSection.getByRole('button', { name: 'Masuk Ruang Tujuan' }).first();
                    await hsBtn.waitFor({ state: 'visible', timeout: 10000 });
                    await hsBtn.click();
                    await page.waitForFunction(() => {
                        const txt = document.querySelector('#cluster-tour-360')?.textContent || '';
                        return /Ruang Tujuan Legacy/i.test(txt);
                    });
                },
                { initScript: non360NoFlashInitScript }
            );

            // 5. Public Viewer Mobile (390x844): bebas 360° flash, mode curved non-blank, touch pan terbatas, hotspot clickable
            await withTourPage(
                async (page) => {
                    const res = await browserHelpers.gotoAndWait(page, `/hunian/${testClusterSlug}`, 'domcontentloaded');
                    assert.equal(res.status(), 200);

                    const tourSection = page.locator('#cluster-tour-360');
                    await tourSection.waitFor({ state: 'visible', timeout: 20000 });
                    await tourSection.scrollIntoViewIfNeeded();

                    await waitForCurvedCanvasReady(page, '#cluster-tour-360');
                    const flashed = await page.evaluate(() => Boolean(window.__e2e360FlashDetected));
                    assert.equal(flashed, false, 'Mobile viewer tidak boleh menampilkan flash bola 360°');

                    const canvasLoc = tourSection.locator('canvas').first();
                    await assertCanvasNonBlank(canvasLoc);
                    await assertTopBarControlsInsideCard(page, '#cluster-tour-360');
                    await maybeSaveScreenshot(tourSection, 'public-1520x336-mobile-center.png');

                    const cBox = await canvasLoc.boundingBox();
                    assert.ok(cBox);
                    await dragTourStage(page, cBox, 300, 0, { mobile: true });
                    await dragTourStage(page, cBox, 300, 0, { mobile: true });
                    const mLeft1 = parseCurvedDegrees((await inspectTourState(page)).compassText);
                    assert.ok(mLeft1 !== null && mLeft1 < -15 && mLeft1 > -125, `Mobile pan kiri harus terbatas, aktual: ${mLeft1}°`);
                    await dragTourStage(page, cBox, 300, 0, { mobile: true });
                    const mLeft2 = parseCurvedDegrees((await inspectTourState(page)).compassText);
                    assert.ok(Math.abs(mLeft2 - mLeft1) <= 2, `Mobile pan kiri harus ter-clamp (${mLeft1}° vs ${mLeft2}°)`);
                    await maybeSaveScreenshot(tourSection, 'public-1520x336-mobile-left.png');

                    await dragTourStage(page, cBox, -300, 0, { mobile: true });
                    await dragTourStage(page, cBox, -300, 0, { mobile: true });
                    await dragTourStage(page, cBox, -300, 0, { mobile: true });
                    await dragTourStage(page, cBox, -300, 0, { mobile: true });
                    await dragTourStage(page, cBox, -300, 0, { mobile: true });
                    const mRight1 = parseCurvedDegrees((await inspectTourState(page)).compassText);
                    assert.ok(mRight1 !== null && mRight1 > 15 && mRight1 < 125, `Mobile pan kanan harus terbatas, aktual: ${mRight1}°`);
                    await dragTourStage(page, cBox, -300, 0, { mobile: true });
                    const mRight2 = parseCurvedDegrees((await inspectTourState(page)).compassText);
                    assert.ok(Math.abs(mRight2 - mRight1) <= 2, `Mobile pan kanan harus ter-clamp (${mRight1}° vs ${mRight2}°)`);
                    await maybeSaveScreenshot(tourSection, 'public-1520x336-mobile-right.png');

                    // Reset ke 0°, geser ke arah hotspot (+30° karena FOV horizontal mobile ~39°), & klik hotspot
                    await tourSection.locator('button[aria-label="Atur ulang sudut pandang"]').first().click();
                    await page.waitForFunction(() => {
                        const txt = document.querySelector('#cluster-tour-360')?.textContent || '';
                        return /Sudut:\s*0°/i.test(txt);
                    }, null, { timeout: 10000 });
                    await dragTourStage(page, cBox, -170, 0, { mobile: true });
                    await canvasLoc.evaluate((el) => el.scrollIntoView({ block: 'center' }));
                    await page.waitForFunction(() => {
                        const btn = document.querySelector('#cluster-tour-360 button[aria-label="Masuk Ruang Tujuan"]');
                        if (!btn) return false;
                        const cs = window.getComputedStyle(btn);
                        return Number(cs.opacity) > 0.9 && cs.pointerEvents === 'auto';
                    }, null, { timeout: 10000 });
                    const hsBtn = tourSection.getByRole('button', { name: 'Masuk Ruang Tujuan' }).first();
                    await hsBtn.click();
                    await page.waitForFunction(() => {
                        const txt = document.querySelector('#cluster-tour-360')?.textContent || '';
                        return /Ruang Tujuan Legacy/i.test(txt);
                    });
                },
                { mobile: true, initScript: non360NoFlashInitScript }
            );
        } finally {
            await cleanup.runAll();
        }
    });

    // -----------------------------------------------------------------------
    // SKENARIO B2: Portrait (720×808) & 4:3 (800×600) + Transisi 360° -> Portrait Flat
    // -----------------------------------------------------------------------
    it('Skenario B2: Portrait (720×808) otomatis flat (termasuk transisi dari 360° tanpa sphere glide) dan 4:3 (800×600) otomatis curved', async () => {
        const runId = isolationHelpers.createRunId();
        const cleanup = new isolationHelpers.CleanupStack();
        const { token } = await apiHelpers.loginAdmin();

        const testClusterSlug = `klaster-rasio-${runId}`;
        const testUnitName = `UNIT RASIO VARIASI ${runId}`;

        try {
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
                tagline: 'Klaster uji rasio portrait, 360, dan 4:3',
                description: 'Klaster pengujian transisi 360° -> portrait flat -> 4:3 curved.',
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
            const pano360Url = '/assets/panoramas/real/pano-real-teras.jpg'; // 4096x2048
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
                        id: `room-360-start-${runId}`,
                        name: 'Ruang 360 Awal',
                        description: 'Panorama 360 penuh sebelum transisi ke portrait flat',
                        initial_yaw: 0,
                        panorama_image: pano360Url,
                        view_mode: null,
                        floor_level: 1,
                        floor_label: 'Lantai 1',
                        zone: 'outdoor',
                        floorplan_x: 20,
                        floorplan_y: 75,
                        hotspots: [
                            {
                                id: `hs-360-to-port-${runId}`,
                                label: 'Ke Ruang Portrait',
                                target_room_id: `room-portrait-${runId}`,
                                yaw: 0,
                                pitch: -6,
                                kind: 'walk',
                            },
                        ],
                    },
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
                        floorplan_x: 45,
                        floorplan_y: 60,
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
                        floorplan_x: 72,
                        floorplan_y: 40,
                        hotspots: [],
                    },
                ],
            });
            assert.equal(unitRes.status, 201);
            const unitId = unitRes.json.data.id;
            cleanup.push(() => apiHelpers.deleteResource(`/api/v1/admin/unit-types/${unitId}`, token), 'hapus unit rasio');

            // 1. Cek Admin PanoramaHotspotPicker untuk Portrait (flat 720/808) dan 4:3 (curved 800/600)
            await withTourPage(async (page) => {
                await browserHelpers.loginAdminUi(page);
                await browserHelpers.gotoAndWait(page, '/admin/units', 'domcontentloaded');

                const row = page.locator('tr').filter({ hasText: testUnitName }).first();
                await row.waitFor({ state: 'visible' });
                await row.getByRole('button', { name: /^Edit$/i }).click();
                await page.getByRole('button', { name: /Tur Virtual 360°/i }).click();

                // Pilih Ruang Portrait (targetkan header akordeon [role="button"] agar tidak mengenai <option> select!)
                await page.locator('[role="button"]').filter({ hasText: 'Ruang Portrait' }).first().click();
                const portraitPickerImg = page.locator(`[data-picker-mode="flat"] img[src*="${portraitUrl}"]`).first();
                await portraitPickerImg.waitFor({ state: 'visible', timeout: 10000 });
                await page.waitForFunction((u) => {
                    const el = document.querySelector(`[data-picker-mode="flat"] img[src*="${u}"]`);
                    return Boolean(el && el.complete && el.naturalWidth === 720);
                }, portraitUrl);

                const pBox = await portraitPickerImg.boundingBox();
                assert.ok(pBox && pBox.height > 0);
                assert.ok(
                    Math.abs(pBox.width / pBox.height - 720 / 808) <= 0.02,
                    `Picker portrait harus berasio ${(720 / 808).toFixed(4)} ± 0.02`
                );

                // Pilih Ruang 4:3 -> harus mode curved & berasio 4:3
                await page.locator('[role="button"]').filter({ hasText: 'Ruang 4:3' }).first().click();
                const picker4x3Img = page.locator(`[data-picker-mode="curved"] img[src*="${url4x3}"]`).first();
                await picker4x3Img.waitFor({ state: 'visible', timeout: 10000 });
                await page.waitForFunction((u) => {
                    const el = document.querySelector(`[data-picker-mode="curved"] img[src*="${u}"]`);
                    return Boolean(el && el.complete && el.naturalWidth === 800);
                }, url4x3);

                const box43 = await picker4x3Img.boundingBox();
                assert.ok(box43 && box43.height > 0);
                assert.ok(
                    Math.abs(box43.width / box43.height - 4 / 3) <= 0.02,
                    `Picker 4:3 harus berasio 1.3333 ± 0.02, aktual: ${(box43.width / box43.height).toFixed(4)}`
                );
            });

            // 2. Cek UI Publik: 360° -> Portrait Flat (tanpa sphere glide!) -> 4:3 Curved
            await withTourPage(
                async (page) => {
                    await browserHelpers.gotoAndWait(page, `/hunian/${testClusterSlug}`, 'domcontentloaded');
                    const tourSection = page.locator('#cluster-tour-360');
                    await tourSection.waitFor({ state: 'visible', timeout: 20000 });

                    // Pastikan Room 1 aktif di mode 360°
                    await page.waitForFunction(() => {
                        const sec = document.querySelector('#cluster-tour-360');
                        const canvas = sec?.querySelector('canvas');
                        const txt = sec?.textContent || '';
                        return Boolean(canvas && canvas.width > 0 && /0°\s*U/i.test(txt) && !/Menyiapkan panorama 4K/i.test(txt));
                    }, null, { timeout: 20000 });

                    // Pasang observer untuk memastikan badge glide "· Melangkah" TIDAK muncul saat transisi ke Portrait flat
                    await page.evaluate(() => {
                        window.__e2eSawGlideBadge = false;
                        const target = document.querySelector('#cluster-tour-360');
                        const obs = new MutationObserver(() => {
                            if (/·\s*Melangkah/.test(target?.textContent || '')) {
                                window.__e2eSawGlideBadge = true;
                            }
                        });
                        if (target) {
                            obs.observe(target, { childList: true, subtree: true, characterData: true });
                        }
                    });

                    // Klik hotspot menuju Ruang Portrait
                    const toPortBtn = tourSection.getByRole('button', { name: 'Ke Ruang Portrait' }).first();
                    await toPortBtn.waitFor({ state: 'visible', timeout: 10000 });
                    await toPortBtn.click();

                    const portraitImg = tourSection.locator(`img[src*="${portraitUrl}"]`).first();
                    await portraitImg.waitFor({ state: 'visible', timeout: 15000 });
                    await page.waitForFunction((u) => {
                        const el = document.querySelector(`#cluster-tour-360 img[src*="${u}"]`);
                        return Boolean(el && el.complete && el.naturalWidth === 720);
                    }, portraitUrl);

                    const sawGlide = await page.evaluate(() => Boolean(window.__e2eSawGlideBadge));
                    assert.equal(sawGlide, false, 'Transisi dari ruangan 360° menuju Portrait flat TIDAK boleh memicu sphere glide');

                    const portState = await inspectTourState(page, portraitUrl);
                    assert.equal(portState.hasActiveCanvas, false, 'Portrait 720x808 harus merender mode flat tanpa canvas WebGL');
                    assert.ok(Math.abs(portState.flatMetrics.renderedRatio - 720 / 808) <= 0.02);
                    assert.ok(Math.abs(portState.flatMetrics.scaleX - 1) <= 0.01);

                    // Klik hotspot menuju Ruang 4:3 -> otomatis curved!
                    await tourSection.getByRole('button', { name: 'Ke Ruang 4:3' }).first().click();
                    await waitForCurvedCanvasReady(page, '#cluster-tour-360');

                    const state4x3Curved = await inspectTourState(page);
                    assert.equal(state4x3Curved.hasActiveCanvas, true, 'Foto 4:3 (800x600) harus otomatis mode curved (WebGL canvas aktif)');
                    assert.equal(state4x3Curved.hudMode, 'curved');
                    assert.equal(state4x3Curved.hasEnabled360ToggleButton, false);

                    // Cek toggle Foto Proporsional pada 4:3 -> 1.3333 ± 0.02
                    await tourSection.getByRole('button', { name: /Foto Proporsional/i }).first().click();
                    const img4x3 = tourSection.locator(`img[src*="${url4x3}"]`).first();
                    await img4x3.waitFor({ state: 'visible', timeout: 15000 });
                    const state4x3Flat = await inspectTourState(page, url4x3);
                    assert.equal(state4x3Flat.hasActiveCanvas, false);
                    assert.ok(
                        Math.abs(state4x3Flat.flatMetrics.renderedRatio - 4 / 3) <= 0.02,
                        `Rasio 4:3 Foto Proporsional (${state4x3Flat.flatMetrics.renderedRatio.toFixed(4)}) harus cocok 1.3333`
                    );
                }
            );
        } finally {
            await cleanup.runAll();
        }
    });

    // -----------------------------------------------------------------------
    // SKENARIO C: Preservasi Panorama 360° TYPE RAFANDRA + Live Strip TYPE TANAKA & Perpindahan Unit
    // -----------------------------------------------------------------------
    it('Skenario C1: TYPE RAFANDRA (4096×2048 360°) di / dan /hunian/type-rafandra terbuka otomatis mode 360° View, canvas WebGL non-blank, Kompas 0° U & Putar tampil, dan hotspot lantai glide mulus', async () => {
        await withTourPage(async (page) => {
            await browserHelpers.gotoAndWait(page, '/', 'domcontentloaded');
            const tourSection = page.locator('#tur-360');
            await tourSection.waitFor({ state: 'visible', timeout: 20000 });
            await tourSection.scrollIntoViewIfNeeded();

            const rafTab = tourSection.getByRole('button', { name: /TYPE RAFANDRA/i }).first();
            await rafTab.click();

            await page.waitForFunction(() => {
                const sec = document.querySelector('#tur-360');
                const canvas = sec?.querySelector('canvas');
                const txt = sec?.textContent || '';
                return Boolean(canvas && canvas.width > 0 && /0°\s*U/i.test(txt) && !/Menyiapkan panorama 4K/i.test(txt));
            }, null, { timeout: 25000 });
            await page.waitForTimeout(300);

            const state = await inspectTourState(page);
            assert.equal(state.hasActiveCanvas, true, 'TYPE RAFANDRA harus mengaktifkan <canvas> WebGL 360°');
            assert.equal(state.hudMode, '360', `TYPE RAFANDRA harus memakai kompas 360°, aktual: "${state.compassText}"`);
            assert.equal(state.hasEnabled360ToggleButton, true, 'Tombol 360° View harus aktif pada TYPE RAFANDRA');
            assert.equal(state.flatMetrics, null, 'Mode datar <img> tidak boleh tampil untuk TYPE RAFANDRA 360°');

            await assertCanvasNonBlank(tourSection.locator('canvas').first());

            await tourSection.getByText(/0°\s*U/i).first().waitFor({ state: 'visible' });
            await tourSection.getByRole('button', { name: /Putar/i }).first().waitFor({ state: 'visible' });

            const hsBtn = tourSection.locator('button[aria-label="Maju ke Depan Pintu Utama"]').first();
            await hsBtn.waitFor({ state: 'visible', timeout: 10000 });
            await hsBtn.click();

            await page.waitForFunction(() => {
                const txt = document.querySelector('#tur-360')?.textContent || '';
                return /Depan Pintu Utama/i.test(txt);
            }, null, { timeout: 15000 });
        });

        await withTourPage(async (page) => {
            const res = await browserHelpers.gotoAndWait(page, '/hunian/type-rafandra', 'domcontentloaded');
            assert.equal(res.status(), 200);

            const tourSection = page.locator('#cluster-tour-360');
            await tourSection.waitFor({ state: 'visible', timeout: 20000 });
            await tourSection.scrollIntoViewIfNeeded();

            await page.waitForFunction(() => {
                const sec = document.querySelector('#cluster-tour-360');
                const canvas = sec?.querySelector('canvas');
                const txt = sec?.textContent || '';
                return Boolean(canvas && canvas.width > 0 && /0°\s*U/i.test(txt) && !/Menyiapkan panorama 4K/i.test(txt));
            }, null, { timeout: 25000 });
            await page.waitForTimeout(300);

            const state = await inspectTourState(page);
            assert.equal(state.hasActiveCanvas, true, '/hunian/type-rafandra harus aktif di mode 360° WebGL');
            assert.equal(state.hudMode, '360');
            await assertCanvasNonBlank(tourSection.locator('canvas').first());
        });
    });

    it('Skenario C2: Perpindahan antar-unit (TYPE RAFANDRA -> TYPE GHANIA -> TYPE TANAKA -> TYPE RAFANDRA) mereset activeRoomId ke 01 & initial_yaw akurat', async () => {
        await withTourPage(async (page) => {
            await browserHelpers.gotoAndWait(page, '/', 'domcontentloaded');
            const tourSection = page.locator('#tur-360');
            await tourSection.waitFor({ state: 'visible', timeout: 20000 });
            await tourSection.scrollIntoViewIfNeeded();

            // Mulai dari TYPE RAFANDRA (360°), pindah ke ruangan ke-3 (Ruang Tamu & Area Tangga, initial_yaw = 10)
            await tourSection.getByRole('button', { name: /TYPE RAFANDRA/i }).first().click();
            await page.waitForTimeout(350);
            await tourSection.getByRole('button', { name: /03\.\s*Ruang Tamu/i }).first().click();
            await page.waitForFunction(() => /03/.test(document.querySelector('#tur-360')?.textContent || ''));

            // Pindah ke TYPE GHANIA -> harus reset ke ruangan 01 (Fasad Depan Unit Ghania) dalam mode curved
            await tourSection.getByRole('button', { name: /TYPE GHANIA/i }).first().click();
            await waitForCurvedCanvasReady(page, '#tur-360');
            const ghaniaText = await tourSection.innerText();
            assert.match(ghaniaText, /Lantai 1\s*·\s*01/i, 'Pindah ke TYPE GHANIA harus reset ke ruangan 01');
            assert.match(ghaniaText, /Fasad Depan Unit Ghania/i);
            assert.match(ghaniaText, /Sudut:\s*0°\s*·\s*Panorama\s*Melengkung/i, 'Kompas TYPE GHANIA harus reset ke 0° Panorama Melengkung');

            // Pindah ke TYPE TANAKA -> harus reset ke ruangan ke-1 (01. Teras & Carport Depan)
            await tourSection.getByRole('button', { name: /TYPE TANAKA/i }).first().click();
            await page.waitForFunction(() => {
                const sec = document.querySelector('#tur-360');
                const txt = sec?.textContent || '';
                const canvas = sec?.querySelector('canvas');
                const parentOp = canvas?.parentElement ? Number(window.getComputedStyle(canvas.parentElement).opacity) : 0;
                return /Lantai 1\s*·\s*01/.test(txt) && /Teras\s*&\s*Carport\s*Depan/i.test(txt) && parentOp > 0.5;
            }, null, { timeout: 20000 });

            // Pindah ke ruangan ke-2 (room-pintu yang ID-nya sama dengan TYPE RAFANDRA)
            await tourSection.getByRole('button', { name: /02\.\s*Depan Pintu Utama/i }).first().click();
            await page.waitForFunction(() => /Lantai 1\s*·\s*02/.test(document.querySelector('#tur-360')?.textContent || ''));

            // Pindah langsung dari TYPE TANAKA (room-pintu) ke TYPE RAFANDRA -> wajib reset ke 01 & 0° U!
            await tourSection.getByRole('button', { name: /TYPE RAFANDRA/i }).first().click();
            await page.waitForFunction(() => {
                const txt = document.querySelector('#tur-360')?.textContent || '';
                return /Lantai 1\s*·\s*01/.test(txt) && /Teras\s*&\s*Carport\s*Depan/i.test(txt) && /0°\s*U/i.test(txt);
            }, null, { timeout: 20000 });
        });
    });
});
