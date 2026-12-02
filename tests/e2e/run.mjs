import fs from 'node:fs';
import path from 'node:path';
import { run } from 'node:test';
import { spec } from 'node:test/reporters';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function parseArgs(argv) {
    let tier = (process.env.E2E_TIER ?? 'all').toLowerCase();
    let gate = (process.env.E2E_GATE ?? 'all').toUpperCase();
    let headed = process.env.E2E_HEADLESS === '0';

    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i];
        if (arg === '--headed') {
            headed = true;
        } else if (arg.startsWith('--tier=')) {
            tier = arg.slice('--tier='.length).toLowerCase();
        } else if (arg === '--tier' && argv[i + 1]) {
            tier = argv[++i].toLowerCase();
        } else if (arg.startsWith('--gate=')) {
            gate = arg.slice('--gate='.length).toUpperCase();
        } else if (arg === '--gate' && argv[i + 1]) {
            gate = argv[++i].toUpperCase();
        }
    }

    if (!['1', '2', '3', '4', 'all'].includes(tier)) {
        throw new Error(`Invalid --tier value "${tier}". Expected 1, 2, 3, 4, or all.`);
    }
    if (!['M1', 'M2', 'M3', 'ALL'].includes(gate)) {
        throw new Error(`Invalid --gate value "${gate}". Expected M1, M2, M3, or all.`);
    }

    return { tier, gate, headed };
}

async function preflight(config, gate) {
    const { BASE_URL, CHROME_PATH, ADMIN_CREDENTIALS } = config;

    if (!fs.existsSync(CHROME_PATH)) {
        throw new Error(
            `Chrome binary not found at "${CHROME_PATH}". Set E2E_CHROME_PATH to a valid Chrome executable.`
        );
    }

    if (gate === 'M1') {
        const previewRes = await fetch(`${BASE_URL}/previews`);
        if (previewRes.status !== 200) {
            throw new Error(
                `M1 pre-flight failed: GET ${BASE_URL}/previews returned HTTP ${previewRes.status} (expected 200).`
            );
        }
        return;
    }

    const healthRes = await fetch(`${BASE_URL}/api/v1/health`, {
        headers: { Accept: 'application/json' },
    });
    if (healthRes.status !== 200) {
        throw new Error(
            `Pre-flight failed: GET ${BASE_URL}/api/v1/health returned HTTP ${healthRes.status}.`
        );
    }
    const healthJson = await healthRes.json();
    if (healthJson?.status !== 'ok' || healthJson?.database !== 'sqlite') {
        throw new Error(
            `Pre-flight failed: /api/v1/health returned unexpected payload: ${JSON.stringify(healthJson)}`
        );
    }

    const loginRes = await fetch(`${BASE_URL}/api/v1/admin/login`, {
        method: 'POST',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(ADMIN_CREDENTIALS),
    });
    if (loginRes.status !== 200) {
        throw new Error(
            `Pre-flight failed: POST ${BASE_URL}/api/v1/admin/login returned HTTP ${loginRes.status} for ${ADMIN_CREDENTIALS.email}.`
        );
    }
    const loginJson = await loginRes.json();
    if (!loginJson?.token) {
        throw new Error('Pre-flight failed: /api/v1/admin/login did not return a Bearer token.');
    }
}

async function main() {
    const { tier, gate, headed } = parseArgs(process.argv.slice(2));
    if (headed) {
        process.env.E2E_HEADLESS = '0';
    }
    process.env.E2E_GATE = gate;
    process.env.E2E_TIER = tier;

    const config = await import('../../playwright.config.mjs');
    await preflight(config, gate);

    const tierFiles = {
        '1': [path.join(__dirname, 'tier1-features.test.mjs')],
        '2': [path.join(__dirname, 'tier2-boundaries.test.mjs')],
        '3': [path.join(__dirname, 'tier3-pairwise.test.mjs')],
        '4': [path.join(__dirname, 'tier4-scenarios.test.mjs')],
        all: [
            path.join(__dirname, 'tier1-features.test.mjs'),
            path.join(__dirname, 'tier2-boundaries.test.mjs'),
            path.join(__dirname, 'tier3-pairwise.test.mjs'),
            path.join(__dirname, 'tier4-scenarios.test.mjs'),
        ],
    };

    const gatePatterns = {
        M1: [/\[M1\]/],
        M2: [/\[(M1|M2)\]/],
        M3: undefined,
        ALL: undefined,
    };

    const files = gate === 'M1' && tier === 'all'
        ? [
            path.join(__dirname, 'tier1-features.test.mjs'),
            path.join(__dirname, 'tier2-boundaries.test.mjs'),
            path.join(__dirname, 'tier3-pairwise.test.mjs'),
        ]
        : tierFiles[tier];
    const testNamePatterns = gatePatterns[gate];

    console.log(
        `[E2E] BASE_URL=${config.BASE_URL} | tier=${tier} | gate=${gate} | headless=${config.HEADLESS}`
    );

    const stream = run({
        files,
        concurrency: 1,
        timeout: config.TIMEOUT_MS * 4,
        ...(testNamePatterns ? { testNamePatterns } : {}),
    });

    let failedCount = 0;
    stream.on('test:fail', () => {
        failedCount += 1;
        process.exitCode = 1;
    });

    const output = stream.compose(spec);
    output.pipe(process.stdout);

    await new Promise((resolve, reject) => {
        output.on('end', resolve);
        output.on('error', reject);
        stream.on('error', reject);
    });

    if (failedCount > 0) {
        process.exitCode = 1;
    }
}

main().catch((err) => {
    console.error(`[E2E] Runner error: ${err?.stack || err?.message || String(err)}`);
    process.exit(1);
});
