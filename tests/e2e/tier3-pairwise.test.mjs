import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import {
    apiRequest,
    assertNoStore,
    createResource,
    deleteResource,
    loginAdmin,
    rawRequest,
    updateResource,
} from './helpers/api.mjs';
import {
    assertAllImagesLoaded,
    assertAllVisibleSvgsSized,
    assertCurrencyInputBehavior,
    assertNoHorizontalOverflow,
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

let browser;

before(async () => {
    browser = await launchBrowser();
});

after(async () => {
    if (browser) {
        await browser.close();
    }
});

describe('Tier 3 — Cross-Feature Pairwise Integration (T3-01 .. T3-12)', () => {
    it('T3-01 [M3] Admin edits company_profiles -> SQLite -> Public / & /tentang immediate propagation with no-store', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const snapshot = await snapshotCompanyProfile(token);
        const heroTitle = `Arsitektur Teduh E2E ${runId}`;
        const tagline = `Hunian Kurasi Terbatas ${runId}`;
        const aboutSummary = `Profil pengembang teruji otomatis ${runId}.`;

        try {
            await withPage(browser, async (page) => {
                await loginAdminUi(page);
                await gotoAndWait(page, '/admin/profil', 'networkidle');

                await fillAccessibleField(page, /hero\s*title|judul\s*hero/i, heroTitle, 'input[name="hero_title"]');
                await fillAccessibleField(page, /tagline/i, tagline, 'input[name="tagline"]');
                await fillAccessibleField(page, /ringkasan\s*tentang|about\s*summary/i, aboutSummary, 'textarea[name="about_summary"]');

                const saveP = page.waitForResponse((r) => r.url().includes('/api/v1/admin/profile') && r.request().method() === 'PUT');
                await page.getByRole('button', { name: /simpan|save|perbarui/i }).first().click();
                assert.equal((await saveP).status(), 200);

                const homeResP = page.waitForResponse((r) => r.url().includes('/api/v1/home'));
                await gotoAndWait(page, '/', 'networkidle');
                const homeApiRes = await homeResP;
                assert.ok((homeApiRes.headers()['cache-control'] || '').toLowerCase().includes('no-store'));

                await page.reload({ waitUntil: 'networkidle' });
                const homeBody = await page.locator('body').innerText();
                assert.ok(homeBody.includes(heroTitle));

                const profResP = page.waitForResponse((r) => r.url().includes('/api/v1/profile'));
                await gotoAndWait(page, '/tentang', 'networkidle');
                const profApiRes = await profResP;
                assert.ok((profApiRes.headers()['cache-control'] || '').toLowerCase().includes('no-store'));

                await page.reload({ waitUntil: 'networkidle' });
                const aboutBody = await page.locator('body').innerText();
                assert.ok(aboutBody.includes(aboutSummary));
            });
        } finally {
            await restoreCompanyProfile(token, snapshot);
        }

        await withPage(browser, async (page) => {
            await gotoAndWait(page, '/', 'networkidle');
            assert.ok((await page.locator('body').innerText()).includes(snapshot.hero_title));
        });
    });

    it('T3-02 [M3] Admin switches active_theme_preset (noir -> pavilion -> limestone) -> Public / styling & contrast verification', async () => {
        const { token } = await loginAdmin();
        const snapshot = await snapshotCompanyProfile(token);
        const styles = {};

        try {
            await withPage(browser, async (page) => {
                await loginAdminUi(page);

                for (const preset of ['noir', 'pavilion', 'limestone']) {
                    await gotoAndWait(page, '/admin/profil', 'networkidle');
                    const presetSelect = page.getByLabel(/tema|theme|preset/i).first();
                    await presetSelect.selectOption(preset);

                    const putP = page.waitForResponse((r) => r.url().includes('/api/v1/admin/profile') && r.request().method() === 'PUT');
                    await page.getByRole('button', { name: /simpan|save|perbarui/i }).first().click();
                    assert.equal((await putP).status(), 200);

                    const homeP = page.waitForResponse((r) => r.url().includes('/api/v1/home'));
                    await gotoAndWait(page, '/', 'networkidle');
                    const homeJson = await (await homeP).json();
                    assert.equal(homeJson.profile.active_theme_preset, preset);

                    styles[preset] = await page.evaluate(() => ({
                        bg: window.getComputedStyle(document.body).backgroundColor,
                        color: window.getComputedStyle(document.body).color,
                    }));

                    await assertTypographyAndContrast(page, `T3-02:${preset}`, {
                        checkFaintSlate400: preset !== 'noir',
                    });
                }
            });

            assert.notEqual(styles.noir.bg, styles.limestone.bg);
            assert.notEqual(styles.noir.bg, styles.pavilion.bg);
        } finally {
            await restoreCompanyProfile(token, snapshot);
        }
    });

    it('T3-03 [M3] Admin creates Cluster + Unit Type (<CurrencyInput />) -> Public /klaster & /klaster/:slug -> Cleanup', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();
        const clusterSlug = `klaster-${runId}`;
        const clusterName = `Klaster E2E ${runId}`;
        const unitName = `Tipe E2E 240 ${runId}`;
        let clusterId = null;
        let unitId = null;

        try {
            await withPage(browser, async (page) => {
                await loginAdminUi(page);

                // 1. Create cluster
                await gotoAndWait(page, '/admin/klaster', 'networkidle');
                const addC = page.getByRole('button', { name: /tambah|buat|add/i }).first();
                if ((await addC.count()) > 0 && (await addC.isVisible())) await addC.click();

                await fillAccessibleField(page, /nama\s*klaster|name/i, clusterName, 'input[name="name"]');
                const slugEl = page.getByLabel(/slug/i).first();
                if ((await slugEl.count()) > 0) await slugEl.fill(clusterSlug);

                const startPrice = page.getByLabel(/harga\s*mulai|starting\s*price/i).first();
                await assertCurrencyInputBehavior(startPrice, '4750000000', '4.750.000.000');
                const tagEl = page.getByLabel(/tagline/i).first();
                if ((await tagEl.count()) > 0) await tagEl.fill(`Tagline ${runId}`);
                const descEl = page.getByLabel(/deskripsi|description/i).first();
                if ((await descEl.count()) > 0) await descEl.fill(`Deskripsi ${runId}`);

                const cPostP = page.waitForResponse((r) => r.url().includes('/api/v1/admin/clusters') && r.request().method() === 'POST');
                await page.getByRole('button', { name: /simpan|save|buat/i }).first().click();
                const cRes = await cPostP;
                assert.equal(cRes.status(), 201);
                clusterId = (await cRes.json()).data.id;
                cleanup.push(() => deleteResource(`/api/v1/admin/clusters/${clusterId}`, token), 'delete T3-03 cluster');

                // 2. Create unit type under cluster
                await gotoAndWait(page, '/admin/tipe-unit', 'networkidle');
                const addU = page.getByRole('button', { name: /tambah|buat|add/i }).first();
                if ((await addU.count()) > 0 && (await addU.isVisible())) await addU.click();

                const clusterSelect = page.getByLabel(/klaster|cluster/i).first();
                await clusterSelect.selectOption({ value: String(clusterId) });
                await fillAccessibleField(page, /nama\s*tipe|nama|name/i, unitName, 'input[name="name"]');
                const uSlug = page.getByLabel(/slug/i).first();
                if ((await uSlug.count()) > 0) await uSlug.fill(`tipe-240-${runId}`);
                const uPrice = page.getByLabel(/harga|price/i).first();
                await assertCurrencyInputBehavior(uPrice, '5250000000', '5.250.000.000');

                const lt = page.getByLabel(/luas\s*tanah|land\s*area/i).first();
                if ((await lt.count()) > 0) await lt.fill('200');
                const lb = page.getByLabel(/luas\s*bangunan|building\s*area/i).first();
                if ((await lb.count()) > 0) await lb.fill('240');
                const kt = page.getByLabel(/kamar\s*tidur|bedrooms/i).first();
                if ((await kt.count()) > 0) await kt.fill('4');

                const uPostP = page.waitForResponse((r) => r.url().includes('/api/v1/admin/unit-types') && r.request().method() === 'POST');
                await page.getByRole('button', { name: /simpan|save|buat/i }).first().click();
                const uRes = await uPostP;
                assert.equal(uRes.status(), 201);
                unitId = (await uRes.json()).data.id;
                cleanup.push(() => deleteResource(`/api/v1/admin/unit-types/${unitId}`, token), 'delete T3-03 unit');

                // 3. Verify /klaster and /klaster/:slug
                await gotoAndWait(page, '/klaster', 'networkidle');
                await page.reload({ waitUntil: 'networkidle' });
                const listText = await page.locator('body').innerText();
                assert.ok(listText.includes(clusterName));
                assert.ok(listText.includes('Rp 4.750.000.000'));

                await page.locator(`a[href*="/klaster/${clusterSlug}"]`).first().click();
                await page.waitForLoadState('networkidle');
                const detailText = await page.locator('body').innerText();
                assert.ok(detailText.includes(unitName));
                assert.ok(detailText.includes('Rp 5.250.000.000'));
                assert.ok(detailText.includes('200'));
                assert.ok(detailText.includes('240'));
            });
        } finally {
            await cleanup.runAll();
        }

        const afterDel = await apiRequest(`/api/v1/clusters/${clusterSlug}`);
        assert.equal(afterDel.status, 404);
    });

    it('T3-04 [M3] Admin creates & updates Facility -> Public /fasilitas category & content reflection -> Cleanup', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();
        const initName = `Paviliun Meditasi ${runId}`;
        const updName = `Paviliun Wellness ${runId}`;
        let facId = null;

        try {
            await withPage(browser, async (page) => {
                await loginAdminUi(page);
                await gotoAndWait(page, '/admin/fasilitas', 'networkidle');
                const addBtn = page.getByRole('button', { name: /tambah|buat|add/i }).first();
                if ((await addBtn.count()) > 0 && (await addBtn.isVisible())) await addBtn.click();

                await fillAccessibleField(page, /nama|name/i, initName, 'input[name="name"]');
                const slugEl = page.getByLabel(/slug/i).first();
                if ((await slugEl.count()) > 0) await slugEl.fill(`meditasi-${runId}`);
                const catEl = page.getByLabel(/kategori|category/i).first();
                if ((await catEl.count()) > 0) await catEl.selectOption('wellness');
                const metricEl = page.getByLabel(/metrik|highlight/i).first();
                if ((await metricEl.count()) > 0) await metricEl.fill('850 m²');

                const postP = page.waitForResponse((r) => r.url().includes('/api/v1/admin/facilities') && r.request().method() === 'POST');
                await page.getByRole('button', { name: /simpan|save|buat/i }).first().click();
                const res = await postP;
                assert.equal(res.status(), 201);
                facId = (await res.json()).data.id;
                cleanup.push(() => deleteResource(`/api/v1/admin/facilities/${facId}`, token), 'delete T3-04 facility');

                await gotoAndWait(page, '/fasilitas', 'networkidle');
                const wellBtn = page.getByRole('button', { name: /wellness/i }).first();
                if ((await wellBtn.count()) > 0) await wellBtn.click();
                await page.waitForTimeout(200);
                const facText = await page.locator('body').innerText();
                assert.ok(facText.includes(initName));
                assert.ok(facText.includes('850 m²'));

                await gotoAndWait(page, '/admin/fasilitas', 'networkidle');
                const row = page.locator('tr, article, div').filter({ hasText: initName }).last();
                await row.getByRole('button', { name: /edit|ubah/i }).first().click();
                await fillAccessibleField(page, /nama|name/i, updName, 'input[name="name"]');
                const metricEl2 = page.getByLabel(/metrik|highlight/i).first();
                if ((await metricEl2.count()) > 0) await metricEl2.fill('920 m²');

                const putP = page.waitForResponse((r) => r.url().includes(`/api/v1/admin/facilities/${facId}`) && r.request().method() === 'PUT');
                await page.getByRole('button', { name: /simpan|save|perbarui/i }).first().click();
                assert.equal((await putP).status(), 200);

                await gotoAndWait(page, '/fasilitas', 'networkidle');
                await page.reload({ waitUntil: 'networkidle' });
                const updatedText = await page.locator('body').innerText();
                assert.ok(updatedText.includes(updName));
                assert.ok(updatedText.includes('920 m²'));
                assert.ok(!updatedText.includes(initName));
            });
        } finally {
            await cleanup.runAll();
        }
    });

    it('T3-05 [M3] Admin uploads PNG via /api/v1/admin/media/upload + attaches to Gallery -> Public /galeri (naturalWidth > 0)', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();
        const title = `Perspektif E2E ${runId}`;

        try {
            await withPage(browser, async (page) => {
                await loginAdminUi(page);
                await gotoAndWait(page, '/admin/galeri', 'networkidle');
                const addBtn = page.getByRole('button', { name: /tambah|buat|add/i }).first();
                if ((await addBtn.count()) > 0 && (await addBtn.isVisible())) await addBtn.click();

                const upP = page.waitForResponse((r) => r.url().includes('/api/v1/admin/media/upload') && r.request().method() === 'POST');
                await page.locator('input[type="file"]').first().setInputFiles({
                    name: `perspektif-${runId}.png`,
                    mimeType: 'image/png',
                    buffer: createValidPngBuffer(4, 4),
                });
                const upRes = await upP;
                assert.equal(upRes.status(), 201);
                const upJson = await upRes.json();
                assert.ok(upJson.url.startsWith('/media/uploads/'));

                await fillAccessibleField(page, /judul|title/i, title, 'input[name="title"]');
                const slugEl = page.getByLabel(/slug/i).first();
                if ((await slugEl.count()) > 0) await slugEl.fill(`perspektif-${runId}`);
                const catEl = page.getByLabel(/kategori|category/i).first();
                if ((await catEl.count()) > 0) await catEl.selectOption('exterior');

                const postP = page.waitForResponse((r) => r.url().includes('/api/v1/admin/gallery') && r.request().method() === 'POST');
                await page.getByRole('button', { name: /simpan|save|buat/i }).first().click();
                const gRes = await postP;
                assert.equal(gRes.status(), 201);
                const gId = (await gRes.json()).data.id;
                cleanup.push(() => deleteResource(`/api/v1/admin/gallery/${gId}`, token), 'delete T3-05 gallery');

                const streamCheck = await rawRequest(upJson.url);
                assert.equal(streamCheck.status, 200);

                await gotoAndWait(page, '/galeri', 'networkidle');
                await page.reload({ waitUntil: 'networkidle' });
                const img = page.locator(`img[src*="${upJson.url}"]`).first();
                assert.ok((await img.count()) > 0);
                const ok = await img.evaluate((el) => el.complete && el.naturalWidth > 0);
                assert.ok(ok, 'Uploaded PNG must render with naturalWidth > 0 on /galeri');
            });
        } finally {
            await cleanup.runAll();
        }
    });

    it('T3-06 [M3] Admin adds Milestone, Award & Testimonial -> Public /tentang & / propagation -> Cleanup', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();

        const mRes = await createResource('/api/v1/admin/milestones', token, {
            year: '2026',
            title: `Serah Terima E2E ${runId}`,
            description: 'Milestone test propagation',
            is_published: true,
        });
        assert.equal(mRes.status, 201);
        cleanup.push(() => deleteResource(`/api/v1/admin/milestones/${mRes.json.data.id}`, token), 'del milestone');

        const aRes = await createResource('/api/v1/admin/awards', token, {
            title: `Best Residence E2E ${runId}`,
            issuer: 'Indonesia Property Guild',
            year: '2026',
            category: 'Architecture',
            description: 'Award test propagation',
            is_published: true,
        });
        assert.equal(aRes.status, 201);
        cleanup.push(() => deleteResource(`/api/v1/admin/awards/${aRes.json.data.id}`, token), 'del award');

        const tRes = await createResource('/api/v1/admin/testimonials', token, {
            author_name: `Bapak Pratama ${runId}`,
            author_role: 'Penghuni Klaster Kirana',
            cluster_name: 'Kirana',
            quote: `Lingkungan sangat asri dan terawat (${runId}).`,
            rating: 5,
            is_featured: true,
            is_published: true,
        });
        assert.equal(tRes.status, 201);
        cleanup.push(() => deleteResource(`/api/v1/admin/testimonials/${tRes.json.data.id}`, token), 'del testimonial');

        try {
            await withPage(browser, async (page) => {
                await gotoAndWait(page, '/tentang', 'networkidle');
                await page.reload({ waitUntil: 'networkidle' });
                const aboutText = await page.locator('body').innerText();
                assert.ok(aboutText.includes(`Serah Terima E2E ${runId}`));
                assert.ok(aboutText.includes(`Best Residence E2E ${runId}`));
                assert.ok(aboutText.includes(`Bapak Pratama ${runId}`));

                await gotoAndWait(page, '/', 'networkidle');
                await page.reload({ waitUntil: 'networkidle' });
                const homeText = await page.locator('body').innerText();
                assert.ok(homeText.includes(`Bapak Pratama ${runId}`));
            });
        } finally {
            await cleanup.runAll();
        }
    });

    it('T3-07 [M3] Visitor Inquiry on /kontak -> Admin /admin/pesan triage (new -> scheduled) & persistence -> Cleanup', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();
        let inqId = null;

        try {
            await withPage(browser, async (page) => {
                await gotoAndWait(page, '/kontak', 'networkidle');
                await fillAccessibleField(page, /nama/i, `Calon Pembeli ${runId}`, 'input[name="full_name"]');
                await fillAccessibleField(page, /email|surel/i, `buyer.${runId}@example.id`, 'input[name="email"]');
                await fillAccessibleField(page, /telepon|whatsapp|hp|phone/i, '081298765432', 'input[name="phone"]');
                await fillAccessibleField(page, /subjek|perihal|subject/i, `Jadwal Private Viewing ${runId}`, 'input[name="subject"]');
                await fillAccessibleField(page, /pesan|catatan|message/i, 'Mohon info unit sudut.', 'textarea[name="message"]');

                const postP = page.waitForResponse((r) => r.url().includes('/api/v1/inquiries') && r.request().method() === 'POST');
                await page.getByRole('button', { name: /kirim|submit|ajukan/i }).first().click();
                const res = await postP;
                assert.equal(res.status(), 201);
                inqId = (await res.json()).data.id;
                cleanup.push(() => deleteResource(`/api/v1/admin/inquiries/${inqId}`, token), 'delete T3-07 inquiry');

                await loginAdminUi(page);
                await gotoAndWait(page, '/admin/pesan', 'networkidle');
                const row = page.locator('tr, article, div').filter({ hasText: `Calon Pembeli ${runId}` }).last();
                await row.locator('select').first().selectOption('scheduled');
                const noteBox = row.locator('textarea, input[type="text"]').first();
                if ((await noteBox.count()) > 0) await noteBox.fill(`Jadwal Sabtu 10:00 (${runId})`);

                const patchP = page.waitForResponse((r) => r.url().includes(`/api/v1/admin/inquiries/${inqId}`) && r.request().method() === 'PATCH');
                await row.getByRole('button', { name: /simpan|save|perbarui/i }).first().click();
                assert.equal((await patchP).status(), 200);

                await page.reload({ waitUntil: 'networkidle' });
                const text = await page.locator('body').innerText();
                assert.ok(text.includes(`Jadwal Sabtu 10:00 (${runId})`));

                const dash = await apiRequest('/api/v1/admin/dashboard', { token });
                assert.equal(dash.status, 200);
            });
        } finally {
            await cleanup.runAll();
        }
    });

    it('T3-08 [M3] Cluster multi-filter (/klaster) + /klaster/:slug navigation + KPR Simulator recalculation', async () => {
        await withPage(browser, async (page) => {
            await gotoAndWait(page, '/klaster', 'networkidle');
            const statusSelect = page.getByLabel(/status/i).first();
            if ((await statusSelect.count()) > 0) {
                await statusSelect.selectOption('available');
                await page.waitForTimeout(250);
            }

            const priceInput = page.getByLabel(/harga\s*maks|max\s*price|plafon/i).first();
            if ((await priceInput.count()) > 0) {
                await priceInput.fill('500000000');
                await page.waitForTimeout(250);
                assert.match(await page.locator('body').innerText(), /tidak ada|kosong|reset/i);
                const resetBtn = page.getByRole('button', { name: /reset|semua/i }).first();
                if ((await resetBtn.count()) > 0) await resetBtn.click();
                await page.waitForTimeout(250);
            }

            await page.locator('a[href^="/klaster/"]').first().click();
            await page.waitForLoadState('networkidle');

            const dp = page.getByLabel(/uang\s*muka|dp/i).first();
            if ((await dp.count()) > 0) {
                const snap1 = await page.locator('body').innerText();
                await dp.fill('40');
                await page.waitForTimeout(150);
                const snap2 = await page.locator('body').innerText();
                assert.notEqual(snap1, snap2);
                const rpMatch = snap2.match(/Rp\s?\d{1,3}(\.\d{3})*/);
                assert.ok(rpMatch, 'Expected Rupiah installment output');
                assertRupiahText(rpMatch[0], 'KPR installment');
            }
        });
    });

    it('T3-09 [M1] Preview Hub (/previews/index.html) -> Options A, B, C navigation & visual differentiation', async () => {
        const results = [];
        await withPage(browser, async (page) => {
            const hubRes = await gotoAndWait(page, '/previews/index.html', 'networkidle');
            assert.equal(hubRes.status(), 200);

            for (const opt of ['option-a-limestone.html', 'option-b-noir-monolith.html', 'option-c-tropical-pavilion.html']) {
                const link = page.locator(`a[href*="${opt}"]`).first();
                assert.ok((await link.count()) > 0, `Missing link to ${opt}`);
                await link.click();
                await page.waitForLoadState('networkidle');
                await assertNoHorizontalOverflow(page, opt);
                await assertAllImagesLoaded(page, opt);
                await assertAllVisibleSvgsSized(page, opt);
                const metrics = await page.evaluate(() => {
                    const b = window.getComputedStyle(document.body);
                    const h1 = document.querySelector('h1');
                    return {
                        bg: b.backgroundColor,
                        h1Font: h1 ? window.getComputedStyle(h1).fontFamily : b.fontFamily,
                    };
                });
                results.push({ opt, ...metrics });
                await gotoAndWait(page, '/previews/index.html', 'networkidle');
            }
        });
        assert.notEqual(results[1].bg, results[0].bg, 'Option B dark bg must differ from Option A');
        assert.notEqual(results[1].bg, results[2].bg, 'Option B dark bg must differ from Option C');
    });

    it('T3-10 [M3] Admin logout & token invalidation -> replayed token returns 401 & UI redirects to /admin/login', async () => {
        await withPage(browser, async (page) => {
            const loginPayload = await loginAdminUi(page);
            const oldToken = loginPayload.token;

            await gotoAndWait(page, '/admin/profil', 'networkidle');
            await page.getByRole('button', { name: /keluar|logout|sign\s*out/i }).first().click();
            await page.waitForURL((u) => u.pathname.includes('/admin/login'));

            const meRes = await apiRequest('/api/v1/admin/me', { token: oldToken });
            assert.equal(meRes.status, 401);

            const putRes = await apiRequest('/api/v1/admin/profile', {
                method: 'PUT',
                token: oldToken,
                body: { hero_title: 'Should Fail' },
            });
            assert.equal(putRes.status, 401);

            for (const route of ['/admin', '/admin/profil', '/admin/klaster', '/admin/pesan']) {
                await gotoAndWait(page, route, 'networkidle');
                await page.waitForURL((u) => u.pathname.includes('/admin/login'));
            }
        }, { allowHttpStatuses: [401] });
    });

    it('T3-11 [M3] Cluster draft (is_published=false) & sold_out public/admin visibility pairwise contract', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();
        const slug = `draft-vis-${runId}`;

        const created = await createResource('/api/v1/admin/clusters', token, {
            name: `Draft E2E ${runId}`,
            slug,
            tagline: 'Draft visibility',
            description: 'Draft visibility pairwise test',
            architectural_style: 'Modern',
            location_zone: 'Barat',
            starting_price: 4300000000,
            total_units: 6,
            available_units: 6,
            status: 'available',
            cover_image: '/assets/arch/cluster-kirana.svg',
            siteplan_zone_code: 'Z-VIS',
            is_featured: false,
            is_published: false,
        });
        assert.equal(created.status, 201);
        const id = created.json.data.id;
        cleanup.push(() => deleteResource(`/api/v1/admin/clusters/${id}`, token), 'delete T3-11 cluster');

        try {
            await withPage(browser, async (page) => {
                await gotoAndWait(page, '/klaster', 'networkidle');
                assert.ok(!(await page.locator('body').innerText()).includes(`Draft E2E ${runId}`));

                await gotoAndWait(page, `/klaster/${slug}`, 'networkidle');
                assert.match(await page.locator('body').innerText(), /tidak ditemukan|not found/i);

                await updateResource(`/api/v1/admin/clusters/${id}`, token, {
                    name: `Draft E2E ${runId}`,
                    slug,
                    tagline: 'Sold out visibility',
                    description: 'Published sold out test',
                    architectural_style: 'Modern',
                    location_zone: 'Barat',
                    starting_price: 4300000000,
                    total_units: 6,
                    available_units: 0,
                    status: 'sold_out',
                    cover_image: '/assets/arch/cluster-kirana.svg',
                    siteplan_zone_code: 'Z-VIS',
                    is_featured: false,
                    is_published: true,
                });

                await gotoAndWait(page, '/klaster', 'networkidle');
                const body = await page.locator('body').innerText();
                assert.ok(body.includes(`Draft E2E ${runId}`));
                assert.match(body, /terjual|sold\s*out/i);
            }, { allowHttpStatuses: [404] });
        } finally {
            await cleanup.runAll();
        }
    });

    it('T3-12 [M3] Gallery linked to Cluster -> Cluster deletion (nullOnDelete) resilience on /galeri', async () => {
        const runId = createRunId();
        const { token } = await loginAdmin();
        const cleanup = new CleanupStack();

        const cRes = await createResource('/api/v1/admin/clusters', token, {
            name: `NullOnDel Cluster ${runId}`,
            slug: `nod-cluster-${runId}`,
            tagline: 'Null on delete',
            description: 'Testing nullOnDelete in UI',
            architectural_style: 'Modern',
            location_zone: 'Utara',
            starting_price: 4100000000,
            total_units: 4,
            available_units: 4,
            status: 'available',
            cover_image: '/assets/arch/cluster-swarnabhumi.svg',
            siteplan_zone_code: 'Z-NOD',
            is_featured: false,
            is_published: true,
        });
        assert.equal(cRes.status, 201);
        const clusterId = cRes.json.data.id;

        const gRes = await createResource('/api/v1/admin/gallery', token, {
            cluster_id: clusterId,
            title: `NullOnDel Gallery ${runId}`,
            slug: `nod-gal-${runId}`,
            category: 'exterior',
            caption: 'Survives cluster delete in UI',
            image_path: '/assets/arch/gallery-courtyard.svg',
            is_published: true,
        });
        assert.equal(gRes.status, 201);
        const galId = gRes.json.data.id;
        cleanup.push(() => deleteResource(`/api/v1/admin/gallery/${galId}`, token), 'delete T3-12 gallery');

        try {
            const byCluster = await apiRequest(`/api/v1/gallery?cluster_id=${clusterId}`);
            assert.ok(byCluster.json.data.some((g) => g.id === galId));

            const del = await deleteResource(`/api/v1/admin/clusters/${clusterId}`, token);
            assert.equal(del.status, 200);

            await withPage(browser, async (page) => {
                await gotoAndWait(page, '/galeri', 'networkidle');
                assert.ok((await page.locator('body').innerText()).includes(`NullOnDel Gallery ${runId}`));
                await assertAllImagesLoaded(page, '/galeri');
            });
        } finally {
            await cleanup.runAll();
        }
    });
});
