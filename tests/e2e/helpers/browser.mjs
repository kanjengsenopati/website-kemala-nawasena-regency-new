import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import {
    ADMIN_CREDENTIALS,
    BASE_URL,
    CHROME_PATH,
    HEADLESS,
    TIMEOUT_MS,
    VIEWPORTS,
} from '../../../playwright.config.mjs';

export async function launchBrowser() {
    return chromium.launch({
        executablePath: CHROME_PATH,
        headless: HEADLESS,
        args: ['--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage'],
    });
}

export function createCollector() {
    return {
        consoleErrors: [],
        pageErrors: [],
        serverErrors: [],
        clientErrors: [],
        responses: [],
    };
}

export function attachPageCollectors(page, collector) {
    page.setDefaultTimeout(TIMEOUT_MS);
    page.on('console', (msg) => {
        if (msg.type() === 'error') {
            collector.consoleErrors.push({
                text: msg.text(),
                location: msg.location(),
            });
        }
    });
    page.on('pageerror', (err) => {
        collector.pageErrors.push(err?.stack || err?.message || String(err));
    });
    page.on('response', (res) => {
        const status = res.status();
        const url = res.url();
        collector.responses.push({ url, status, method: res.request().method() });
        if (status >= 500) {
            collector.serverErrors.push({ url, status, method: res.request().method() });
        } else if (status >= 400) {
            collector.clientErrors.push({ url, status, method: res.request().method() });
        }
    });
}

export async function openMonitoredPage(browser, options = {}) {
    const {
        mobile = false,
        viewport = mobile ? VIEWPORTS.mobile : VIEWPORTS.desktop,
        hasTouch = mobile,
        isMobile = mobile,
    } = options;

    const context = await browser.newContext({
        viewport,
        hasTouch,
        isMobile,
    });
    const collector = createCollector();
    context.on('page', (newPage) => attachPageCollectors(newPage, collector));
    const page = await context.newPage();

    return {
        context,
        page,
        collector,
        async close() {
            await context.close();
        },
    };
}

export function assertCleanRuntime(collector, options = {}) {
    const { allowHttpStatuses = [], allowConsolePatterns = [] } = options;

    assert.equal(
        collector.pageErrors.length,
        0,
        `Uncaught pageerror(s): ${collector.pageErrors.join(' | ')}`
    );

    assert.equal(
        collector.serverErrors.length,
        0,
        `HTTP >= 500 error(s): ${JSON.stringify(collector.serverErrors)}`
    );

    const unexpectedClientErrors = collector.clientErrors.filter(
        (item) => !allowHttpStatuses.includes(item.status)
    );
    assert.equal(
        unexpectedClientErrors.length,
        0,
        `Unexpected HTTP 4xx error(s): ${JSON.stringify(unexpectedClientErrors)}`
    );

    const unexpectedConsoleErrors = collector.consoleErrors.filter((entry) => {
        const text = entry.text || '';
        const statusMatch = text.match(/responded with a status of (\d{3})/);
        if (statusMatch && allowHttpStatuses.includes(Number(statusMatch[1]))) {
            return false;
        }
        if (allowConsolePatterns.some((re) => re.test(text))) {
            return false;
        }
        return true;
    });
    assert.equal(
        unexpectedConsoleErrors.length,
        0,
        `Console error(s): ${JSON.stringify(unexpectedConsoleErrors)}`
    );
}

export async function withPage(browser, fn, options = {}) {
    const session = await openMonitoredPage(browser, options);
    try {
        const result = await fn(session.page, session.collector, session.context);
        if (!options.skipRuntimeAssert) {
            assertCleanRuntime(session.collector, options);
        }
        return result;
    } finally {
        await session.close();
    }
}

export async function gotoAndWait(page, pathOrUrl, waitUntil = 'networkidle') {
    const url = pathOrUrl.startsWith('http') ? pathOrUrl : `${BASE_URL}${pathOrUrl}`;
    const response = await page.goto(url, { waitUntil });
    return response;
}

export async function fillAccessibleField(container, labelRegex, value, fallbackSelector = null) {
    const byLabel = container.getByLabel(labelRegex).first();
    if ((await byLabel.count()) > 0) {
        await byLabel.fill(String(value));
        return byLabel;
    }
    const byPlaceholder = container.getByPlaceholder(labelRegex).first();
    if ((await byPlaceholder.count()) > 0) {
        await byPlaceholder.fill(String(value));
        return byPlaceholder;
    }
    if (fallbackSelector) {
        const byFallback = container.locator(fallbackSelector).first();
        if ((await byFallback.count()) > 0) {
            await byFallback.fill(String(value));
            return byFallback;
        }
    }
    throw new Error(`Could not locate accessible field matching ${labelRegex}`);
}

export async function loginAdminUi(page, credentials = ADMIN_CREDENTIALS) {
    await gotoAndWait(page, '/admin/login', 'networkidle');
    await fillAccessibleField(page, /email|surel/i, credentials.email, 'input[type="email"]');
    await fillAccessibleField(page, /password|kata\s*sandi/i, credentials.password, 'input[type="password"]');

    const loginResPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/login') && res.request().method() === 'POST'
    );
    await page.getByRole('button', { name: /masuk|login|sign\s*in/i }).first().click();
    const loginRes = await loginResPromise;
    assert.equal(loginRes.status(), 200, `Admin login UI expected 200, got ${loginRes.status()}`);
    const payload = await loginRes.json();
    await page.waitForURL((url) => !url.pathname.includes('/admin/login'), { timeout: TIMEOUT_MS });
    await page.waitForLoadState('networkidle');
    return payload;
}
