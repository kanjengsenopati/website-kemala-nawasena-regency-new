import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ADMIN_CREDENTIALS, BASE_URL } from '../../playwright.config.mjs';
import {
    apiRequest,
    assertNoStore,
    createResource,
    deleteResource,
    loginAdmin,
    rawRequest,
    updateResource,
    uploadMedia,
} from './helpers/api.mjs';
import {
    assertNoHorizontalOverflow,
    assertNoPlaceholderLeaks,
    assertPageRupiahFormatting,
    assertTypographyAndContrast,
} from './helpers/assert.mjs';
import {
    fillAccessibleField,
    gotoAndWait,
    launchBrowser,
    loginAdminUi,
    withPage,
} from './helpers/browser.mjs';
import {
    createInvalidPhpBuffer,
    createInvalidTxtBuffer,
    createSizedPngBuffer,
} from './helpers/fixtures.mjs';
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

describe('Tier 2 — Boundary, Edge & Negative Cases (T2-01 .. T2-48)', () => {
    // -------------------------------------------------------------------------
    // F-E2E-1: Planning Doc & Visual Preview Mocks (T2-01 .. T2-06)
    // -------------------------------------------------------------------------
    it('T2-01 [M1] GET /previews/nonexistent-option.html returns HTTP 404 (never 500)', async () => {
        const res = await rawRequest('/previews/nonexistent-option.html');
        assert.equal(res.status, 404);
    });

    it('T2-02 [M1] Preview path traversal attempts are blocked with 403/404 and never leak .env or composer.json', async () => {
        for (const badPath of ['/previews/..%2F..%2F.env', '/previews/../composer.json']) {
            const res = await rawRequest(badPath);
            assert.ok([403, 404].includes(res.status), `${badPath} returned ${res.status}, expected 403 or 404`);
            assert.doesNotMatch(res.text, /APP_KEY=|DB_CONNECTION=|laravel\/framework/);
        }
    });

    it('T2-03 [M1] /previews and Options A, B, C have zero horizontal overflow on 390x844 mobile', async () => {
        for (const route of [
            '/previews/index.html',
            '/previews/option-a-limestone.html',
            '/previews/option-b-noir-monolith.html',
            '/previews/option-c-tropical-pavilion.html',
        ]) {
            await withPage(browser, async (page) => {
                const res = await gotoAndWait(page, route, 'networkidle');
                assert.equal(res.status(), 200);
                await assertNoHorizontalOverflow(page, `mobile:${route}`);
            }, { mobile: true });
        }
    });

    it('T2-04 [M1] /previews and all 3 mock pages load at 1440x900 with zero console/page/HTTP>=400 errors', async () => {
        for (const route of [
            '/previews/index.html',
            '/previews/option-a-limestone.html',
            '/previews/option-b-noir-monolith.html',
            '/previews/option-c-tropical-pavilion.html',
        ]) {
            await withPage(browser, async (page) => {
                const res = await gotoAndWait(page, route, 'networkidle');
                assert.equal(res.status(), 200);
            });
        }
    });

    it('T2-05 [M1] All 3 preview mocks contain zero placeholder leaks (Lorem ipsum, TODO, TBD, undefined, [placeholder])', async () => {
        for (const route of [
            '/previews/option-a-limestone.html',
            '/previews/option-b-noir-monolith.html',
            '/previews/option-c-tropical-pavilion.html',
        ]) {
            await withPage(browser, async (page) => {
                await gotoAndWait(page, route, 'networkidle');
                await assertNoPlaceholderLeaks(page, route);
            });
        }
    });

    it('T2-06 [M1] docs/DEVELOPMENT_PLAN.md contains zero TODO / TBD / FIXME unfilled markers', () => {
        const plan = fs.readFileSync(path.join(ROOT_DIR, 'docs', 'DEVELOPMENT_PLAN.md'), 'utf8');
        assert.doesNotMatch(plan, /\b(TODO|TBD|FIXME)\b/);
    });

    // -------------------------------------------------------------------------
    // F-E2E-2: Local Architectural Assets & Media Streaming (T2-07 .. T2-12)
    // -------------------------------------------------------------------------
    it('T2-07 [M2] GET /media/nonexistent/missing-file.png returns HTTP 404 (never 500)', async () => {
        const res = await rawRequest('/media/nonexistent/missing-file.png');
        assert.equal(res.status, 404);
    });

    it('T2-08 [M2] Media path traversal attempts return 403/404 and never expose .env or SQLite', async () => {
        for (const badPath of ['/media/..%2F..%2F.env', '/media/../../database/database.sqlite']) {
            const res = await rawRequest(badPath);
            assert.ok([403, 404].includes(res.status), `${badPath} returned ${res.status}`);
            assert.doesNotMatch(res.text, /APP_KEY=|SQLite format 3/);
        }
    });

    it('T2-09 [M2] POST /api/v1/admin/media/upload rejects oversized 1600 KB PNG (> 1536 KB) with 422', async () => {
        const { token } = await loginAdmin();
        const bigPng = createSizedPngBuffer(1600 * 1024);
        const res = await uploadMedia(token, bigPng, `oversized-${createRunId()}.png`, 'image/png');
        assert.equal(res.status, 422, `Expected 422 for >1536KB upload, got ${res.status}: ${res.text}`);
    });

    it('T2-10 [M2] POST /api/v1/admin/media/upload rejects disallowed .txt and .php files with 422', async () => {
        const { token } = await loginAdmin();
        const txtRes = await uploadMedia(token, createInvalidTxtBuffer(), `bad-${createRunId()}.txt`, 'text/plain');
        assert.equal(txtRes.status, 422, `Expected 422 for .txt, got ${txtRes.status}`);

        const phpRes = await uploadMedia(token, createInvalidPhpBuffer(), `bad-${createRunId()}.php`, 'application/x-php');
        assert.equal(phpRes.status, 422, `Expected 422 for .php, got ${phpRes.status}`);
    });

    it('T2-11 [M2] POST /api/v1/admin/media/upload with missing file field returns 422', async () => {
        const { token } = await loginAdmin();
        const res = await apiRequest('/api/v1/admin/media/upload', {
            method: 'POST',
            token,
            body: {},
        });
        assert.equal(res.status, 422);
    });

    it('T2-12 [M2] POST /api/v1/admin/media/upload accepts boundary 1500 KB PNG (<= 1536 KB) with 201 and streams 200', async () => {
        const { token } = await loginAdmin();
        const boundaryPng = createSizedPngBuffer(1500 * 1024);
        const upRes = await uploadMedia(token, boundaryPng, `boundary-${createRunId()}.png`, 'image/png');
        assert.equal(upRes.status, 201, `Boundary 1500KB PNG expected 201, got ${upRes.status}: ${upRes.text}`);

        const getRes = await rawRequest(upRes.json.url);
        assert.equal(getRes.status, 200);
        assert.match(getRes.contentType.toLowerCase(), /image\/png/);
    });

    // -------------------------------------------------------------------------
    // F-E2E-3: Public REST API (T2-13 .. T2-18)
    // -------------------------------------------------------------------------
    it('T2-13 [M2] GET /api/v1/clusters/nonexistent-cluster-slug-xyz returns 404 JSON', async () => {
        const res = await apiRequest('/api/v1/clusters/nonexistent-cluster-slug-xyz');
        assert.equal(res.status, 404);
        assert.ok(res.json !== null, 'Expected JSON 404 response');
    });

    it('T2-14 [M2] Unpublished cluster returns 404 on detail and is excluded from /clusters and /home', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();
        const slug = `draft-${runId}`;

        const created = await createResource('/api/v1/admin/clusters', token, {
            name: `Draft ${runId}`,
            slug,
            tagline: 'Draft cluster',
            description: 'Hidden draft cluster.',
            architectural_style: 'Modern',
            location_zone: 'Utara',
            starting_price: 3500000000,
            total_units: 10,
            available_units: 10,
            status: 'available',
            cover_image: '/assets/arch/cluster-kirana.svg',
            siteplan_zone_code: 'Z-DRAFT',
            is_featured: true,
            sort_order: 99,
            is_published: false,
        });
        assert.equal(created.status, 201, created.text);
        const id = created.json.data.id;
        cleanup.push(() => deleteResource(`/api/v1/admin/clusters/${id}`, token), 'delete draft cluster');

        try {
            const detail = await apiRequest(`/api/v1/clusters/${slug}`);
            assert.equal(detail.status, 404);

            const list = await apiRequest('/api/v1/clusters');
            assert.ok(!list.json.data.some((c) => c.slug === slug), 'Unpublished cluster leaked in /clusters');

            const home = await apiRequest('/api/v1/home');
            assert.ok(!home.json.featured_clusters.some((c) => c.slug === slug), 'Unpublished cluster leaked in /home');
        } finally {
            await cleanup.runAll();
        }
    });

    it('T2-15 [M2] GET /api/v1/clusters ignores empty query filter parameters', async () => {
        const all = await apiRequest('/api/v1/clusters');
        const empty = await apiRequest('/api/v1/clusters?status=&featured=&bedrooms=&max_price=');
        assert.equal(empty.status, 200);
        assert.equal(empty.json.data.length, all.json.data.length);
    });

    it('T2-16 [M2] Out-of-range or invalid cluster filter values never return 500', async () => {
        for (const qs of [
            '?bedrooms=0',
            '?bedrooms=99',
            '?max_price=0',
            '?max_price=-100',
            '?status=invalid_enum',
        ]) {
            const res = await apiRequest(`/api/v1/clusters${qs}`);
            assert.ok([200, 422].includes(res.status), `/api/v1/clusters${qs} returned ${res.status}`);
            if (res.status === 200 && (qs.includes('99') || qs.includes('-100') || qs.includes('invalid_enum'))) {
                assert.equal(res.json.data.length, 0);
            }
        }
    });

    it('T2-17 [M2] Invalid facilities/gallery filters return 200 [] or 422 (never 500)', async () => {
        const fac = await apiRequest('/api/v1/facilities?category=invalid_cat');
        assert.ok([200, 422].includes(fac.status), `facilities returned ${fac.status}`);

        const gal = await apiRequest('/api/v1/gallery?category=invalid_cat&cluster_id=999999');
        assert.ok([200, 422].includes(gal.status), `gallery returned ${gal.status}`);
    });

    it('T2-18 [M2] All public API 200 and 404 responses carry Cache-Control: no-store', async () => {
        for (const ep of [
            '/api/v1/health',
            '/api/v1/home',
            '/api/v1/profile',
            '/api/v1/clusters',
            '/api/v1/clusters/nonexistent-slug-check',
            '/api/v1/facilities',
            '/api/v1/gallery',
            '/api/v1/track-record',
        ]) {
            const res = await apiRequest(ep);
            assertNoStore(res, ep);
        }
    });

    // -------------------------------------------------------------------------
    // F-E2E-4: Visitor Inquiry Flow (T2-19 .. T2-24)
    // -------------------------------------------------------------------------
    it('T2-19 [M2] POST /api/v1/inquiries with empty body {} returns 422 with required field errors', async () => {
        const res = await apiRequest('/api/v1/inquiries', { method: 'POST', body: {} });
        assert.equal(res.status, 422);
        const errors = res.json?.errors ?? {};
        for (const field of ['full_name', 'email', 'phone', 'subject', 'message']) {
            assert.ok(field in errors, `Expected validation error for ${field}`);
        }
    });

    it('T2-20 [M2] POST /api/v1/inquiries rejects invalid email, nonexistent cluster_id & invalid date with 422', async () => {
        const res = await apiRequest('/api/v1/inquiries', {
            method: 'POST',
            body: {
                full_name: 'Test Invalid',
                email: 'bademail',
                phone: '0812345',
                cluster_id: 999999,
                preferred_visit_date: 'invalid-date',
                subject: 'Test',
                message: 'Test message',
            },
        });
        assert.equal(res.status, 422);
    });

    it('T2-21 [M3] XSS payload in inquiry is rejected (422) or rendered escaped without executing script in /admin/pesan', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();
        const xssName = `<script>window.__xss=1</script> Tamu ${runId}`;

        const res = await apiRequest('/api/v1/inquiries', {
            method: 'POST',
            body: {
                full_name: xssName,
                email: `xss.${runId}@example.id`,
                phone: '081211112222',
                subject: `XSS Check ${runId}`,
                message: '<img src=x onerror="window.__xss=2">',
            },
        });

        if (res.status === 201) {
            cleanup.push(() => deleteResource(`/api/v1/admin/inquiries/${res.json.data.id}`, token), 'delete xss inquiry');
            try {
                await withPage(browser, async (page) => {
                    await loginAdminUi(page);
                    await gotoAndWait(page, '/admin/pesan', 'networkidle');
                    const executed = await page.evaluate(() => window.__xss);
                    assert.equal(executed, undefined, 'XSS payload must never execute');
                    const text = await page.locator('body').innerText();
                    assert.ok(text.includes(`Tamu ${runId}`));
                });
            } finally {
                await cleanup.runAll();
            }
        } else {
            assert.equal(res.status, 422);
        }
    });

    it('T2-22 [M3] Submitting empty /kontak form blocks submission or shows errors without confirmation', async () => {
        await withPage(browser, async (page) => {
            await gotoAndWait(page, '/kontak', 'networkidle');
            const submit = page.getByRole('button', { name: /kirim|submit|ajukan/i }).first();
            await submit.click();
            await page.waitForTimeout(300);
            const body = await page.locator('body').innerText();
            assert.doesNotMatch(body, /pesan Anda telah terkirim|terima kasih telah menghubungi/i);
        }, { allowHttpStatuses: [422] });
    });

    it('T2-23 [M3] /kontak invalid email shows error feedback and preserves typed message', async () => {
        const uniqueMsg = 'Pesan uji valid yang tidak boleh hilang saat email salah.';
        await withPage(browser, async (page) => {
            await gotoAndWait(page, '/kontak', 'networkidle');
            await fillAccessibleField(page, /nama/i, 'Tester Email', 'input[name="full_name"]');
            await fillAccessibleField(page, /email|surel/i, 'user@invalid', 'input[name="email"]');
            await fillAccessibleField(page, /telepon|whatsapp|hp|phone/i, '08123456789', 'input[name="phone"]');
            await fillAccessibleField(page, /subjek|perihal|subject/i, 'Uji Email', 'input[name="subject"]');
            const msgBox = await fillAccessibleField(page, /pesan|catatan|message/i, uniqueMsg, 'textarea[name="message"]');

            await page.getByRole('button', { name: /kirim|submit|ajukan/i }).first().click();
            await page.waitForTimeout(300);
            assert.equal(await msgBox.inputValue(), uniqueMsg);
        }, { allowHttpStatuses: [422] });
    });

    it('T2-24 [M3] Rapid double-click Submit on /kontak handles gracefully without JS errors', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();

        try {
            await withPage(browser, async (page) => {
                await gotoAndWait(page, '/kontak', 'networkidle');
                await fillAccessibleField(page, /nama/i, `Double Click ${runId}`, 'input[name="full_name"]');
                await fillAccessibleField(page, /email|surel/i, `dbl.${runId}@example.id`, 'input[name="email"]');
                await fillAccessibleField(page, /telepon|whatsapp|hp|phone/i, '081234567890', 'input[name="phone"]');
                await fillAccessibleField(page, /subjek|perihal|subject/i, `Dbl ${runId}`, 'input[name="subject"]');
                await fillAccessibleField(page, /pesan|catatan|message/i, 'Uji double submit.', 'textarea[name="message"]');

                const btn = page.getByRole('button', { name: /kirim|submit|ajukan/i }).first();
                await btn.dblclick();
                await page.waitForTimeout(800);

                const list = await apiRequest('/api/v1/admin/inquiries', { token });
                const matches = (list.json?.data ?? []).filter((i) => String(i.subject).includes(runId));
                for (const m of matches) {
                    cleanup.push(() => deleteResource(`/api/v1/admin/inquiries/${m.id}`, token), `cleanup inquiry ${m.id}`);
                }
            });
        } finally {
            await cleanup.runAll();
        }
    });

    // -------------------------------------------------------------------------
    // F-E2E-5: Admin Authentication (T2-25 .. T2-30)
    // -------------------------------------------------------------------------
    it('T2-25 [M2] Unauthenticated requests to protected Admin endpoints return 401', async () => {
        const checks = [
            ['GET', '/api/v1/admin/me'],
            ['GET', '/api/v1/admin/dashboard'],
            ['PUT', '/api/v1/admin/profile'],
            ['POST', '/api/v1/admin/clusters'],
            ['POST', '/api/v1/admin/media/upload'],
            ['GET', '/api/v1/admin/inquiries'],
        ];
        for (const [method, ep] of checks) {
            const res = await apiRequest(ep, { method, body: method === 'GET' ? undefined : {} });
            assert.equal(res.status, 401, `${method} ${ep} expected 401 without token, got ${res.status}`);
        }
    });

    it('T2-26 [M2] Bogus Bearer token returns 401 on /api/v1/admin/me and /api/v1/admin/clusters', async () => {
        for (const ep of ['/api/v1/admin/me', '/api/v1/admin/clusters']) {
            const res = await apiRequest(ep, { token: 'invalid.token.value' });
            assert.equal(res.status, 401);
        }
    });

    it('T2-27 [M2] POST /api/v1/admin/login rejects wrong password / nonexistent email without returning token', async () => {
        const res = await apiRequest('/api/v1/admin/login', {
            method: 'POST',
            body: { email: ADMIN_CREDENTIALS.email, password: 'WrongPassword!999' },
        });
        assert.ok([401, 422].includes(res.status), `Expected 401/422, got ${res.status}`);
        assert.ok(!res.json?.token, 'Failed login must not return token');
    });

    it('T2-28 [M2] POST /api/v1/admin/login with empty credentials returns 422', async () => {
        const res = await apiRequest('/api/v1/admin/login', {
            method: 'POST',
            body: { email: '', password: '' },
        });
        assert.equal(res.status, 422);
    });

    it('T2-29 [M3] Direct unauthenticated navigation to /admin/* redirects to /admin/login', async () => {
        for (const route of ['/admin', '/admin/profil', '/admin/klaster', '/admin/pesan']) {
            await withPage(browser, async (page) => {
                await gotoAndWait(page, route, 'networkidle');
                await page.waitForURL((u) => u.pathname.includes('/admin/login'));
                assert.ok(page.url().includes('/admin/login'));
            }, { allowHttpStatuses: [401] });
        }
    });

    it('T2-30 [M3] Invalid UI login shows visible error, then valid retry succeeds to /admin', async () => {
        await withPage(browser, async (page) => {
            await gotoAndWait(page, '/admin/login', 'networkidle');
            await fillAccessibleField(page, /email|surel/i, ADMIN_CREDENTIALS.email, 'input[type="email"]');
            await fillAccessibleField(page, /password|kata\s*sandi/i, 'SalahBanget!123', 'input[type="password"]');
            await page.getByRole('button', { name: /masuk|login|sign\s*in/i }).first().click();
            await page.waitForTimeout(400);
            assert.ok(page.url().includes('/admin/login'));
            const errText = await page.locator('body').innerText();
            assert.match(errText, /salah|gagal|invalid|tidak valid|unauthorized/i);

            await fillAccessibleField(page, /password|kata\s*sandi/i, ADMIN_CREDENTIALS.password, 'input[type="password"]');
            await page.getByRole('button', { name: /masuk|login|sign\s*in/i }).first().click();
            await page.waitForURL((u) => !u.pathname.includes('/admin/login'));
        }, { allowHttpStatuses: [401, 422] });
    });

    // -------------------------------------------------------------------------
    // F-E2E-6: Admin CMS CRUD (T2-31 .. T2-36)
    // -------------------------------------------------------------------------
    it('T2-31 [M2] POST /api/v1/admin/clusters rejects duplicate slug or missing required fields with 422', async () => {
        const { token } = await loginAdmin();
        const list = await apiRequest('/api/v1/clusters');
        const existingSlug = list.json.data[0].slug;

        const dup = await createResource('/api/v1/admin/clusters', token, {
            name: 'Duplicate Slug Test',
            slug: existingSlug,
            tagline: 'Dup',
            description: 'Dup',
            architectural_style: 'Modern',
            location_zone: 'A',
            starting_price: 4000000000,
            total_units: 5,
            available_units: 5,
            status: 'available',
            cover_image: '/assets/arch/cluster-kirana.svg',
            siteplan_zone_code: 'Z-DUP',
        });
        assert.equal(dup.status, 422);

        const empty = await createResource('/api/v1/admin/clusters', token, {});
        assert.equal(empty.status, 422);
    });

    it('T2-32 [M2] PUT /api/v1/admin/profile rejects invalid theme preset or green_ratio_percent > 100 with 422', async () => {
        const { token } = await loginAdmin();
        const snap = await snapshotCompanyProfile(token);
        const badTheme = await updateResource('/api/v1/admin/profile', token, {
            ...snap,
            active_theme_preset: 'cyberpunk',
        });
        assert.equal(badTheme.status, 422);

        const badRatio = await updateResource('/api/v1/admin/profile', token, {
            ...snap,
            green_ratio_percent: 150,
        });
        assert.equal(badRatio.status, 422);
    });

    it('T2-33 [M2] POST /api/v1/admin/unit-types rejects nonexistent cluster_id, negative price, or negative bedrooms with 422', async () => {
        const { token } = await loginAdmin();
        const res = await createResource('/api/v1/admin/unit-types', token, {
            cluster_id: 999999,
            name: 'Invalid Unit',
            slug: `invalid-unit-${createRunId()}`,
            price: -500,
            land_area_sqm: 100,
            building_area_sqm: 100,
            floors: 2,
            bedrooms: -1,
            bathrooms: 2,
            carports: 1,
            electricity_va: 3500,
            water_source: 'PDAM',
            orientation: 'Utara',
            specifications_summary: 'Test',
            finishing_materials: ['Marmer'],
            floorplan_image: '/assets/arch/floorplan-lantai-1.svg',
            cover_image: '/assets/arch/cluster-kirana.svg',
            status: 'available',
        });
        assert.equal(res.status, 422);
    });

    it('T2-34 [M2] Deleting cluster cascades unit_types and sets nullOnDelete on gallery_items & inquiries', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();

        const cRes = await createResource('/api/v1/admin/clusters', token, {
            name: `Cascade Cluster ${runId}`,
            slug: `cascade-${runId}`,
            tagline: 'Cascade test',
            description: 'Testing cascade & nullOnDelete',
            architectural_style: 'Modern',
            location_zone: 'Selatan',
            starting_price: 4000000000,
            total_units: 6,
            available_units: 6,
            status: 'available',
            cover_image: '/assets/arch/cluster-kirana.svg',
            siteplan_zone_code: 'Z-CAS',
            is_featured: false,
            is_published: true,
        });
        assert.equal(cRes.status, 201);
        const clusterId = cRes.json.data.id;

        const uRes = await createResource('/api/v1/admin/unit-types', token, {
            cluster_id: clusterId,
            name: `Cascade Unit ${runId}`,
            slug: `cascade-unit-${runId}`,
            price: 4200000000,
            land_area_sqm: 150,
            building_area_sqm: 180,
            floors: 2,
            bedrooms: 3,
            bathrooms: 3,
            carports: 2,
            electricity_va: 4400,
            water_source: 'PDAM',
            orientation: 'Selatan',
            specifications_summary: 'Cascade specs',
            finishing_materials: ['Jati'],
            floorplan_image: '/assets/arch/floorplan-lantai-1.svg',
            cover_image: '/assets/arch/cluster-kirana.svg',
            status: 'available',
            is_published: true,
        });
        assert.equal(uRes.status, 201);
        const unitId = uRes.json.data.id;

        const gRes = await createResource('/api/v1/admin/gallery', token, {
            cluster_id: clusterId,
            title: `Cascade Gallery ${runId}`,
            slug: `cascade-gal-${runId}`,
            category: 'exterior',
            caption: 'Survives cluster delete',
            image_path: '/assets/arch/gallery-facade.svg',
            is_published: true,
        });
        assert.equal(gRes.status, 201);
        const galId = gRes.json.data.id;
        cleanup.push(() => deleteResource(`/api/v1/admin/gallery/${galId}`, token), 'delete gallery');

        const iRes = await apiRequest('/api/v1/inquiries', {
            method: 'POST',
            body: {
                cluster_id: clusterId,
                full_name: `Cascade Lead ${runId}`,
                email: `cas.${runId}@example.id`,
                phone: '081233344455',
                subject: `Cascade ${runId}`,
                message: 'Linked to temporary cluster',
            },
        });
        assert.equal(iRes.status, 201);
        const inqId = iRes.json.data.id;
        cleanup.push(() => deleteResource(`/api/v1/admin/inquiries/${inqId}`, token), 'delete inquiry');

        try {
            const delC = await deleteResource(`/api/v1/admin/clusters/${clusterId}`, token);
            assert.equal(delC.status, 200);

            const galList = await apiRequest('/api/v1/gallery');
            assert.equal(galList.status, 200);
            const survivedG = galList.json.data.find((g) => g.id === galId);
            assert.ok(survivedG, 'Gallery item must survive cluster deletion');
            assert.equal(survivedG.cluster_id, null);

            const inqList = await apiRequest('/api/v1/admin/inquiries', { token });
            const survivedI = (inqList.json.data ?? []).find((i) => i.id === inqId);
            assert.ok(survivedI, 'Inquiry must survive cluster deletion');
            assert.equal(survivedI.cluster_id, null);

            const unitCheck = await apiRequest(`/api/v1/admin/unit-types/${unitId}`, { token });
            assert.equal(unitCheck.status, 404, 'Linked unit type should cascade delete');
        } finally {
            await cleanup.runAll();
        }
    });

    it('T2-35 [M2] PATCH /api/v1/admin/inquiries/999999 returns 404 and invalid status returns 422', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();

        const missing = await updateResource('/api/v1/admin/inquiries/999999', token, { status: 'scheduled' }, 'PATCH');
        assert.equal(missing.status, 404);

        const created = await apiRequest('/api/v1/inquiries', {
            method: 'POST',
            body: {
                full_name: `Status Check ${runId}`,
                email: `stat.${runId}@example.id`,
                phone: '081299900011',
                subject: `Status ${runId}`,
                message: 'Check status enum validation',
            },
        });
        assert.equal(created.status, 201);
        const id = created.json.data.id;
        cleanup.push(() => deleteResource(`/api/v1/admin/inquiries/${id}`, token), 'cleanup inquiry');

        try {
            const bad = await updateResource(`/api/v1/admin/inquiries/${id}`, token, { status: 'invalid_state' }, 'PATCH');
            assert.equal(bad.status, 422);
        } finally {
            await cleanup.runAll();
        }
    });

    it('T2-36 [M3] 200-char Indonesian Unicode string in Admin cluster/facility form saves cleanly or returns 422 without crash', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();
        const longUnicode = `Hunian Tropis — “Kemala Nawasena” ${runId} `.padEnd(195, 'a') + '…';

        try {
            await withPage(browser, async (page) => {
                await loginAdminUi(page);
                await gotoAndWait(page, '/admin/fasilitas', 'networkidle');
                const addBtn = page.getByRole('button', { name: /tambah|buat|add/i }).first();
                if ((await addBtn.count()) > 0 && (await addBtn.isVisible())) await addBtn.click();

                await fillAccessibleField(page, /nama|name/i, longUnicode, 'input[name="name"]');
                const slugEl = page.getByLabel(/slug/i).first();
                if ((await slugEl.count()) > 0) await slugEl.fill(`unicode-${runId}`);

                const respP = page.waitForResponse((r) => r.url().includes('/api/v1/admin/facilities') && r.request().method() === 'POST');
                await page.getByRole('button', { name: /simpan|save|buat/i }).first().click();
                const res = await respP;
                assert.ok([201, 422].includes(res.status()), `Expected 201 or 422, got ${res.status()}`);
                if (res.status() === 201) {
                    const id = (await res.json())?.data?.id;
                    if (id) cleanup.push(() => deleteResource(`/api/v1/admin/facilities/${id}`, token), 'cleanup facility');
                }
            }, { allowHttpStatuses: [422] });
        } finally {
            await cleanup.runAll();
        }
    });

    // -------------------------------------------------------------------------
    // F-E2E-7: Public Editorial React Showcase (T2-37 .. T2-42)
    // -------------------------------------------------------------------------
    it('T2-37 [M3] Direct visit & reload on /klaster/slug-tidak-ditemukan serves 200 SPA with Not Found UI & back link', async () => {
        await withPage(browser, async (page) => {
            const res = await gotoAndWait(page, '/klaster/slug-tidak-ditemukan', 'networkidle');
            assert.equal(res.status(), 200);
            const body = await page.locator('body').innerText();
            assert.match(body, /tidak ditemukan|not found|kembali/i);
            const backLink = page.locator('a[href="/klaster"]').first();
            assert.ok((await backLink.count()) > 0);
        }, { allowHttpStatuses: [404] });
    });

    it('T2-38 [M3] Direct visit & reload on /rute-tidak-ada serves 200 SPA with graceful 404 UI & home link', async () => {
        await withPage(browser, async (page) => {
            const res = await gotoAndWait(page, '/rute-tidak-ada', 'networkidle');
            assert.equal(res.status(), 200);
            const body = await page.locator('body').innerText();
            assert.match(body, /404|tidak ditemukan|halaman|beranda/i);
            const homeLink = page.locator('a[href="/"]').first();
            assert.ok((await homeLink.count()) > 0);
        });
    });

    it('T2-39 [M3] Restrictive filters on /klaster yielding 0 matches display empty state + reset option', async () => {
        await withPage(browser, async (page) => {
            await gotoAndWait(page, '/klaster', 'networkidle');
            const priceFilter = page.getByLabel(/harga\s*maks|max\s*price|plafon/i).first();
            if ((await priceFilter.count()) > 0) {
                await priceFilter.fill('100000000');
                await page.waitForTimeout(300);
                const text = await page.locator('body').innerText();
                assert.match(text, /tidak ada|kosong|belum ditemukan|reset/i);
            }
        });
    });

    it('T2-40 [M3] KPR Simulator handles 0 DP, 95% DP, min/max tenor (5/25) & 0% interest without NaN/Infinity/-Rp', async () => {
        const list = await apiRequest('/api/v1/clusters');
        const slug = list.json.data[0].slug;

        await withPage(browser, async (page) => {
            await gotoAndWait(page, `/klaster/${slug}`, 'networkidle');
            const dp = page.getByLabel(/uang\s*muka|dp/i).first();
            const tenor = page.getByLabel(/tenor|jangka/i).first();
            const rate = page.getByLabel(/bunga|suku\s*bunga|interest/i).first();

            for (const [d, t, r] of [['0', '5', '0'], ['95', '25', '0'], ['20', '15', '7.5']]) {
                if ((await dp.count()) > 0) await dp.fill(d);
                if ((await tenor.count()) > 0) await tenor.fill(t);
                if ((await rate.count()) > 0) await rate.fill(r);
                await page.waitForTimeout(150);
                await assertPageRupiahFormatting(page, `KPR(${d},${t},${r})`);
                await assertNoPlaceholderLeaks(page, `KPR(${d},${t},${r})`);
            }
        });
    });

    it('T2-41 [M3] Toggling cluster sold_out & is_published=false updates /klaster & /klaster/{slug} immediately', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();
        const slug = `toggle-${runId}`;

        const created = await createResource('/api/v1/admin/clusters', token, {
            name: `Toggle ${runId}`,
            slug,
            tagline: 'Toggle test',
            description: 'Visibility test',
            architectural_style: 'Modern',
            location_zone: 'Barat',
            starting_price: 4500000000,
            total_units: 4,
            available_units: 0,
            status: 'sold_out',
            cover_image: '/assets/arch/cluster-wisesa.svg',
            siteplan_zone_code: 'Z-TOG',
            is_featured: false,
            is_published: true,
        });
        assert.equal(created.status, 201);
        const id = created.json.data.id;
        cleanup.push(() => deleteResource(`/api/v1/admin/clusters/${id}`, token), 'delete toggle cluster');

        try {
            await withPage(browser, async (page) => {
                await gotoAndWait(page, '/klaster', 'networkidle');
                const body = await page.locator('body').innerText();
                assert.ok(body.includes(`Toggle ${runId}`));
                assert.match(body, /terjual|sold\s*out/i);

                await updateResource(`/api/v1/admin/clusters/${id}`, token, {
                    name: `Toggle ${runId}`,
                    slug,
                    tagline: 'Toggle test',
                    description: 'Visibility test',
                    architectural_style: 'Modern',
                    location_zone: 'Barat',
                    starting_price: 4500000000,
                    total_units: 4,
                    available_units: 0,
                    status: 'sold_out',
                    cover_image: '/assets/arch/cluster-wisesa.svg',
                    siteplan_zone_code: 'Z-TOG',
                    is_featured: false,
                    is_published: false,
                });

                await page.reload({ waitUntil: 'networkidle' });
                assert.ok(!(await page.locator('body').innerText()).includes(`Toggle ${runId}`));
            });
        } finally {
            await cleanup.runAll();
        }
    });

    it('T2-42 [M3] Published cluster with 0 unit types renders /klaster/{slug} cleanly without JS errors', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();
        const slug = `empty-units-${runId}`;

        const created = await createResource('/api/v1/admin/clusters', token, {
            name: `Empty Units ${runId}`,
            slug,
            tagline: 'No units yet',
            description: 'Testing 0 unit types resilience',
            architectural_style: 'Modern',
            location_zone: 'Timur',
            starting_price: 3900000000,
            total_units: 12,
            available_units: 12,
            status: 'coming_soon',
            cover_image: '/assets/arch/cluster-mandala.svg',
            siteplan_zone_code: 'Z-EMP',
            is_featured: false,
            is_published: true,
        });
        assert.equal(created.status, 201);
        cleanup.push(() => deleteResource(`/api/v1/admin/clusters/${created.json.data.id}`, token), 'delete empty cluster');

        try {
            await withPage(browser, async (page) => {
                await gotoAndWait(page, `/klaster/${slug}`, 'networkidle');
                assert.ok((await page.locator('body').innerText()).includes(`Empty Units ${runId}`));
            });
        } finally {
            await cleanup.runAll();
        }
    });

    // -------------------------------------------------------------------------
    // F-E2E-8: Rupiah Formatting, Typography/Contrast & Responsive Integrity (T2-43 .. T2-48)
    // -------------------------------------------------------------------------
    it('T2-43 [M3] <CurrencyInput /> handles 0, 12-digit, pasted Rp string & mixed alpha characters cleanly', async () => {
        await withPage(browser, async (page) => {
            await loginAdminUi(page);
            await gotoAndWait(page, '/admin/klaster', 'networkidle');
            const addBtn = page.getByRole('button', { name: /tambah|buat|add/i }).first();
            if ((await addBtn.count()) > 0 && (await addBtn.isVisible())) await addBtn.click();

            const priceInput = page.getByLabel(/harga\s*mulai|starting\s*price/i).first();
            for (const [raw, expected] of [
                ['0', '0'],
                ['999999999999', '999.999.999.999'],
                ['Rp 4.250.000.000', '4.250.000.000'],
                ['450abc000', '450.000'],
            ]) {
                await priceInput.fill('');
                await priceInput.fill(raw);
                assert.equal(await priceInput.inputValue(), expected);
            }
        });
    });

    it('T2-44 [M3] Backspace on <CurrencyInput /> re-groups digits and submits clean integer 45000000 to backend', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();

        try {
            await withPage(browser, async (page) => {
                await loginAdminUi(page);
                await gotoAndWait(page, '/admin/klaster', 'networkidle');
                const addBtn = page.getByRole('button', { name: /tambah|buat|add/i }).first();
                if ((await addBtn.count()) > 0 && (await addBtn.isVisible())) await addBtn.click();

                await fillAccessibleField(page, /nama\s*klaster|name/i, `Backspace ${runId}`, 'input[name="name"]');
                const slugEl = page.getByLabel(/slug/i).first();
                if ((await slugEl.count()) > 0) await slugEl.fill(`backspace-${runId}`);

                const priceInput = page.getByLabel(/harga\s*mulai|starting\s*price/i).first();
                await priceInput.fill('');
                await priceInput.type('450000000');
                await priceInput.press('Backspace');
                assert.equal(await priceInput.inputValue(), '45.000.000');

                const tagEl = page.getByLabel(/tagline/i).first();
                if ((await tagEl.count()) > 0) await tagEl.fill('Tagline');
                const descEl = page.getByLabel(/deskripsi|description/i).first();
                if ((await descEl.count()) > 0) await descEl.fill('Deskripsi');

                const postP = page.waitForResponse((r) => r.url().includes('/api/v1/admin/clusters') && r.request().method() === 'POST');
                await page.getByRole('button', { name: /simpan|save|buat/i }).first().click();
                const res = await postP;
                assert.equal(res.status(), 201);
                const payload = await res.json();
                cleanup.push(() => deleteResource(`/api/v1/admin/clusters/${payload.data.id}`, token), 'delete cluster');
                assert.equal(Number(payload.data.starting_price), 45000000);
            });
        } finally {
            await cleanup.runAll();
        }
    });

    it('T2-45 [M3] 80+ char card title stays single-line truncated with title tooltip and zero overflow on 390x844 & 1440x900', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();
        const longName = `Klaster Eksklusif Kemala Nawasena Arsitektur Tropis Nusantara Panjang Sekali ${runId}`;

        const created = await createResource('/api/v1/admin/clusters', token, {
            name: longName,
            slug: `long-${runId}`,
            tagline: 'Long title test',
            description: 'Testing single line truncation',
            architectural_style: 'Tropical Modernist',
            location_zone: 'Utara',
            starting_price: 4100000000,
            total_units: 8,
            available_units: 8,
            status: 'available',
            cover_image: '/assets/arch/cluster-kirana.svg',
            siteplan_zone_code: 'Z-LONG',
            is_featured: false,
            is_published: true,
        });
        assert.equal(created.status, 201);
        cleanup.push(() => deleteResource(`/api/v1/admin/clusters/${created.json.data.id}`, token), 'delete long cluster');

        try {
            for (const mobile of [false, true]) {
                await withPage(browser, async (page) => {
                    await gotoAndWait(page, '/klaster', 'networkidle');
                    await assertNoHorizontalOverflow(page, `long:${mobile ? 'mobile' : 'desktop'}`);
                    await assertTypographyAndContrast(page, `long:${mobile ? 'mobile' : 'desktop'}`, { checkCardTitles: true });
                    const titleAttr = await page.locator(`[title="${longName}"]`).count();
                    assert.ok(titleAttr > 0, 'Expected truncated title tooltip matching full long cluster name');
                }, { mobile });
            }
        } finally {
            await cleanup.runAll();
        }
    });

    it('T2-46 [M3] 390x844 mobile drawers and Admin Create/Edit modals maintain zero horizontal overflow', async () => {
        await withPage(browser, async (page) => {
            await gotoAndWait(page, '/', 'networkidle');
            const pubToggle = page.getByRole('button', { name: /menu|navigasi|buka/i }).first();
            if ((await pubToggle.count()) > 0 && (await pubToggle.isVisible())) {
                await pubToggle.click();
                await assertNoHorizontalOverflow(page, 'mobile:public-drawer');
            }

            await loginAdminUi(page);
            await gotoAndWait(page, '/admin/klaster', 'networkidle');
            const addBtn = page.getByRole('button', { name: /tambah|buat|add/i }).first();
            if ((await addBtn.count()) > 0 && (await addBtn.isVisible())) {
                await addBtn.click();
                await assertNoHorizontalOverflow(page, 'mobile:admin-modal');
            }
        }, { mobile: true });
    });

    it('T2-47 [M3] Noir preset maintains WCAG contrast >= 4.5:1 body and >= 3:1 headings without dark-on-dark text', async () => {
        const { token } = await loginAdmin();
        const snapshot = await snapshotCompanyProfile(token);

        try {
            await updateResource('/api/v1/admin/profile', token, {
                ...snapshot,
                active_theme_preset: 'noir',
            });
            await withPage(browser, async (page) => {
                for (const route of ['/', '/klaster']) {
                    await gotoAndWait(page, route, 'networkidle');
                    await assertTypographyAndContrast(page, `noir:${route}`, { checkFaintSlate400: false });
                }
            });
        } finally {
            await restoreCompanyProfile(token, snapshot);
        }
    });

    it('T2-48 [M3] Full route sweep (7 public + 9 admin + /previews) has zero HTTP 500, zero pageerror & zero console.error', async () => {
        const list = await apiRequest('/api/v1/clusters');
        const slug = list.json.data[0].slug;

        await withPage(browser, async (page) => {
            for (const route of [
                '/previews/index.html',
                '/',
                '/tentang',
                '/klaster',
                `/klaster/${slug}`,
                '/fasilitas',
                '/galeri',
                '/kontak',
            ]) {
                const res = await gotoAndWait(page, route, 'networkidle');
                assert.equal(res.status(), 200, `${route} returned ${res.status()}`);
            }

            await loginAdminUi(page);
            for (const route of [
                '/admin',
                '/admin/profil',
                '/admin/klaster',
                '/admin/tipe-unit',
                '/admin/fasilitas',
                '/admin/galeri',
                '/admin/rekam-jejak',
                '/admin/pesan',
            ]) {
                const res = await gotoAndWait(page, route, 'networkidle');
                assert.equal(res.status(), 200, `${route} returned ${res.status()}`);
            }
        });
    });
});
