import assert from 'node:assert/strict';
import { ADMIN_CREDENTIALS, BASE_URL } from '../../../playwright.config.mjs';

export function buildUrl(pathOrUrl) {
    if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://')) {
        return pathOrUrl;
    }
    return `${BASE_URL}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

export async function apiRequest(pathOrUrl, options = {}) {
    const {
        method = 'GET',
        token = null,
        body = undefined,
        headers = {},
        isMultipart = false,
    } = options;

    const reqHeaders = {
        Accept: 'application/json',
        ...headers,
    };
    if (token) {
        reqHeaders.Authorization = `Bearer ${token}`;
    }

    let reqBody = body;
    if (body !== undefined && !isMultipart && typeof body !== 'string') {
        reqHeaders['Content-Type'] = 'application/json';
        reqBody = JSON.stringify(body);
    }

    const res = await fetch(buildUrl(pathOrUrl), {
        method,
        headers: reqHeaders,
        body: reqBody,
    });

    const text = await res.text();
    let json = null;
    try {
        json = text ? JSON.parse(text) : null;
    } catch {
        json = null;
    }

    return {
        status: res.status,
        ok: res.ok,
        headers: res.headers,
        cacheControl: res.headers.get('cache-control') || '',
        contentType: res.headers.get('content-type') || '',
        json,
        text,
    };
}

export async function rawRequest(pathOrUrl, options = {}) {
    const res = await fetch(buildUrl(pathOrUrl), options);
    const buffer = Buffer.from(await res.arrayBuffer());
    return {
        status: res.status,
        ok: res.ok,
        headers: res.headers,
        cacheControl: res.headers.get('cache-control') || '',
        contentType: res.headers.get('content-type') || '',
        buffer,
        text: buffer.toString('utf8'),
    };
}

export function assertNoStore(res, label = 'response') {
    const cc = (res.headers.get('cache-control') || '').toLowerCase();
    assert.ok(
        cc.includes('no-store'),
        `Expected Cache-Control containing "no-store" on ${label}, got "${cc}"`
    );
}

export async function loginAdmin(credentials = ADMIN_CREDENTIALS) {
    const res = await apiRequest('/api/v1/admin/login', {
        method: 'POST',
        body: credentials,
    });
    assert.equal(res.status, 200, `Admin API login failed (${res.status}): ${res.text}`);
    assert.ok(res.json?.token && typeof res.json.token === 'string', 'Missing Bearer token in login response');
    return { token: res.json.token, user: res.json.user };
}

export async function logoutAdmin(token) {
    return apiRequest('/api/v1/admin/logout', { method: 'POST', token });
}

export async function uploadMedia(token, buffer, filename, mimeType) {
    const form = new FormData();
    const blob = new Blob([buffer], { type: mimeType });
    form.append('file', blob, filename);
    return apiRequest('/api/v1/admin/media/upload', {
        method: 'POST',
        token,
        body: form,
        isMultipart: true,
    });
}

export async function createResource(endpoint, token, payload) {
    return apiRequest(endpoint, { method: 'POST', token, body: payload });
}

export async function updateResource(endpoint, token, payload, method = 'PUT') {
    return apiRequest(endpoint, { method, token, body: payload });
}

export async function deleteResource(endpoint, token) {
    return apiRequest(endpoint, { method: 'DELETE', token });
}
