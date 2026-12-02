import assert from 'node:assert/strict';

export const RUPIAH_DISPLAY_RE = /Rp\s?\d{1,3}(\.\d{3})*/;
export const BAD_CURRENCY_RE = /Rp\s?\d{4,}(?!\.)|Rp\s?\d{1,3}(?:,\d{3})+|\bNaN\b|\bInfinity\b|-Rp/;

export function assertRupiahText(text, context = 'Rupiah value') {
    assert.match(text, RUPIAH_DISPLAY_RE, `${context} did not match id-ID Rupiah format: "${text}"`);
    assert.doesNotMatch(text, BAD_CURRENCY_RE, `${context} contains unformatted/invalid currency: "${text}"`);
}

export async function assertPageRupiahFormatting(page, routeLabel = 'page') {
    const findings = await page.evaluate(() => {
        const text = document.body.innerText || '';
        const rpMatches = text.match(/Rp[^\n\r]{0,36}/g) || [];
        const invalid = [];
        for (const snippet of rpMatches) {
            if (/Rp\s?\d{4,}(?!\.)|Rp\s?\d{1,3}(?:,\d{3})+|\bNaN\b|\bInfinity\b/.test(snippet)) {
                invalid.push(snippet.trim());
            }
        }
        return { count: rpMatches.length, invalid };
    });
    assert.equal(
        findings.invalid.length,
        0,
        `Invalid Rupiah formatting on ${routeLabel}: ${JSON.stringify(findings.invalid)}`
    );
    return findings;
}

export async function assertCurrencyInputBehavior(locator, rawDigits = '4250000000', expectedFormatted = '4.250.000.000') {
    const inputType = await locator.getAttribute('type');
    assert.notEqual(inputType, 'number', '<CurrencyInput /> must NOT use raw input[type="number"]');
    await locator.fill('');
    await locator.type(rawDigits);
    const actual = await locator.inputValue();
    assert.equal(
        actual,
        expectedFormatted,
        `Expected CurrencyInput to format "${rawDigits}" as "${expectedFormatted}", got "${actual}"`
    );
}

export async function assertNoHorizontalOverflow(page, routeLabel = 'page') {
    const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
    }));
    assert.ok(
        metrics.scrollWidth <= metrics.innerWidth,
        `Horizontal overflow on ${routeLabel}: scrollWidth (${metrics.scrollWidth}) > innerWidth (${metrics.innerWidth})`
    );
}

export async function assertAllImagesLoaded(page, routeLabel = 'page') {
    const broken = await page.evaluate(() => {
        const imgs = Array.from(document.querySelectorAll('img'));
        const bad = [];
        for (const img of imgs) {
            const style = window.getComputedStyle(img);
            const rect = img.getBoundingClientRect();
            if (style.display === 'none' || style.visibility === 'hidden' || rect.width === 0) {
                continue;
            }
            if (!img.complete || img.naturalWidth <= 0) {
                bad.push({ src: img.getAttribute('src'), alt: img.getAttribute('alt') });
            }
        }
        return bad;
    });
    assert.equal(broken.length, 0, `Broken image(s) on ${routeLabel}: ${JSON.stringify(broken)}`);
}

export async function assertAllVisibleSvgsSized(page, routeLabel = 'page') {
    const zeroSvgs = await page.evaluate(() => {
        const svgs = Array.from(document.querySelectorAll('svg'));
        const bad = [];
        for (const svg of svgs) {
            const style = window.getComputedStyle(svg);
            if (style.display === 'none' || style.visibility === 'hidden') continue;
            const rect = svg.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) {
                bad.push(svg.outerHTML.slice(0, 120));
            }
        }
        return bad;
    });
    assert.equal(zeroSvgs.length, 0, `Zero-dimension SVG(s) on ${routeLabel}: ${JSON.stringify(zeroSvgs)}`);
}

export async function assertNoPlaceholderLeaks(page, routeLabel = 'page') {
    const leaks = await page.evaluate(() => {
        const text = document.body.innerText || '';
        const patterns = [
            { name: 'Lorem ipsum', re: /lorem\s+ipsum/i },
            { name: '[placeholder]', re: /\[placeholder\]/i },
            { name: 'TODO', re: /\bTODO\b/ },
            { name: 'TBD', re: /\bTBD\b/ },
            { name: 'NaN', re: /\bNaN\b/ },
            { name: 'Infinity', re: /\bInfinity\b/ },
            { name: '[object Object]', re: /\[object Object\]/ },
            { name: 'undefined', re: /(?<![a-zA-Z0-9_])undefined(?![a-zA-Z0-9_])/ },
        ];
        return patterns.filter((p) => p.re.test(text)).map((p) => p.name);
    });
    assert.equal(leaks.length, 0, `Placeholder/runtime leak(s) on ${routeLabel}: ${JSON.stringify(leaks)}`);
}

export async function assertNoOverlappingSiblings(page, routeLabel = 'page', selector = 'header a, header button, nav a, nav button') {
    const overlaps = await page.evaluate((sel) => {
        const els = Array.from(document.querySelectorAll(sel)).filter((el) => {
            const style = window.getComputedStyle(el);
            const rect = el.getBoundingClientRect();
            return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
        });
        const hits = [];
        for (let i = 0; i < els.length; i++) {
            for (let j = i + 1; j < els.length; j++) {
                if (els[i].contains(els[j]) || els[j].contains(els[i])) continue;
                const a = els[i].getBoundingClientRect();
                const b = els[j].getBoundingClientRect();
                const ix = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
                const iy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
                if (ix > 2 && iy > 2) {
                    hits.push({
                        a: els[i].innerText.trim().slice(0, 30),
                        b: els[j].innerText.trim().slice(0, 30),
                        ix,
                        iy,
                    });
                }
            }
        }
        return hits;
    }, selector);
    assert.equal(overlaps.length, 0, `Overlapping header/nav elements on ${routeLabel}: ${JSON.stringify(overlaps)}`);
}

export async function assertTypographyAndContrast(page, routeLabel = 'page', options = {}) {
    const {
        minNormalContrast = 4.5,
        minLargeContrast = 3.0,
        checkCardTitles = false,
        checkFaintSlate400 = true,
    } = options;

    const audit = await page.evaluate(({ minNormal, minLarge, cardCheck, faintCheck }) => {
        function parseRgba(str) {
            const m = str && str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
            if (!m) return null;
            return {
                r: Number(m[1]),
                g: Number(m[2]),
                b: Number(m[3]),
                a: m[4] === undefined ? 1 : Number(m[4]),
            };
        }

        function blend(fg, bg) {
            const a = fg.a;
            return {
                r: Math.round(fg.r * a + bg.r * (1 - a)),
                g: Math.round(fg.g * a + bg.g * (1 - a)),
                b: Math.round(fg.b * a + bg.b * (1 - a)),
                a: 1,
            };
        }

        function effectiveBg(el) {
            const chain = [];
            let cur = el;
            while (cur) {
                const bg = parseRgba(window.getComputedStyle(cur).backgroundColor);
                if (bg && bg.a > 0) chain.unshift(bg);
                cur = cur.parentElement;
            }
            let acc = { r: 255, g: 255, b: 255, a: 1 };
            for (const c of chain) {
                acc = c.a >= 0.99 ? { ...c, a: 1 } : blend(c, acc);
            }
            return acc;
        }

        function relLum(c) {
            const toLin = (v) => {
                const s = v / 255;
                return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
            };
            return 0.2126 * toLin(c.r) + 0.7152 * toLin(c.g) + 0.0722 * toLin(c.b);
        }

        function contrastRatio(fg, bg) {
            const l1 = relLum(fg);
            const l2 = relLum(bg);
            return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        }

        const textNodes = Array.from(document.querySelectorAll('h1, h2, h3, h4, p, label, a, button, span, td, th, li'));
        const lowContrast = [];
        const wideTracking = [];
        const faintSlate = [];

        for (const el of textNodes) {
            const style = window.getComputedStyle(el);
            const rect = el.getBoundingClientRect();
            if (style.display === 'none' || style.visibility === 'hidden' || rect.width === 0 || rect.height === 0) {
                continue;
            }
            const directText = Array.from(el.childNodes)
                .filter((n) => n.nodeType === Node.TEXT_NODE)
                .map((n) => n.textContent.trim())
                .join('');
            if (!directText) continue;

            const fontSize = parseFloat(style.fontSize) || 14;
            const fontWeight = parseInt(style.fontWeight, 10) || 400;
            const isLarge = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);

            // Check wide letter-spacing (tracking-wider = 0.05em, tracking-widest = 0.1em)
            if (style.letterSpacing && style.letterSpacing !== 'normal') {
                const ls = parseFloat(style.letterSpacing);
                if (!Number.isNaN(ls) && ls / fontSize >= 0.045) {
                    wideTracking.push({ text: directText.slice(0, 30), letterSpacing: style.letterSpacing, fontSize });
                }
            }

            const fgRaw = parseRgba(style.color);
            if (!fgRaw || fgRaw.a === 0) continue;
            const bg = effectiveBg(el);
            const fg = fgRaw.a < 1 ? blend(fgRaw, bg) : fgRaw;
            const bgLum = relLum(bg);

            // Check faint slate-400 (#94A3B8 = rgb(148,163,184)) on light surfaces
            if (faintCheck && bgLum > 0.5 && fg.r === 148 && fg.g === 163 && fg.b === 184) {
                faintSlate.push(directText.slice(0, 30));
            }

            const ratio = contrastRatio(fg, bg);
            const threshold = isLarge ? minLarge : minNormal;
            if (ratio < threshold) {
                lowContrast.push({
                    text: directText.slice(0, 30),
                    ratio: Number(ratio.toFixed(2)),
                    threshold,
                    fg: `rgb(${fg.r},${fg.g},${fg.b})`,
                    bg: `rgb(${bg.r},${bg.g},${bg.b})`,
                });
            }
        }

        const badCardTitles = [];
        if (cardCheck) {
            const cardTitles = Array.from(document.querySelectorAll('article h2, article h3, [role="article"] h2, [role="article"] h3'));
            for (const h of cardTitles) {
                const style = window.getComputedStyle(h);
                const rect = h.getBoundingClientRect();
                if (style.display === 'none' || rect.width === 0) continue;
                const lh = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.4;
                if (h.scrollHeight > lh * 1.75 || style.whiteSpace !== 'nowrap') {
                    badCardTitles.push({
                        text: h.innerText.trim().slice(0, 40),
                        whiteSpace: style.whiteSpace,
                        scrollHeight: h.scrollHeight,
                        lineHeight: lh,
                        hasTitle: Boolean(h.getAttribute('title')),
                    });
                }
            }
        }

        return { lowContrast, wideTracking, faintSlate, badCardTitles };
    }, {
        minNormal: minNormalContrast,
        minLarge: minLargeContrast,
        cardCheck: checkCardTitles,
        faintCheck: checkFaintSlate400,
    });

    assert.equal(audit.wideTracking.length, 0, `Forbidden wide tracking on ${routeLabel}: ${JSON.stringify(audit.wideTracking)}`);
    assert.equal(audit.faintSlate.length, 0, `Faint slate-400 text on light surface (${routeLabel}): ${JSON.stringify(audit.faintSlate)}`);
    assert.equal(audit.lowContrast.length, 0, `Low WCAG contrast on ${routeLabel}: ${JSON.stringify(audit.lowContrast.slice(0, 5))}`);
    if (checkCardTitles) {
        assert.equal(audit.badCardTitles.length, 0, `Non-single-line card titles on ${routeLabel}: ${JSON.stringify(audit.badCardTitles)}`);
    }
}
