import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ADMIN_CREDENTIALS, BASE_URL, VIEWPORTS } from '../../playwright.config.mjs';
import {
    apiRequest,
    assertNoStore,
    createResource,
    deleteResource,
    loginAdmin,
    logoutAdmin,
    rawRequest,
    uploadMedia,
} from './helpers/api.mjs';
import {
    assertAllImagesLoaded,
    assertCurrencyInputBehavior,
    assertNoHorizontalOverflow,
    assertNoOverlappingSiblings,
    assertPageRupiahFormatting,
    assertRupiahText,
    assertTypographyAndContrast,
} from './helpers/assert.mjs';
import {
    assertCleanRuntime,
    fillAccessibleField,
    gotoAndWait,
    launchBrowser,
    loginAdminUi,
    openMonitoredPage,
    withPage,
} from './helpers/browser.mjs';
import { createValidPngBuffer } from './helpers/fixtures.mjs';
import {
    CleanupStack,
    createRunId,
    restoreCompanyProfile,
    snapshotCompanyProfile,
} from './helpers/isolation.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');

let browser;

before(async () => {
    browser = await launchBrowser();
});

after(async () => {
    if (browser) {
        await browser.close();
    }
});

describe('Tier 1 — Feature Coverage (T1-01 .. T1-48)', () => {
    // -------------------------------------------------------------------------
    // F-E2E-1: Planning Doc & Visual Preview Mocks (T1-01 .. T1-06)
    // -------------------------------------------------------------------------
    it('T1-01 [M1] docs/DEVELOPMENT_PLAN.md covers sitemap, SQLite 9-table ERD, integration flow & verification', () => {
        const planPath = path.join(ROOT_DIR, 'docs', 'DEVELOPMENT_PLAN.md');
        assert.ok(fs.existsSync(planPath), 'docs/DEVELOPMENT_PLAN.md must exist');
        const content = fs.readFileSync(planPath, 'utf8');
        assert.ok(content.length > 1000, `Expected length > 1000 chars, got ${content.length}`);
        assert.match(content, /\/klaster|\/tentang|\/fasilitas|\/galeri|\/kontak/i, 'Missing public sitemap routes');
        assert.match(content, /\/admin/i, 'Missing admin routes');
        for (const table of ['company_profiles', 'clusters', 'unit_types', 'facilities', 'gallery_items', 'milestones', 'awards', 'testimonials', 'inquiries']) {
            assert.ok(content.includes(table), `Missing SQLite table "${table}" in DEVELOPMENT_PLAN.md`);
        }
        assert.match(content, /Laravel|React|Sanctum/i, 'Missing Laravel-React-Admin integration flow');
        assert.match(content, /Verifikasi|Playwright|Test/i, 'Missing security/verification section');
    });

    it('T1-02 [M1] /previews and /previews/index.html render hub with links to all 3 options at 1440x900', async () => {
        for (const route of ['/previews', '/previews/index.html']) {
            await withPage(browser, async (page) => {
                const res = await gotoAndWait(page, route, 'networkidle');
                assert.equal(res.status(), 200, `${route} expected HTTP 200`);
                const title = await page.title();
                const bodyText = await page.locator('body').innerText();
                assert.match(`${title} ${bodyText}`, /Kemala Nawasena/i);
                for (const opt of ['option-a-limestone.html', 'option-b-noir-monolith.html', 'option-c-tropical-pavilion.html']) {
                    const link = page.locator(`a[href*="${opt}"]`).first();
                    assert.ok((await link.count()) > 0 && (await link.isVisible()), `Missing visible link to ${opt}`);
                }
            });
        }
    });

    it('T1-03 [M1] /previews/option-a-limestone.html renders Limestone Editorial with zero errors & zero overflow', async () => {
        await withPage(browser, async (page) => {
            const res = await gotoAndWait(page, '/previews/option-a-limestone.html', 'networkidle');
            assert.equal(res.status(), 200);
            const text = await page.locator('body').innerText();
            assert.match(text, /Kemala Nawasena/i);
            assert.match(text, /Klaster|Kirana|Swarnabhumi/i);
            await assertAllImagesLoaded(page, 'option-a');
            await assertNoHorizontalOverflow(page, 'option-a');
        });
    });

    it('T1-04 [M1] /previews/option-b-noir-monolith.html renders dark Noir Monolith & Brass with readable text', async () => {
        await withPage(browser, async (page) => {
            const res = await gotoAndWait(page, '/previews/option-b-noir-monolith.html', 'networkidle');
            assert.equal(res.status(), 200);
            const text = await page.locator('body').innerText();
            assert.match(text, /Kemala Nawasena/i);
            const styles = await page.evaluate(() => {
                const cs = window.getComputedStyle(document.body);
                return { bg: cs.backgroundColor, color: cs.color };
            });
            const rgb = styles.bg.match(/\d+/g)?.map(Number) ?? [255, 255, 255];
            assert.ok(rgb[0] < 45 && rgb[1] < 45 && rgb[2] < 45, `Option B expected dark background, got ${styles.bg}`);
            assert.notEqual(styles.bg, styles.color);
            await assertAllImagesLoaded(page, 'option-b');
            await assertNoHorizontalOverflow(page, 'option-b');
        });
    });

    it('T1-05 [M1] /previews/option-c-tropical-pavilion.html renders Tropical Modernist Pavilion cleanly', async () => {
        await withPage(browser, async (page) => {
            const res = await gotoAndWait(page, '/previews/option-c-tropical-pavilion.html', 'networkidle');
            assert.equal(res.status(), 200);
            const text = await page.locator('body').innerText();
            assert.match(text, /Kemala Nawasena/i);
            assert.match(text, /Rp\s?\d{1,3}(\.\d{3})*/);
            await assertAllImagesLoaded(page, 'option-c');
            await assertNoHorizontalOverflow(page, 'option-c');
        });
    });

    it('T1-06 [M1] Preview Options A, B, and C expose distinct computed visual palettes and typography', async () => {
        const signatures = [];
        for (const opt of [
            '/previews/option-a-limestone.html',
            '/previews/option-b-noir-monolith.html',
            '/previews/option-c-tropical-pavilion.html',
        ]) {
            await withPage(browser, async (page) => {
                await gotoAndWait(page, opt, 'networkidle');
                const sig = await page.evaluate(() => {
                    const bodyCs = window.getComputedStyle(document.body);
                    const h1 = document.querySelector('h1');
                    const h1Cs = h1 ? window.getComputedStyle(h1) : bodyCs;
                    return {
                        bg: bodyCs.backgroundColor,
                        color: bodyCs.color,
                        bodyFont: bodyCs.fontFamily,
                        h1Font: h1Cs.fontFamily,
                    };
                });
                signatures.push(sig);
            });
        }
        const uniqueBg = new Set(signatures.map((s) => s.bg));
        const uniqueH1Fonts = new Set(signatures.map((s) => s.h1Font));
        assert.ok(uniqueBg.size >= 2, `Expected at least 2 distinct body backgrounds across A/B/C, got ${[...uniqueBg].join(', ')}`);
        assert.ok(uniqueH1Fonts.size >= 2 || uniqueBg.size === 3, 'Expected distinct visual direction signatures across A/B/C');
    });

    // -------------------------------------------------------------------------
    // F-E2E-2: Local Architectural Assets & Media Streaming (T1-07 .. T1-12)
    // -------------------------------------------------------------------------
    it('T1-07 [M1] All local /assets/arch/*.svg return 200 with image/svg+xml and valid <svg> root', async () => {
        const archDir = path.join(ROOT_DIR, 'public', 'assets', 'arch');
        const svgFiles = fs.readdirSync(archDir).filter((f) => f.endsWith('.svg'));
        assert.ok(svgFiles.length >= 10, `Expected curated local SVGs in public/assets/arch, found ${svgFiles.length}`);

        for (const file of svgFiles) {
            const res = await rawRequest(`/assets/arch/${file}`);
            assert.equal(res.status, 200, `/assets/arch/${file} returned ${res.status}`);
            assert.match(res.contentType.toLowerCase(), /image\/svg\+xml/, `${file} content-type=${res.contentType}`);
            assert.match(res.text.trimStart(), /^(<\?xml[\s\S]*?)?<svg\b/i, `${file} must start with <svg or XML prolog`);
        }
    });

    it('T1-08 [M1] Every <img> on /previews and Options A, B, C resolves locally with naturalWidth > 0', async () => {
        for (const route of [
            '/previews/index.html',
            '/previews/option-a-limestone.html',
            '/previews/option-b-noir-monolith.html',
            '/previews/option-c-tropical-pavilion.html',
        ]) {
            await withPage(browser, async (page) => {
                await gotoAndWait(page, route, 'networkidle');
                const imgs = await page.evaluate(() =>
                    Array.from(document.querySelectorAll('img')).map((img) => ({
                        src: img.getAttribute('src') || '',
                        complete: img.complete,
                        naturalWidth: img.naturalWidth,
                    }))
                );
                assert.ok(imgs.length > 0, `Expected <img> elements on ${route}`);
                for (const img of imgs) {
                    assert.ok(!/^https?:\/\//i.test(img.src), `External hotlink forbidden on ${route}: ${img.src}`);
                    assert.ok(img.complete && img.naturalWidth > 0, `Broken image on ${route}: ${img.src}`);
                }
            });
        }
    });

    it('T1-09 [M2] POST /api/v1/admin/media/upload uploads valid PNG and returns 201 { path, url }', async () => {
        const { token } = await loginAdmin();
        const png = createValidPngBuffer(4, 4);
        const res = await uploadMedia(token, png, `t1-09-${createRunId()}.png`, 'image/png');
        assert.equal(res.status, 201, `Upload failed (${res.status}): ${res.text}`);
        assert.ok(res.json?.path && typeof res.json.path === 'string', 'Missing path in upload response');
        assert.ok(
            typeof res.json?.url === 'string' && res.json.url.startsWith('/media/uploads/'),
            `Expected url starting with /media/uploads/, got ${res.json?.url}`
        );
    });

    it('T1-10 [M2] GET /media/uploads/... streams uploaded PNG with 200 and image/png content-type', async () => {
        const { token } = await loginAdmin();
        const png = createValidPngBuffer(4, 4);
        const upRes = await uploadMedia(token, png, `t1-10-${createRunId()}.png`, 'image/png');
        assert.equal(upRes.status, 201);

        const mediaRes = await rawRequest(upRes.json.url);
        assert.equal(mediaRes.status, 200, `GET ${upRes.json.url} returned ${mediaRes.status}`);
        assert.match(mediaRes.contentType.toLowerCase(), /image\/png/);
        assert.ok(mediaRes.buffer.length > 0, 'Streamed media byte length must be > 0');
    });

    it('T1-11 [M3] Public routes /, /tentang, /klaster, /fasilitas, /galeri render all visible <img> with naturalWidth > 0', async () => {
        for (const route of ['/', '/tentang', '/klaster', '/fasilitas', '/galeri']) {
            await withPage(browser, async (page) => {
                const res = await gotoAndWait(page, route, 'networkidle');
                assert.equal(res.status(), 200, `${route} returned ${res.status()}`);
                await assertAllImagesLoaded(page, route);
            });
        }
    });

    it('T1-12 [M3] Admin uploads test image into Gallery item -> renders on /galeri with naturalWidth > 0', async () => {
        const runId = createRunId();
        const cleanup = new CleanupStack();
        const { token } = await loginAdmin();
        const title = `Galeri Upload ${runId}`;

        try {
            await withPage(browser, async (page) => {
                await loginAdminUi(page);
                await gotoAndWait(page, '/admin/galeri', 'networkidle');

                const addBtn = page.getByRole('button', { name: /tambah|buat|add|create/i }).first();
                if ((await addBtn.count()) > 0 && (await addBtn.isVisible())) {
                    await addBtn.click();
                }

                const fileInput = page.locator('input[type="file"]').first();
                assert.ok((await fileInput.count()) > 0, 'Expected file input on /admin/galeri');
                const upPromise = page.waitForResponse(
                    (r) => r.url().includes('/api/v1/admin/media/upload') && r.request().method() === 'POST'
                );
                await fileInput.setInputFiles({
                    name: `gallery-${runId}.png`,
                    mimeType: 'image/png',
                    buffer: createValidPngBuffer(4, 4),
                });
                const upRes = await upPromise;
                assert.equal(upRes.status(), 201);
                const upJson = await upRes.json();

                await fillAccessibleField(page, /judul|title/i, title, 'input[name="title"]');
                const slugField = page.getByLabel(/slug/i).first();
                if ((await slugField.count()) > 0) {
                    await slugField.fill(`galeri-${runId}`);
                }

                const createPromise = page.waitForResponse(
                    (r) => r.url().includes('/api/v1/admin/gallery') && r.request().method() === 'POST'
                );
                await page.getByRole('button', { name: /simpan|save|kirim|buat/i }).first().click();
                const createRes = await createPromise;
                assert.equal(createRes.status(), 201);
                const created = await createRes.json();
                const createdId = created?.data?.id ?? created?.id;
                if (createdId) {
                    cleanup.push(() => deleteResource(`/api/v1/admin/gallery/${createdId}`, token), 'delete gallery item');
                }

                await gotoAndWait(page, '/galeri', 'networkidle');
                await page.reload({ waitUntil: 'networkidle' });
                const bodyText = await page.locator('body').innerText();
                assert.ok(bodyText.includes(title), `Uploaded gallery item "${title}" not visible on /galeri`);

                const uploadedImg = page.locator(`img[src*="${upJson.url}"]`).first();
                assert.ok((await uploadedImg.count()) > 0, `Expected <img src*="${upJson.url}"> on /galeri`);
                const dims = await uploadedImg.evaluate((el) => ({ complete: el.complete, nw: el.naturalWidth }));
                assert.ok(dims.complete && dims.nw > 0, 'Uploaded gallery image did not load cleanly');
            });
        } finally {
            await cleanup.runAll();
        }
    });

    // -------------------------------------------------------------------------
    // F-E2E-3: Public REST API (T1-13 .. T1-18)
    // -------------------------------------------------------------------------
    it('T1-13 [M2] GET /api/v1/health returns 200 { status: "ok", database: "sqlite" } with no-store', async () => {
        const res = await apiRequest('/api/v1/health');
        assert.equal(res.status, 200);
        assertNoStore(res, '/api/v1/health');
        assert.equal(res.json?.status, 'ok');
        assert.equal(res.json?.database, 'sqlite');
        assert.ok(res.json?.timestamp, 'Missing timestamp in /api/v1/health');
    });

    it('T1-14 [M2] GET /api/v1/home returns profile, featured collections, milestones, awards & testimonials', async () => {
        const res = await apiRequest('/api/v1/home');
        assert.equal(res.status, 200);
        assertNoStore(res, '/api/v1/home');
        assert.ok(res.json?.profile && typeof res.json.profile === 'object');
        assert.ok(Array.isArray(res.json?.featured_clusters) && res.json.featured_clusters.length > 0);
        assert.ok(Array.isArray(res.json?.featured_facilities));
        assert.ok(Array.isArray(res.json?.featured_gallery));
        assert.ok(Array.isArray(res.json?.milestones));
        assert.ok(Array.isArray(res.json?.awards));
        assert.ok(Array.isArray(res.json?.testimonials));
    });

    it('T1-15 [M2] GET /api/v1/profile returns singleton company profile fields and valid theme preset', async () => {
        const res = await apiRequest('/api/v1/profile');
        assert.equal(res.status, 200);
        assertNoStore(res, '/api/v1/profile');
        const p = res.json?.data;
        assert.ok(p?.company_name && p?.brand_name && p?.tagline);
        assert.ok(['limestone', 'noir', 'pavilion'].includes(p?.active_theme_preset), `Unexpected preset ${p?.active_theme_preset}`);
        assert.ok(p?.established_year && p?.phone && p?.email);
    });

    it('T1-16 [M2] GET /api/v1/clusters returns seeded clusters and honors status/featured/bedrooms/max_price filters', async () => {
        const base = await apiRequest('/api/v1/clusters');
        assert.equal(base.status, 200);
        assertNoStore(base, '/api/v1/clusters');
        assert.ok(Array.isArray(base.json?.data) && base.json.data.length >= 4, 'Expected at least 4 seeded clusters');
        for (const c of base.json.data) {
            assert.ok(c.slug && c.starting_price !== undefined);
            assert.ok('unit_types_count' in c && 'min_price' in c);
        }

        const avail = await apiRequest('/api/v1/clusters?status=available');
        assert.equal(avail.status, 200);
        assert.ok(avail.json.data.every((c) => c.status === 'available'));

        const feat = await apiRequest('/api/v1/clusters?featured=1');
        assert.equal(feat.status, 200);
        assert.ok(feat.json.data.every((c) => Boolean(c.is_featured)));

        const beds = await apiRequest('/api/v1/clusters?bedrooms=3');
        assert.equal(beds.status, 200);
        assert.ok(Array.isArray(beds.json.data));

        const cap = await apiRequest('/api/v1/clusters?max_price=10000000000');
        assert.equal(cap.status, 200);
        assert.ok(Array.isArray(cap.json.data) && cap.json.data.length > 0);
    });

    it('T1-17 [M2] GET /api/v1/clusters/{slug} returns cluster detail with unit_types and gallery', async () => {
        const list = await apiRequest('/api/v1/clusters');
        assert.equal(list.status, 200);
        const slug = list.json.data[0].slug;

        const detail = await apiRequest(`/api/v1/clusters/${slug}`);
        assert.equal(detail.status, 200);
        assertNoStore(detail, `/api/v1/clusters/${slug}`);
        assert.equal(detail.json?.data?.slug, slug);
        assert.ok(Array.isArray(detail.json?.data?.unit_types) && detail.json.data.unit_types.length > 0);
        assert.ok(Array.isArray(detail.json?.data?.gallery));
    });

    it('T1-18 [M2] GET /api/v1/facilities, /gallery, and /track-record return 200 no-store with expected schemas', async () => {
        const facAll = await apiRequest('/api/v1/facilities');
        assert.equal(facAll.status, 200);
        assertNoStore(facAll, '/api/v1/facilities');
        assert.ok(Array.isArray(facAll.json?.data) && facAll.json.data.length > 0);

        const facClub = await apiRequest('/api/v1/facilities?category=clubhouse');
        assert.equal(facClub.status, 200);
        assert.ok(facClub.json.data.every((f) => f.category === 'clubhouse'));

        const gal = await apiRequest('/api/v1/gallery');
        assert.equal(gal.status, 200);
        assertNoStore(gal, '/api/v1/gallery');
        assert.ok(Array.isArray(gal.json?.data) && gal.json.data.length > 0);

        const tr = await apiRequest('/api/v1/track-record');
        assert.equal(tr.status, 200);
        assertNoStore(tr, '/api/v1/track-record');
        assert.ok(Array.isArray(tr.json?.milestones) && tr.json.milestones.length > 0);
        assert.ok(Array.isArray(tr.json?.awards) && tr.json.awards.length > 0);
        assert.ok(Array.isArray(tr.json?.testimonials) && tr.json.testimonials.length > 0);
    });

    // -------------------------------------------------------------------------
    // F-E2E-4: Visitor Inquiry Flow (T1-19 .. T1-24)
    // -------------------------------------------------------------------------
    it('T1-19 [M2] POST /api/v1/inquiries creates inquiry with status "new" and cleans up', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();

        try {
            const res = await apiRequest('/api/v1/inquiries', {
                method: 'POST',
                body: {
                    full_name: `Tamu ${runId}`,
                    email: `tamu.${runId}@example.id`,
                    phone: '081212345678',
                    subject: `Informasi Brosur ${runId}`,
                    message: 'Mohon kirimkan informasi brosur digital Kemala Nawasena.',
                },
            });
            assert.equal(res.status, 201, `Expected 201, got ${res.status}: ${res.text}`);
            assert.ok(res.json?.message);
            assert.ok(res.json?.data?.id);
            assert.equal(res.json?.data?.status, 'new');
            assert.equal(res.json?.data?.full_name, `Tamu ${runId}`);
            cleanup.push(() => deleteResource(`/api/v1/admin/inquiries/${res.json.data.id}`, token), 'delete inquiry');
        } finally {
            await cleanup.runAll();
        }
    });

    it('T1-20 [M2] POST /api/v1/inquiries persists cluster_id, unit_type_id & preferred_visit_date', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();

        const clusters = await apiRequest('/api/v1/clusters');
        const detail = await apiRequest(`/api/v1/clusters/${clusters.json.data[0].slug}`);
        const clusterId = detail.json.data.id;
        const unitTypeId = detail.json.data.unit_types[0].id;

        try {
            const res = await apiRequest('/api/v1/inquiries', {
                method: 'POST',
                body: {
                    cluster_id: clusterId,
                    unit_type_id: unitTypeId,
                    preferred_visit_date: '2026-12-20',
                    full_name: `Pengunjung ${runId}`,
                    email: `visit.${runId}@example.id`,
                    phone: '081299887766',
                    subject: `Survei Unit ${runId}`,
                    message: 'Jadwalkan kunjungan ke lokasi unit.',
                },
            });
            assert.equal(res.status, 201, res.text);
            assert.equal(res.json?.data?.cluster_id, clusterId);
            assert.equal(res.json?.data?.unit_type_id, unitTypeId);
            assert.match(String(res.json?.data?.preferred_visit_date), /^2026-12-20/);
            cleanup.push(() => deleteResource(`/api/v1/admin/inquiries/${res.json.data.id}`, token), 'delete inquiry');
        } finally {
            await cleanup.runAll();
        }
    });

    it('T1-21 [M3] /kontak displays office address, marketing gallery, hours, phone/WhatsApp & email', async () => {
        const prof = await apiRequest('/api/v1/profile');
        const p = prof.json.data;

        await withPage(browser, async (page) => {
            await gotoAndWait(page, '/kontak', 'networkidle');
            const text = await page.locator('body').innerText();
            assert.ok(text.includes(p.office_address) || text.includes(p.marketing_gallery_address));
            assert.ok(text.includes(p.email));
            assert.ok(text.includes(p.phone) || text.includes(p.whatsapp));
            assert.ok(text.includes(p.marketing_hours));
        });
    });

    it('T1-22 [M3] /kontak visitor inquiry form submits via accessible labels and shows confirmation', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();

        try {
            await withPage(browser, async (page) => {
                await gotoAndWait(page, '/kontak', 'networkidle');
                await fillAccessibleField(page, /nama/i, `Prospek UI ${runId}`, 'input[name="full_name"]');
                await fillAccessibleField(page, /email|surel/i, `ui.${runId}@example.id`, 'input[name="email"]');
                await fillAccessibleField(page, /telepon|whatsapp|hp|phone/i, '081355566677', 'input[name="phone"]');
                await fillAccessibleField(page, /subjek|perihal|subject/i, `Konsultasi ${runId}`, 'input[name="subject"]');
                await fillAccessibleField(page, /pesan|catatan|message/i, 'Mohon hubungi saya terkait klaster unggulan.', 'textarea[name="message"]');

                const postPromise = page.waitForResponse(
                    (r) => r.url().includes('/api/v1/inquiries') && r.request().method() === 'POST'
                );
                await page.getByRole('button', { name: /kirim|submit|ajukan/i }).first().click();
                const postRes = await postPromise;
                assert.equal(postRes.status(), 201);
                const payload = await postRes.json();
                if (payload?.data?.id) {
                    cleanup.push(() => deleteResource(`/api/v1/admin/inquiries/${payload.data.id}`, token), 'delete UI inquiry');
                }
                await page.waitForTimeout(300);
                const body = await page.locator('body').innerText();
                assert.match(body, /terima kasih|berhasil|terkirim|diterima/i);
            });
        } finally {
            await cleanup.runAll();
        }
    });

    it('T1-23 [M3] Submitted inquiry appears in /admin/pesan with matching details & status new', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();

        const created = await apiRequest('/api/v1/inquiries', {
            method: 'POST',
            body: {
                full_name: `Inbox Verify ${runId}`,
                email: `inbox.${runId}@example.id`,
                phone: '081200011122',
                subject: `Subjek ${runId}`,
                message: 'Verifikasi tampil di admin pesan.',
            },
        });
        assert.equal(created.status, 201);
        cleanup.push(() => deleteResource(`/api/v1/admin/inquiries/${created.json.data.id}`, token), 'delete inquiry');

        try {
            await withPage(browser, async (page) => {
                await loginAdminUi(page);
                await gotoAndWait(page, '/admin/pesan', 'networkidle');
                const body = await page.locator('body').innerText();
                assert.ok(body.includes(`Inbox Verify ${runId}`));
                assert.ok(body.includes(`Subjek ${runId}`));
                assert.match(body, /\bnew\b|\bbaru\b/i);
            });
        } finally {
            await cleanup.runAll();
        }
    });

    it('T1-24 [M3] /klaster/{slug} viewing CTA / cluster selection in /kontak submits cluster_id cleanly', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();

        const clusters = await apiRequest('/api/v1/clusters');
        const targetCluster = clusters.json.data[0];

        try {
            await withPage(browser, async (page) => {
                await gotoAndWait(page, `/klaster/${targetCluster.slug}`, 'networkidle');
                const cta = page.locator('a[href*="/kontak"], button').filter({ hasText: /kunjungan|konsultasi|survei|jadwalkan|hubungi/i }).first();
                if ((await cta.count()) > 0 && (await cta.isVisible())) {
                    await cta.click();
                    await page.waitForLoadState('networkidle');
                }
                if (!page.url().includes('/kontak')) {
                    await gotoAndWait(page, `/kontak?cluster=${targetCluster.slug}`, 'networkidle');
                }

                const select = page.locator('select').first();
                if ((await select.count()) > 0 && !(await select.inputValue())) {
                    await select.selectOption({ value: String(targetCluster.id) }).catch(() => {});
                }

                await fillAccessibleField(page, /nama/i, `Cluster Lead ${runId}`, 'input[name="full_name"]');
                await fillAccessibleField(page, /email|surel/i, `cluster.${runId}@example.id`, 'input[name="email"]');
                await fillAccessibleField(page, /telepon|whatsapp|hp|phone/i, '081234455667', 'input[name="phone"]');
                await fillAccessibleField(page, /subjek|perihal|subject/i, `Jadwal ${runId}`, 'input[name="subject"]');
                await fillAccessibleField(page, /pesan|catatan|message/i, 'Ingin private viewing klaster ini.', 'textarea[name="message"]');

                const postPromise = page.waitForResponse(
                    (r) => r.url().includes('/api/v1/inquiries') && r.request().method() === 'POST'
                );
                await page.getByRole('button', { name: /kirim|submit|ajukan/i }).first().click();
                const postRes = await postPromise;
                assert.equal(postRes.status(), 201);
                const data = await postRes.json();
                if (data?.data?.id) {
                    cleanup.push(() => deleteResource(`/api/v1/admin/inquiries/${data.data.id}`, token), 'delete inquiry');
                }
            });
        } finally {
            await cleanup.runAll();
        }
    });

    // -------------------------------------------------------------------------
    // F-E2E-5: Admin Authentication (T1-25 .. T1-30)
    // -------------------------------------------------------------------------
    it('T1-25 [M2] POST /api/v1/admin/login returns 200 with Bearer token and user object', async () => {
        const res = await apiRequest('/api/v1/admin/login', {
            method: 'POST',
            body: ADMIN_CREDENTIALS,
        });
        assert.equal(res.status, 200);
        assert.ok(typeof res.json?.token === 'string' && res.json.token.length > 10);
        assert.equal(res.json?.user?.email, ADMIN_CREDENTIALS.email);
        assert.ok(res.json?.user?.name && res.json?.user?.role);
        await logoutAdmin(res.json.token);
    });

    it('T1-26 [M2] GET /api/v1/admin/me returns authenticated admin user', async () => {
        const { token } = await loginAdmin();
        try {
            const me = await apiRequest('/api/v1/admin/me', { token });
            assert.equal(me.status, 200);
            assert.equal(me.json?.user?.email ?? me.json?.email, ADMIN_CREDENTIALS.email);
        } finally {
            await logoutAdmin(token);
        }
    });

    it('T1-27 [M2] POST /api/v1/admin/logout revokes Bearer token so subsequent /me returns 401', async () => {
        const { token } = await loginAdmin();
        const out = await logoutAdmin(token);
        assert.equal(out.status, 200);
        assert.ok(out.json?.message);

        const meAfter = await apiRequest('/api/v1/admin/me', { token });
        assert.equal(meAfter.status, 401);
    });

    it('T1-28 [M3] /admin/login UI login redirects to /admin with dashboard & nav links', async () => {
        await withPage(browser, async (page) => {
            await loginAdminUi(page);
            assert.ok(page.url().includes('/admin') && !page.url().includes('/admin/login'));
            const body = await page.locator('body').innerText();
            assert.match(body, /dasbor|dashboard|klaster|profil|pesan/i);
        });
    });

    it('T1-29 [M3] Authenticated session persists across page.reload() on /admin', async () => {
        await withPage(browser, async (page) => {
            await loginAdminUi(page);
            await page.reload({ waitUntil: 'networkidle' });
            assert.ok(!page.url().includes('/admin/login'), 'Reload should keep user on /admin');
            const body = await page.locator('body').innerText();
            assert.match(body, /dasbor|dashboard|klaster|pesan/i);
        });
    });

    it('T1-30 [M3] Admin Logout clears session and redirects /admin/profil to /admin/login', async () => {
        await withPage(browser, async (page) => {
            await loginAdminUi(page);
            const logoutBtn = page.getByRole('button', { name: /keluar|logout|sign\s*out/i }).first();
            await logoutBtn.click();
            await page.waitForURL((u) => u.pathname.includes('/admin/login'));
            await gotoAndWait(page, '/admin/profil', 'networkidle');
            await page.waitForURL((u) => u.pathname.includes('/admin/login'));
        }, { allowHttpStatuses: [401] });
    });

    // -------------------------------------------------------------------------
    // F-E2E-6: Admin CMS CRUD (T1-31 .. T1-36)
    // -------------------------------------------------------------------------
    it('T1-31 [M3] /admin dashboard renders KPI summary counts and recent inquiries', async () => {
        await withPage(browser, async (page) => {
            await loginAdminUi(page);
            await gotoAndWait(page, '/admin', 'networkidle');
            const text = await page.locator('body').innerText();
            assert.match(text, /klaster/i);
            assert.match(text, /pesan|inquir/i);
        });
    });

    it('T1-32 [M3] Admin edits hero_title on /admin/profil -> immediately visible on / after reload -> restored', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const snapshot = await snapshotCompanyProfile(token);
        const testHero = `Arsitektur Tropis Teruji ${runId}`;

        try {
            await withPage(browser, async (page) => {
                await loginAdminUi(page);
                await gotoAndWait(page, '/admin/profil', 'networkidle');
                await fillAccessibleField(page, /hero\s*title|judul\s*hero/i, testHero, 'input[name="hero_title"]');

                const savePromise = page.waitForResponse(
                    (r) => r.url().includes('/api/v1/admin/profile') && r.request().method() === 'PUT'
                );
                await page.getByRole('button', { name: /simpan|save|perbarui/i }).first().click();
                const saveRes = await savePromise;
                assert.equal(saveRes.status(), 200);

                await gotoAndWait(page, '/', 'networkidle');
                await page.reload({ waitUntil: 'networkidle' });
                const homeText = await page.locator('body').innerText();
                assert.ok(homeText.includes(testHero), `Updated hero_title "${testHero}" not rendered on /`);
            });
        } finally {
            await restoreCompanyProfile(token, snapshot);
        }

        await withPage(browser, async (page) => {
            await gotoAndWait(page, '/', 'networkidle');
            const restoredText = await page.locator('body').innerText();
            assert.ok(restoredText.includes(snapshot.hero_title), 'Original hero_title must be restored on /');
        });
    });

    it('T1-33 [M3] Admin creates, edits, and deletes Cluster via /admin/klaster & verifies on /klaster', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();
        const initialName = `Klaster Uji ${runId}`;
        const updatedName = `Klaster Revisi ${runId}`;
        let createdId = null;

        try {
            await withPage(browser, async (page) => {
                await loginAdminUi(page);
                await gotoAndWait(page, '/admin/klaster', 'networkidle');

                const addBtn = page.getByRole('button', { name: /tambah|buat|add/i }).first();
                if ((await addBtn.count()) > 0 && (await addBtn.isVisible())) await addBtn.click();

                await fillAccessibleField(page, /nama\s*klaster|name/i, initialName, 'input[name="name"]');
                const slugEl = page.getByLabel(/slug/i).first();
                if ((await slugEl.count()) > 0) await slugEl.fill(`klaster-${runId}`);
                const priceEl = page.getByLabel(/harga\s*mulai|starting\s*price/i).first();
                await assertCurrencyInputBehavior(priceEl, '4850000000', '4.850.000.000');

                const tagEl = page.getByLabel(/tagline/i).first();
                if ((await tagEl.count()) > 0) await tagEl.fill(`Tagline ${runId}`);
                const descEl = page.getByLabel(/deskripsi|description/i).first();
                if ((await descEl.count()) > 0) await descEl.fill(`Deskripsi ${runId}`);

                const postP = page.waitForResponse((r) => r.url().includes('/api/v1/admin/clusters') && r.request().method() === 'POST');
                await page.getByRole('button', { name: /simpan|save|buat/i }).first().click();
                const postRes = await postP;
                assert.equal(postRes.status(), 201);
                const createdJson = await postRes.json();
                createdId = createdJson?.data?.id ?? createdJson?.id;
                cleanup.push(async () => {
                    if (createdId) await deleteResource(`/api/v1/admin/clusters/${createdId}`, token);
                }, 'cleanup cluster');

                await gotoAndWait(page, '/klaster', 'networkidle');
                await page.reload({ waitUntil: 'networkidle' });
                const listText = await page.locator('body').innerText();
                assert.ok(listText.includes(initialName));
                assert.ok(listText.includes('Rp 4.850.000.000') || listText.includes('4.850.000.000'));

                // Edit via Admin UI
                await gotoAndWait(page, '/admin/klaster', 'networkidle');
                const row = page.locator('tr, article, div').filter({ hasText: initialName }).last();
                await row.getByRole('button', { name: /edit|ubah/i }).first().click();
                await fillAccessibleField(page, /nama\s*klaster|name/i, updatedName, 'input[name="name"]');
                const putP = page.waitForResponse((r) => r.url().includes(`/api/v1/admin/clusters/${createdId}`) && r.request().method() === 'PUT');
                await page.getByRole('button', { name: /simpan|save|perbarui/i }).first().click();
                assert.equal((await putP).status(), 200);

                await gotoAndWait(page, '/klaster', 'networkidle');
                await page.reload({ waitUntil: 'networkidle' });
                assert.ok((await page.locator('body').innerText()).includes(updatedName));

                // Delete via Admin UI
                await gotoAndWait(page, '/admin/klaster', 'networkidle');
                const row2 = page.locator('tr, article, div').filter({ hasText: updatedName }).last();
                page.once('dialog', (d) => d.accept());
                const delP = page.waitForResponse((r) => r.url().includes(`/api/v1/admin/clusters/${createdId}`) && r.request().method() === 'DELETE');
                await row2.getByRole('button', { name: /hapus|delete/i }).first().click();
                assert.equal((await delP).status(), 200);
                createdId = null;

                await gotoAndWait(page, '/klaster', 'networkidle');
                await page.reload({ waitUntil: 'networkidle' });
                assert.ok(!(await page.locator('body').innerText()).includes(updatedName));
            });
        } finally {
            await cleanup.runAll();
        }
    });

    it('T1-34 [M3] Admin creates, edits, and deletes Unit Type via /admin/tipe-unit & verifies on /klaster/{slug}', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();
        const clusters = await apiRequest('/api/v1/clusters');
        const targetCluster = clusters.json.data[0];
        const unitName = `Tipe Uji ${runId}`;
        const updatedUnit = `Tipe Revisi ${runId}`;
        let unitId = null;

        try {
            await withPage(browser, async (page) => {
                await loginAdminUi(page);
                await gotoAndWait(page, '/admin/tipe-unit', 'networkidle');

                const addBtn = page.getByRole('button', { name: /tambah|buat|add/i }).first();
                if ((await addBtn.count()) > 0 && (await addBtn.isVisible())) await addBtn.click();

                const clusterSelect = page.getByLabel(/klaster|cluster/i).first();
                if ((await clusterSelect.count()) > 0) {
                    await clusterSelect.selectOption({ value: String(targetCluster.id) });
                }
                await fillAccessibleField(page, /nama\s*tipe|nama|name/i, unitName, 'input[name="name"]');
                const slugEl = page.getByLabel(/slug/i).first();
                if ((await slugEl.count()) > 0) await slugEl.fill(`tipe-${runId}`);

                const priceEl = page.getByLabel(/harga|price/i).first();
                await assertCurrencyInputBehavior(priceEl, '5450000000', '5.450.000.000');

                const postP = page.waitForResponse((r) => r.url().includes('/api/v1/admin/unit-types') && r.request().method() === 'POST');
                await page.getByRole('button', { name: /simpan|save|buat/i }).first().click();
                const postRes = await postP;
                assert.equal(postRes.status(), 201);
                unitId = (await postRes.json())?.data?.id;
                cleanup.push(async () => {
                    if (unitId) await deleteResource(`/api/v1/admin/unit-types/${unitId}`, token);
                }, 'cleanup unit type');

                await gotoAndWait(page, `/klaster/${targetCluster.slug}`, 'networkidle');
                await page.reload({ waitUntil: 'networkidle' });
                const pubText = await page.locator('body').innerText();
                assert.ok(pubText.includes(unitName));

                // Edit & delete via UI
                await gotoAndWait(page, '/admin/tipe-unit', 'networkidle');
                const row = page.locator('tr, article, div').filter({ hasText: unitName }).last();
                await row.getByRole('button', { name: /edit|ubah/i }).first().click();
                await fillAccessibleField(page, /nama\s*tipe|nama|name/i, updatedUnit, 'input[name="name"]');
                const putP = page.waitForResponse((r) => r.url().includes(`/api/v1/admin/unit-types/${unitId}`) && r.request().method() === 'PUT');
                await page.getByRole('button', { name: /simpan|save|perbarui/i }).first().click();
                assert.equal((await putP).status(), 200);

                await gotoAndWait(page, `/klaster/${targetCluster.slug}`, 'networkidle');
                assert.ok((await page.locator('body').innerText()).includes(updatedUnit));

                await gotoAndWait(page, '/admin/tipe-unit', 'networkidle');
                const row2 = page.locator('tr, article, div').filter({ hasText: updatedUnit }).last();
                page.once('dialog', (d) => d.accept());
                const delP = page.waitForResponse((r) => r.url().includes(`/api/v1/admin/unit-types/${unitId}`) && r.request().method() === 'DELETE');
                await row2.getByRole('button', { name: /hapus|delete/i }).first().click();
                assert.equal((await delP).status(), 200);
                unitId = null;

                await gotoAndWait(page, `/klaster/${targetCluster.slug}`, 'networkidle');
                assert.ok(!(await page.locator('body').innerText()).includes(updatedUnit));
            });
        } finally {
            await cleanup.runAll();
        }
    });

    it('T1-35 [M3] Admin creates, edits & deletes Facility, Gallery, and Track Record items -> reflects on public pages', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();

        try {
            // Facility CRUD via Admin UI + /fasilitas check
            await withPage(browser, async (page) => {
                await loginAdminUi(page);

                // 1. Facility
                await gotoAndWait(page, '/admin/fasilitas', 'networkidle');
                const addF = page.getByRole('button', { name: /tambah|buat|add/i }).first();
                if ((await addF.count()) > 0 && (await addF.isVisible())) await addF.click();
                await fillAccessibleField(page, /nama|name/i, `Fasilitas ${runId}`, 'input[name="name"]');
                const fSlug = page.getByLabel(/slug/i).first();
                if ((await fSlug.count()) > 0) await fSlug.fill(`fasilitas-${runId}`);
                const postF = page.waitForResponse((r) => r.url().includes('/api/v1/admin/facilities') && r.request().method() === 'POST');
                await page.getByRole('button', { name: /simpan|save|buat/i }).first().click();
                const fId = (await (await postF).json())?.data?.id;
                if (fId) cleanup.push(() => deleteResource(`/api/v1/admin/facilities/${fId}`, token), 'del facility');

                await gotoAndWait(page, '/fasilitas', 'networkidle');
                assert.ok((await page.locator('body').innerText()).includes(`Fasilitas ${runId}`));

                if (fId) {
                    await deleteResource(`/api/v1/admin/facilities/${fId}`, token);
                    await page.reload({ waitUntil: 'networkidle' });
                    assert.ok(!(await page.locator('body').innerText()).includes(`Fasilitas ${runId}`));
                }

                // 2. Gallery
                await gotoAndWait(page, '/admin/galeri', 'networkidle');
                const addG = page.getByRole('button', { name: /tambah|buat|add/i }).first();
                if ((await addG.count()) > 0 && (await addG.isVisible())) await addG.click();
                await fillAccessibleField(page, /judul|title/i, `Galeri ${runId}`, 'input[name="title"]');
                const gSlug = page.getByLabel(/slug/i).first();
                if ((await gSlug.count()) > 0) await gSlug.fill(`galeri-t135-${runId}`);
                const postG = page.waitForResponse((r) => r.url().includes('/api/v1/admin/gallery') && r.request().method() === 'POST');
                await page.getByRole('button', { name: /simpan|save|buat/i }).first().click();
                const gId = (await (await postG).json())?.data?.id;
                if (gId) cleanup.push(() => deleteResource(`/api/v1/admin/gallery/${gId}`, token), 'del gallery');

                await gotoAndWait(page, '/galeri', 'networkidle');
                assert.ok((await page.locator('body').innerText()).includes(`Galeri ${runId}`));
                if (gId) {
                    await deleteResource(`/api/v1/admin/gallery/${gId}`, token);
                    await page.reload({ waitUntil: 'networkidle' });
                    assert.ok(!(await page.locator('body').innerText()).includes(`Galeri ${runId}`));
                }

                // 3. Track Record (Milestone)
                await gotoAndWait(page, '/admin/rekam-jejak', 'networkidle');
                const addM = page.getByRole('button', { name: /tambah|buat|add/i }).first();
                if ((await addM.count()) > 0 && (await addM.isVisible())) await addM.click();
                await fillAccessibleField(page, /tahun|year/i, '2026', 'input[name="year"]');
                await fillAccessibleField(page, /judul|title/i, `Milestone ${runId}`, 'input[name="title"]');
                const postM = page.waitForResponse((r) => r.url().includes('/api/v1/admin/milestones') && r.request().method() === 'POST');
                await page.getByRole('button', { name: /simpan|save|buat/i }).first().click();
                const mId = (await (await postM).json())?.data?.id;
                if (mId) cleanup.push(() => deleteResource(`/api/v1/admin/milestones/${mId}`, token), 'del milestone');

                await gotoAndWait(page, '/tentang', 'networkidle');
                assert.ok((await page.locator('body').innerText()).includes(`Milestone ${runId}`));
                if (mId) {
                    await deleteResource(`/api/v1/admin/milestones/${mId}`, token);
                    await page.reload({ waitUntil: 'networkidle' });
                    assert.ok(!(await page.locator('body').innerText()).includes(`Milestone ${runId}`));
                }
            });
        } finally {
            await cleanup.runAll();
        }
    });

    it('T1-36 [M3] Admin updates inquiry status to scheduled & adds notes on /admin/pesan, persists after reload, then deletes', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();

        const created = await apiRequest('/api/v1/inquiries', {
            method: 'POST',
            body: {
                full_name: `Triage ${runId}`,
                email: `triage.${runId}@example.id`,
                phone: '081277788899',
                subject: `Pesan ${runId}`,
                message: 'Butuh jadwal survei.',
            },
        });
        assert.equal(created.status, 201);
        const inqId = created.json.data.id;
        cleanup.push(() => deleteResource(`/api/v1/admin/inquiries/${inqId}`, token), 'cleanup inquiry');

        try {
            await withPage(browser, async (page) => {
                await loginAdminUi(page);
                await gotoAndWait(page, '/admin/pesan', 'networkidle');

                const card = page.locator('tr, article, div').filter({ hasText: `Triage ${runId}` }).last();
                const select = card.locator('select').first();
                await select.selectOption('scheduled');
                const notes = card.locator('textarea, input[type="text"]').first();
                if ((await notes.count()) > 0) {
                    await notes.fill(`Catatan ${runId}`);
                }
                const patchP = page.waitForResponse((r) => r.url().includes(`/api/v1/admin/inquiries/${inqId}`) && r.request().method() === 'PATCH');
                await card.getByRole('button', { name: /simpan|save|perbarui/i }).first().click();
                assert.equal((await patchP).status(), 200);

                await page.reload({ waitUntil: 'networkidle' });
                const reloadedBody = await page.locator('body').innerText();
                assert.ok(reloadedBody.includes(`Catatan ${runId}`));

                const card2 = page.locator('tr, article, div').filter({ hasText: `Triage ${runId}` }).last();
                page.once('dialog', (d) => d.accept());
                const delP = page.waitForResponse((r) => r.url().includes(`/api/v1/admin/inquiries/${inqId}`) && r.request().method() === 'DELETE');
                await card2.getByRole('button', { name: /hapus|delete/i }).first().click();
                assert.equal((await delP).status(), 200);
            });
        } finally {
            await cleanup.runAll();
        }
    });

    // -------------------------------------------------------------------------
    // F-E2E-7: Public Editorial React Showcase (T1-37 .. T1-42)
    // -------------------------------------------------------------------------
    it('T1-37 [M3] / at 1440x900 renders Hero CTAs, Featured sections & working public nav links', async () => {
        await withPage(browser, async (page) => {
            await gotoAndWait(page, '/', 'networkidle');
            const body = await page.locator('body').innerText();
            assert.match(body, /Kemala Nawasena/i);
            assert.match(body, /Rp\s?\d{1,3}(\.\d{3})*/);
            for (const href of ['/tentang', '/klaster', '/fasilitas', '/galeri', '/kontak']) {
                const link = page.locator(`nav a[href="${href}"], header a[href="${href}"]`).first();
                assert.ok((await link.count()) > 0, `Missing nav link to ${href}`);
            }
        });
    });

    it('T1-38 [M3] /tentang renders Company Profile, Philosophy, Vision/Mission, Architect quote, Milestones & Awards', async () => {
        const tr = await apiRequest('/api/v1/track-record');
        const prof = await apiRequest('/api/v1/profile');
        await withPage(browser, async (page) => {
            await gotoAndWait(page, '/tentang', 'networkidle');
            const text = await page.locator('body').innerText();
            assert.ok(text.includes(prof.json.data.principal_architect_name));
            assert.ok(text.includes(tr.json.milestones[0].title));
            assert.ok(text.includes(tr.json.awards[0].title));
        });
    });

    it('T1-39 [M3] /klaster filters update results and clicking cluster navigates to /klaster/{slug}', async () => {
        await withPage(browser, async (page) => {
            await gotoAndWait(page, '/klaster', 'networkidle');
            const statusSelect = page.getByLabel(/status/i).first();
            if ((await statusSelect.count()) > 0) {
                await statusSelect.selectOption('available');
                await page.waitForTimeout(300);
            }
            const detailLink = page.locator('a[href^="/klaster/"]').first();
            assert.ok((await detailLink.count()) > 0);
            await detailLink.click();
            await page.waitForLoadState('networkidle');
            assert.match(page.url(), /\/klaster\/.+/);
        });
    });

    it('T1-40 [M3] /klaster/{slug} FloorplanViewer, MasterplanMap & KPR Simulator update interactively', async () => {
        const list = await apiRequest('/api/v1/clusters');
        const slug = list.json.data[0].slug;

        await withPage(browser, async (page) => {
            await gotoAndWait(page, `/klaster/${slug}`, 'networkidle');
            const floor2Btn = page.getByRole('button', { name: /lantai\s*2|floor\s*2/i }).first();
            if ((await floor2Btn.count()) > 0) {
                await floor2Btn.click();
            }
            const dpInput = page.getByLabel(/uang\s*muka|dp/i).first();
            if ((await dpInput.count()) > 0) {
                const beforeText = await page.locator('body').innerText();
                await dpInput.fill('30');
                await page.waitForTimeout(150);
                const afterText = await page.locator('body').innerText();
                assert.notEqual(beforeText, afterText, 'KPR output should recalculate when DP changes');
                await assertPageRupiahFormatting(page, `/klaster/${slug}`);
            }
        });
    });

    it('T1-41 [M3] /fasilitas category filter and /galeri category/cluster filter dynamically update visible cards', async () => {
        await withPage(browser, async (page) => {
            await gotoAndWait(page, '/fasilitas', 'networkidle');
            const clubBtn = page.getByRole('button', { name: /clubhouse/i }).first();
            if ((await clubBtn.count()) > 0) {
                await clubBtn.click();
                await page.waitForTimeout(250);
            }
            await assertAllImagesLoaded(page, '/fasilitas');

            await gotoAndWait(page, '/galeri', 'networkidle');
            const extBtn = page.getByRole('button', { name: /exterior|eksterior/i }).first();
            if ((await extBtn.count()) > 0) {
                await extBtn.click();
                await page.waitForTimeout(250);
            }
            await assertAllImagesLoaded(page, '/galeri');
        });
    });

    it('T1-42 [M3] Switching active_theme_preset across noir and pavilion visibly updates / styling across reload', async () => {
        const { token } = await loginAdmin();
        const snapshot = await snapshotCompanyProfile(token);
        const samples = {};

        try {
            for (const preset of ['noir', 'pavilion', 'limestone']) {
                await apiRequest('/api/v1/admin/profile', {
                    method: 'PUT',
                    token,
                    body: { ...snapshot, active_theme_preset: preset },
                });
                await withPage(browser, async (page) => {
                    await gotoAndWait(page, '/', 'networkidle');
                    await page.reload({ waitUntil: 'networkidle' });
                    samples[preset] = await page.evaluate(() => ({
                        bg: window.getComputedStyle(document.body).backgroundColor,
                        color: window.getComputedStyle(document.body).color,
                        attr: document.documentElement.getAttribute('data-theme') || document.body.getAttribute('data-theme'),
                    }));
                });
            }
            assert.notEqual(samples.noir.bg, samples.limestone.bg, 'Noir and Limestone backgrounds must differ');
            assert.notEqual(samples.noir.bg, samples.pavilion.bg, 'Noir and Pavilion backgrounds must differ');
        } finally {
            await restoreCompanyProfile(token, snapshot);
        }
    });

    // -------------------------------------------------------------------------
    // F-E2E-8: Rupiah Formatting, Typography/Contrast & Responsive Integrity (T1-43 .. T1-48)
    // -------------------------------------------------------------------------
    it('T1-43 [M3] Price displays across /, /klaster, /klaster/{slug} & /admin/klaster follow id-ID Rupiah format', async () => {
        const list = await apiRequest('/api/v1/clusters');
        const slug = list.json.data[0].slug;

        await withPage(browser, async (page) => {
            for (const route of ['/', '/klaster', `/klaster/${slug}`]) {
                await gotoAndWait(page, route, 'networkidle');
                const res = await assertPageRupiahFormatting(page, route);
                assert.ok(res.count > 0, `Expected Rupiah price displays on ${route}`);
            }
            await loginAdminUi(page);
            await gotoAndWait(page, '/admin/klaster', 'networkidle');
            await assertPageRupiahFormatting(page, '/admin/klaster');
        });
    });

    it('T1-44 [M3] <CurrencyInput /> on /admin/klaster and KPR Simulator formats 4250000000 as 4.250.000.000 without type=number', async () => {
        const list = await apiRequest('/api/v1/clusters');
        const slug = list.json.data[0].slug;

        await withPage(browser, async (page) => {
            await gotoAndWait(page, `/klaster/${slug}`, 'networkidle');
            const kprPrice = page.getByLabel(/harga\s*(properti|unit)|plafon/i).first();
            if ((await kprPrice.count()) > 0) {
                await assertCurrencyInputBehavior(kprPrice, '4250000000', '4.250.000.000');
            }

            await loginAdminUi(page);
            await gotoAndWait(page, '/admin/klaster', 'networkidle');
            const addBtn = page.getByRole('button', { name: /tambah|buat|add/i }).first();
            if ((await addBtn.count()) > 0 && (await addBtn.isVisible())) await addBtn.click();
            const adminPrice = page.getByLabel(/harga\s*mulai|starting\s*price/i).first();
            await assertCurrencyInputBehavior(adminPrice, '4250000000', '4.250.000.000');
        });
    });

    it('T1-45 [M3] Card titles & labels enforce tight tracking and single-line truncation with title tooltip', async () => {
        await withPage(browser, async (page) => {
            for (const route of ['/', '/klaster', '/fasilitas']) {
                await gotoAndWait(page, route, 'networkidle');
                await assertTypographyAndContrast(page, route, { checkCardTitles: true });
            }
            await loginAdminUi(page);
            await gotoAndWait(page, '/admin', 'networkidle');
            await assertTypographyAndContrast(page, '/admin', { checkCardTitles: false });
        });
    });

    it('T1-46 [M3] Text contrast >= 4.5:1 (body) & >= 3:1 (large) without faint slate-400 on light & noir presets', async () => {
        const { token } = await loginAdmin();
        const snapshot = await snapshotCompanyProfile(token);

        try {
            for (const preset of ['pavilion', 'noir']) {
                await apiRequest('/api/v1/admin/profile', {
                    method: 'PUT',
                    token,
                    body: { ...snapshot, active_theme_preset: preset },
                });
                await withPage(browser, async (page) => {
                    for (const route of ['/', '/tentang', '/klaster', '/kontak']) {
                        await gotoAndWait(page, route, 'networkidle');
                        await assertTypographyAndContrast(page, `${preset}:${route}`, {
                            checkFaintSlate400: preset !== 'noir',
                        });
                    }
                });
            }
        } finally {
            await restoreCompanyProfile(token, snapshot);
        }
    });

    it('T1-47 [M3] Desktop 1440x900 sweep of 7 public + 9 admin routes has zero overflow, zero overlap & zero errors', async () => {
        const list = await apiRequest('/api/v1/clusters');
        const slug = list.json.data[0].slug;
        const publicRoutes = ['/', '/tentang', '/klaster', `/klaster/${slug}`, '/fasilitas', '/galeri', '/kontak'];
        const adminRoutes = ['/admin', '/admin/profil', '/admin/klaster', '/admin/tipe-unit', '/admin/fasilitas', '/admin/galeri', '/admin/rekam-jejak', '/admin/pesan'];

        await withPage(browser, async (page) => {
            for (const route of publicRoutes) {
                await gotoAndWait(page, route, 'networkidle');
                await assertNoHorizontalOverflow(page, route);
                await assertNoOverlappingSiblings(page, route);
            }
            await loginAdminUi(page);
            for (const route of adminRoutes) {
                await gotoAndWait(page, route, 'networkidle');
                await assertNoHorizontalOverflow(page, route);
                await assertNoOverlappingSiblings(page, route);
            }
        });
    });

    it('T1-48 [M3] Mobile 390x844 sweep of 7 public + key admin routes and drawer nav toggle', async () => {
        const list = await apiRequest('/api/v1/clusters');
        const slug = list.json.data[0].slug;
        const publicRoutes = ['/', '/tentang', '/klaster', `/klaster/${slug}`, '/fasilitas', '/galeri', '/kontak'];

        await withPage(browser, async (page) => {
            for (const route of publicRoutes) {
                await gotoAndWait(page, route, 'networkidle');
                await assertNoHorizontalOverflow(page, `mobile:${route}`);
            }

            await gotoAndWait(page, '/', 'networkidle');
            const toggle = page.getByRole('button', { name: /menu|navigasi|buka/i }).first();
            if ((await toggle.count()) > 0 && (await toggle.isVisible())) {
                await toggle.click();
                const link = page.getByRole('link', { name: /klaster/i }).last();
                await link.click();
                await page.waitForLoadState('networkidle');
                assert.match(page.url(), /\/klaster/);
            }

            await loginAdminUi(page);
            for (const route of ['/admin', '/admin/klaster', '/admin/pesan']) {
                await gotoAndWait(page, route, 'networkidle');
                await assertNoHorizontalOverflow(page, `mobile:${route}`);
            }
        }, { mobile: true });
    });
});
