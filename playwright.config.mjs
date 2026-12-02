export const BASE_URL = (process.env.BASE_URL ?? 'http://127.0.0.1:8000').replace(/\/+$/, '');
export const CHROME_PATH = process.env.E2E_CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
export const CHROME_EXECUTABLE_PATH = CHROME_PATH;

export const VIEWPORTS = {
    desktop: { width: 1440, height: 900 },
    mobile: { width: 390, height: 844 },
};

export const ADMIN_CREDENTIALS = {
    email: process.env.E2E_ADMIN_EMAIL ?? 'admin@kemalanawasena.id',
    password: process.env.E2E_ADMIN_PASSWORD ?? 'NawasenaAdmin!2026',
};

export const TIMEOUT_MS = Number(process.env.E2E_TIMEOUT_MS ?? 45000);
export const HEADLESS = process.env.E2E_HEADLESS !== '0';

export default {
    testDir: './tests/e2e',
    timeout: TIMEOUT_MS,
    use: {
        baseURL: BASE_URL,
        headless: HEADLESS,
        viewport: VIEWPORTS.desktop,
        launchOptions: {
            executablePath: CHROME_PATH,
            args: ['--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage'],
        },
    },
    viewports: VIEWPORTS,
    adminCredentials: ADMIN_CREDENTIALS,
};
