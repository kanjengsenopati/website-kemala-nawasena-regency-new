import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
    apiRequest,
    deleteResource,
    loginAdmin,
} from './helpers/api.mjs';
import {
    assertAllImagesLoaded,
    assertAllVisibleSvgsSized,
    assertCurrencyInputBehavior,
    assertNoHorizontalOverflow,
    assertNoOverlappingSiblings,
    assertNoPlaceholderLeaks,
    assertPageRupiahFormatting,
    assertRupiahText,
    assertTypographyAndContrast,
} from './helpers/assert.mjs';
import {
    fillAccessibleField,
    gotoAndWait,
    launchBrowser,
    loginAdminUi,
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
const SCREENSHOT_DIR = path.resolve(__dirname, '..', '..', 'test-results', 'e2e');

let browser = null;

async function getBrowser() {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
    if (!browser) {
        browser = await launchBrowser();
    }
    return browser;
}

after(async () => {
    if (browser) {
        await browser.close();
    }
});

describe('Tier 4 — Real-World Application Scenarios (T4-01 .. T4-07)', () => {
    it('T4-01 [M3] Prospective Luxury Buyer End-to-End Journey (/ -> /tentang -> /klaster -> /klaster/:slug -> /kontak)', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();

        try {
            await withPage(await getBrowser(), async (page) => {
                // 1. Home
                await gotoAndWait(page, '/', 'networkidle');
                const homeText = await page.locator('body').innerText();
                assert.match(homeText, /Kemala Nawasena/i);
                await assertPageRupiahFormatting(page, 'T4-01:/');

                // 2. About
                await page.locator('a[href="/tentang"]').first().click();
                await page.waitForLoadState('networkidle');
                assert.match(await page.locator('body').innerText(), /visi|misi|filosofi|arsitek/i);

                // 3. Clusters + filter
                await page.locator('a[href="/klaster"]').first().click();
                await page.waitForLoadState('networkidle');
                const statusSelect = page.getByLabel(/status/i).first();
                if ((await statusSelect.count()) > 0) {
                    await statusSelect.selectOption('available');
                    await page.waitForTimeout(250);
                }

                // 4. Cluster Detail + Floorplan + KPR
                await page.locator('a[href^="/klaster/"]').first().click();
                await page.waitForLoadState('networkidle');
                const floor2 = page.getByRole('button', { name: /lantai\s*2|floor\s*2/i }).first();
                if ((await floor2.count()) > 0) await floor2.click();

                const dp = page.getByLabel(/uang\s*muka|dp/i).first();
                if ((await dp.count()) > 0) {
                    await dp.fill('25');
                    await page.waitForTimeout(150);
                }
                await assertPageRupiahFormatting(page, 'T4-01:/klaster/:slug');

                // 5. Contact & Inquiry submission
                const cta = page.locator('a[href*="/kontak"]').first();
                if ((await cta.count()) > 0) {
                    await cta.click();
                    await page.waitForLoadState('networkidle');
                } else {
                    await gotoAndWait(page, '/kontak', 'networkidle');
                }

                await fillAccessibleField(page, /nama/i, `Luxury Buyer ${runId}`, 'input[name="full_name"]');
                await fillAccessibleField(page, /email|surel/i, `luxury.${runId}@example.id`, 'input[name="email"]');
                await fillAccessibleField(page, /telepon|whatsapp|hp|phone/i, '081199988877', 'input[name="phone"]');
                await fillAccessibleField(page, /subjek|perihal|subject/i, `Private Viewing ${runId}`, 'input[name="subject"]');
                await fillAccessibleField(page, /pesan|catatan|message/i, 'Tertarik dengan unit menghadap courtyard.', 'textarea[name="message"]');

                const postP = page.waitForResponse((r) => r.url().includes('/api/v1/inquiries') && r.request().method() === 'POST');
                await page.getByRole('button', { name: /kirim|submit|ajukan/i }).first().click();
                const postRes = await postP;
                assert.equal(postRes.status(), 201);
                const created = await postRes.json();
                cleanup.push(() => deleteResource(`/api/v1/admin/inquiries/${created.data.id}`, token), 'delete T4-01 inquiry');

                await page.waitForTimeout(250);
                assert.match(await page.locator('body').innerText(), /terima kasih|berhasil|terkirim/i);
            });
        } finally {
            await cleanup.runAll();
        }
    });

    it('T4-02 [M3] Marketing Admin Campaign Launch & Live Public Verification Journey', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const snapshot = await snapshotCompanyProfile(token);
        const cleanup = new CleanupStack();

        const campaignHero = `Kampanye Musim Tropis ${runId}`;
        const clusterName = `Klaster Kampanye ${runId}`;
        const clusterSlug = `kampanye-${runId}`;
        const unitName = `Tipe Paviliun ${runId}`;
        const galTitle = `Visual Kampanye ${runId}`;

        try {
            await withPage(await getBrowser(), async (page) => {
                // 1. Login & Dashboard
                await loginAdminUi(page);
                await gotoAndWait(page, '/admin', 'networkidle');
                assert.match(await page.locator('body').innerText(), /klaster|pesan/i);

                // 2. Profile hero + pavilion theme
                await gotoAndWait(page, '/admin/profil', 'networkidle');
                await fillAccessibleField(page, /hero\s*title|judul\s*hero/i, campaignHero, 'input[name="hero_title"]');
                const preset = page.getByLabel(/tema|theme|preset/i).first();
                if ((await preset.count()) > 0) await preset.selectOption('pavilion');
                const profP = page.waitForResponse((r) => r.url().includes('/api/v1/admin/profile') && r.request().method() === 'PUT');
                await page.getByRole('button', { name: /simpan|save|perbarui/i }).first().click();
                assert.equal((await profP).status(), 200);

                // 3. Create Cluster
                await gotoAndWait(page, '/admin/klaster', 'networkidle');
                const addC = page.getByRole('button', { name: /tambah|buat|add/i }).first();
                if ((await addC.count()) > 0 && (await addC.isVisible())) await addC.click();
                await fillAccessibleField(page, /nama\s*klaster|name/i, clusterName, 'input[name="name"]');
                const cSlug = page.getByLabel(/slug/i).first();
                if ((await cSlug.count()) > 0) await cSlug.fill(clusterSlug);
                await assertCurrencyInputBehavior(page.getByLabel(/harga\s*mulai|starting\s*price/i).first(), '6150000000', '6.150.000.000');
                const tagEl = page.getByLabel(/tagline/i).first();
                if ((await tagEl.count()) > 0) await tagEl.fill(`Kampanye ${runId}`);
                const descEl = page.getByLabel(/deskripsi|description/i).first();
                if ((await descEl.count()) > 0) await descEl.fill(`Deskripsi kampanye ${runId}`);

                const cPostP = page.waitForResponse((r) => r.url().includes('/api/v1/admin/clusters') && r.request().method() === 'POST');
                await page.getByRole('button', { name: /simpan|save|buat/i }).first().click();
                const clusterId = (await (await cPostP).json()).data.id;
                cleanup.push(() => deleteResource(`/api/v1/admin/clusters/${clusterId}`, token), 'delete T4-02 cluster');

                // 4. Create Unit Type
                await gotoAndWait(page, '/admin/tipe-unit', 'networkidle');
                const addU = page.getByRole('button', { name: /tambah|buat|add/i }).first();
                if ((await addU.count()) > 0 && (await addU.isVisible())) await addU.click();
                await page.getByLabel(/klaster|cluster/i).first().selectOption({ value: String(clusterId) });
                await fillAccessibleField(page, /nama\s*tipe|nama|name/i, unitName, 'input[name="name"]');
                const uSlug = page.getByLabel(/slug/i).first();
                if ((await uSlug.count()) > 0) await uSlug.fill(`unit-${runId}`);
                await assertCurrencyInputBehavior(page.getByLabel(/harga|price/i).first(), '6450000000', '6.450.000.000');

                const uPostP = page.waitForResponse((r) => r.url().includes('/api/v1/admin/unit-types') && r.request().method() === 'POST');
                await page.getByRole('button', { name: /simpan|save|buat/i }).first().click();
                const unitId = (await (await uPostP).json()).data.id;
                cleanup.push(() => deleteResource(`/api/v1/admin/unit-types/${unitId}`, token), 'delete T4-02 unit');

                // 5. Upload & publish Gallery
                await gotoAndWait(page, '/admin/galeri', 'networkidle');
                const addG = page.getByRole('button', { name: /tambah|buat|add/i }).first();
                if ((await addG.count()) > 0 && (await addG.isVisible())) await addG.click();
                const upP = page.waitForResponse((r) => r.url().includes('/api/v1/admin/media/upload') && r.request().method() === 'POST');
                await page.locator('input[type="file"]').first().setInputFiles({
                    name: `campaign-${runId}.png`,
                    mimeType: 'image/png',
                    buffer: createValidPngBuffer(4, 4),
                });
                const upJson = await (await upP).json();
                await fillAccessibleField(page, /judul|title/i, galTitle, 'input[name="title"]');
                const gSlug = page.getByLabel(/slug/i).first();
                if ((await gSlug.count()) > 0) await gSlug.fill(`gal-${runId}`);

                const gPostP = page.waitForResponse((r) => r.url().includes('/api/v1/admin/gallery') && r.request().method() === 'POST');
                await page.getByRole('button', { name: /simpan|save|buat/i }).first().click();
                const galId = (await (await gPostP).json()).data.id;
                cleanup.push(() => deleteResource(`/api/v1/admin/gallery/${galId}`, token), 'delete T4-02 gallery');

                // 6. Fresh public context verification
                await withPage(await getBrowser(), async (pubPage) => {
                    await gotoAndWait(pubPage, '/', 'networkidle');
                    assert.ok((await pubPage.locator('body').innerText()).includes(campaignHero));

                    await gotoAndWait(pubPage, '/klaster', 'networkidle');
                    const klText = await pubPage.locator('body').innerText();
                    assert.ok(klText.includes(clusterName));
                    assert.ok(klText.includes('Rp 6.150.000.000'));

                    await gotoAndWait(pubPage, `/klaster/${clusterSlug}`, 'networkidle');
                    const detText = await pubPage.locator('body').innerText();
                    assert.ok(detText.includes(unitName));
                    assert.ok(detText.includes('Rp 6.450.000.000'));

                    await gotoAndWait(pubPage, '/galeri', 'networkidle');
                    assert.ok((await pubPage.locator('body').innerText()).includes(galTitle));
                    const img = pubPage.locator(`img[src*="${upJson.url}"]`).first();
                    assert.ok(await img.evaluate((el) => el.complete && el.naturalWidth > 0));
                });
            });
        } finally {
            await cleanup.runAll();
            await restoreCompanyProfile(token, snapshot);
        }
    });

    it('T4-03 [M3] Sales Executive Lead Management & Triage (/kontak -> /admin -> /admin/pesan)', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();

        try {
            await withPage(await getBrowser(), async (page) => {
                // Lead A
                await gotoAndWait(page, '/kontak', 'networkidle');
                await fillAccessibleField(page, /nama/i, `Lead A ${runId}`, 'input[name="full_name"]');
                await fillAccessibleField(page, /email|surel/i, `leada.${runId}@example.id`, 'input[name="email"]');
                await fillAccessibleField(page, /telepon|whatsapp|hp|phone/i, '081211111111', 'input[name="phone"]');
                await fillAccessibleField(page, /subjek|perihal|subject/i, `Brosur ${runId}`, 'input[name="subject"]');
                await fillAccessibleField(page, /pesan|catatan|message/i, 'Minta brosur digital.', 'textarea[name="message"]');
                const pA = page.waitForResponse((r) => r.url().includes('/api/v1/inquiries') && r.request().method() === 'POST');
                await page.getByRole('button', { name: /kirim|submit|ajukan/i }).first().click();
                const idA = (await (await pA).json()).data.id;
                cleanup.push(() => deleteResource(`/api/v1/admin/inquiries/${idA}`, token), 'delete Lead A');

                // Lead B
                await gotoAndWait(page, '/kontak', 'networkidle');
                await fillAccessibleField(page, /nama/i, `Lead B ${runId}`, 'input[name="full_name"]');
                await fillAccessibleField(page, /email|surel/i, `leadb.${runId}@example.id`, 'input[name="email"]');
                await fillAccessibleField(page, /telepon|whatsapp|hp|phone/i, '081222222222', 'input[name="phone"]');
                await fillAccessibleField(page, /subjek|perihal|subject/i, `Viewing ${runId}`, 'input[name="subject"]');
                await fillAccessibleField(page, /pesan|catatan|message/i, 'Jadwal survei akhir pekan.', 'textarea[name="message"]');
                const pB = page.waitForResponse((r) => r.url().includes('/api/v1/inquiries') && r.request().method() === 'POST');
                await page.getByRole('button', { name: /kirim|submit|ajukan/i }).first().click();
                const idB = (await (await pB).json()).data.id;
                cleanup.push(() => deleteResource(`/api/v1/admin/inquiries/${idB}`, token), 'delete Lead B');

                // Admin Triage
                await loginAdminUi(page);
                await gotoAndWait(page, '/admin', 'networkidle');
                assert.ok((await page.locator('body').innerText()).includes(`Lead B ${runId}`));

                await gotoAndWait(page, '/admin/pesan', 'networkidle');
                const rowA = page.locator('tr, article, div').filter({ hasText: `Lead A ${runId}` }).last();
                await rowA.locator('select').first().selectOption('contacted');
                const noteA = rowA.locator('textarea, input[type="text"]').first();
                if ((await noteA.count()) > 0) await noteA.fill(`Sudah dihubungi WA ${runId}`);
                const patchA = page.waitForResponse((r) => r.url().includes(`/api/v1/admin/inquiries/${idA}`) && r.request().method() === 'PATCH');
                await rowA.getByRole('button', { name: /simpan|save|perbarui/i }).first().click();
                assert.equal((await patchA).status(), 200);

                const rowB = page.locator('tr, article, div').filter({ hasText: `Lead B ${runId}` }).last();
                await rowB.locator('select').first().selectOption('scheduled');
                const noteB = rowB.locator('textarea, input[type="text"]').first();
                if ((await noteB.count()) > 0) await noteB.fill(`Terjadwal Minggu ${runId}`);
                const patchB = page.waitForResponse((r) => r.url().includes(`/api/v1/admin/inquiries/${idB}`) && r.request().method() === 'PATCH');
                await rowB.getByRole('button', { name: /simpan|save|perbarui/i }).first().click();
                assert.equal((await patchB).status(), 200);

                await page.reload({ waitUntil: 'networkidle' });
                const reloaded = await page.locator('body').innerText();
                assert.ok(reloaded.includes(`Sudah dihubungi WA ${runId}`));
                assert.ok(reloaded.includes(`Terjadwal Minggu ${runId}`));
            });
        } finally {
            await cleanup.runAll();
        }
    });

    it('T4-04 [M3] Desktop (1440x900) Full-Site Visual, Contrast, Typography, Media & Runtime Audit', async () => {
        const list = await apiRequest('/api/v1/clusters');
        const slug = list.json.data[0].slug;
        const targets = [
            { route: '/', name: 'desktop-home' },
            { route: '/tentang', name: 'desktop-tentang' },
            { route: '/klaster', name: 'desktop-klaster' },
            { route: `/klaster/${slug}`, name: 'desktop-klaster-detail' },
            { route: '/fasilitas', name: 'desktop-fasilitas' },
            { route: '/galeri', name: 'desktop-galeri' },
            { route: '/kontak', name: 'desktop-kontak' },
            { route: '/previews/index.html', name: 'desktop-previews-hub' },
            { route: '/previews/option-a-limestone.html', name: 'desktop-preview-a' },
            { route: '/previews/option-b-noir-monolith.html', name: 'desktop-preview-b' },
            { route: '/previews/option-c-tropical-pavilion.html', name: 'desktop-preview-c' },
        ];

        await withPage(await getBrowser(), async (page) => {
            for (const { route, name } of targets) {
                const res = await gotoAndWait(page, route, 'networkidle');
                assert.equal(res.status(), 200, `${route} returned ${res.status()}`);
                await assertAllImagesLoaded(page, name);
                await assertAllVisibleSvgsSized(page, name);
                await assertNoHorizontalOverflow(page, name);
                await assertNoOverlappingSiblings(page, name);
                await assertNoPlaceholderLeaks(page, name);
                if (!route.startsWith('/previews')) {
                    await assertTypographyAndContrast(page, name, { checkCardTitles: true });
                }
                await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${name}.png`), fullPage: false });
            }
        });
    });

    it('T4-05 [M3] Mobile (390x844) Responsive Layout, Drawer Navigation & Visual Audit', async () => {
        const list = await apiRequest('/api/v1/clusters');
        const slug = list.json.data[0].slug;
        const targets = [
            { route: '/', name: 'mobile-home' },
            { route: '/tentang', name: 'mobile-tentang' },
            { route: '/klaster', name: 'mobile-klaster' },
            { route: `/klaster/${slug}`, name: 'mobile-klaster-detail' },
            { route: '/fasilitas', name: 'mobile-fasilitas' },
            { route: '/galeri', name: 'mobile-galeri' },
            { route: '/kontak', name: 'mobile-kontak' },
            { route: '/previews/index.html', name: 'mobile-previews-hub' },
            { route: '/previews/option-a-limestone.html', name: 'mobile-preview-a' },
            { route: '/previews/option-b-noir-monolith.html', name: 'mobile-preview-b' },
            { route: '/previews/option-c-tropical-pavilion.html', name: 'mobile-preview-c' },
        ];

        await withPage(await getBrowser(), async (page) => {
            for (const { route, name } of targets) {
                const res = await gotoAndWait(page, route, 'networkidle');
                assert.equal(res.status(), 200, `${route} returned ${res.status()}`);
                await assertNoHorizontalOverflow(page, name);
                await assertAllImagesLoaded(page, name);
                await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${name}.png`), fullPage: false });
            }

            await gotoAndWait(page, '/', 'networkidle');
            const toggle = page.getByRole('button', { name: /menu|navigasi|buka/i }).first();
            if ((await toggle.count()) > 0 && (await toggle.isVisible())) {
                await toggle.click();
                for (const href of ['/tentang', '/klaster', '/fasilitas', '/galeri', '/kontak']) {
                    const navLink = page.locator(`a[href="${href}"]`).last();
                    assert.ok((await navLink.count()) > 0, `Mobile drawer missing link ${href}`);
                }
                await page.locator('a[href="/fasilitas"]').last().click();
                await page.waitForLoadState('networkidle');
                assert.match(page.url(), /\/fasilitas/);
            }
        }, { mobile: true });
    });

    it('T4-06 [M3] Admin Panel Full-Workflow & <CurrencyInput /> id-ID Formatting Compliance Audit (1440x900)', async () => {
        const list = await apiRequest('/api/v1/clusters');
        const slug = list.json.data[0].slug;

        await withPage(await getBrowser(), async (page) => {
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
                assert.equal(res.status(), 200);
                await assertNoHorizontalOverflow(page, route);
                await assertPageRupiahFormatting(page, route);
            }

            // Verify CurrencyInput on /admin/klaster
            await gotoAndWait(page, '/admin/klaster', 'networkidle');
            const addC = page.getByRole('button', { name: /tambah|buat|add/i }).first();
            if ((await addC.count()) > 0 && (await addC.isVisible())) await addC.click();
            await assertCurrencyInputBehavior(page.getByLabel(/harga\s*mulai|starting\s*price/i).first(), '3850000000', '3.850.000.000');

            // Verify CurrencyInput on /admin/tipe-unit
            await gotoAndWait(page, '/admin/tipe-unit', 'networkidle');
            const addU = page.getByRole('button', { name: /tambah|buat|add/i }).first();
            if ((await addU.count()) > 0 && (await addU.isVisible())) await addU.click();
            await assertCurrencyInputBehavior(page.getByLabel(/harga|price/i).first(), '3850000000', '3.850.000.000');

            // Verify KPR Simulator on /klaster/:slug
            await gotoAndWait(page, `/klaster/${slug}`, 'networkidle');
            const kprPrice = page.getByLabel(/harga\s*(properti|unit)|plafon/i).first();
            if ((await kprPrice.count()) > 0) {
                await assertCurrencyInputBehavior(kprPrice, '3850000000', '3.850.000.000');
            }
            const rpMatch = (await page.locator('body').innerText()).match(/Rp\s?\d{1,3}(\.\d{3})*/);
            if (rpMatch) assertRupiahText(rpMatch[0], 'T4-06 KPR');
        });
    });

    it('T4-07 [M3] Interactive Architectural Tools Exploration (Masterplan Map, Floorplan Switcher & Gallery Lightbox)', async () => {
        const list = await apiRequest('/api/v1/clusters');
        const slug = list.json.data[0].slug;

        await withPage(await getBrowser(), async (page) => {
            // 1. Masterplan interactive zones on /fasilitas
            await gotoAndWait(page, '/fasilitas', 'networkidle');
            const zoneButtons = page.locator('button[data-zone], [role="button"][aria-label*="Zona"], button:has-text("Zona")');
            if ((await zoneButtons.count()) >= 2) {
                await zoneButtons.nth(0).click();
                const t1 = await page.locator('body').innerText();
                await zoneButtons.nth(1).click();
                const t2 = await page.locator('body').innerText();
                assert.notEqual(t1, t2, 'Masterplan zone click should update active zone details');
            }

            // 2. Floorplan switcher on /klaster/:slug
            await gotoAndWait(page, `/klaster/${slug}`, 'networkidle');
            const l1 = page.getByRole('button', { name: /lantai\s*1|floor\s*1/i }).first();
            const l2 = page.getByRole('button', { name: /lantai\s*2|floor\s*2/i }).first();
            if ((await l1.count()) > 0 && (await l2.count()) > 0) {
                await l2.click();
                await page.waitForTimeout(150);
                await l1.click();
                await page.waitForTimeout(150);
            }

            // 3. Gallery category filter & lightbox
            await gotoAndWait(page, '/galeri', 'networkidle');
            const extBtn = page.getByRole('button', { name: /exterior|eksterior/i }).first();
            if ((await extBtn.count()) > 0) {
                await extBtn.click();
                await page.waitForTimeout(200);
            }
            const galleryCard = page.locator('article button, article img, [role="button"] img').first();
            if ((await galleryCard.count()) > 0) {
                await galleryCard.click();
                await page.waitForTimeout(250);
                await assertAllImagesLoaded(page, 'gallery-lightbox');
                await page.keyboard.press('Escape');
                await page.waitForTimeout(150);
            }
        });
    });
});
