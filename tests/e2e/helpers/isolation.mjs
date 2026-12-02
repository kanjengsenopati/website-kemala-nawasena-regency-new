import assert from 'node:assert/strict';
import { apiRequest } from './api.mjs';

export function createRunId() {
    return `e2e-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export class CleanupStack {
    #tasks = [];

    push(fn, label = 'cleanup') {
        this.#tasks.push({ fn, label });
    }

    async runAll() {
        const errors = [];
        while (this.#tasks.length > 0) {
            const { fn, label } = this.#tasks.pop();
            try {
                await fn();
            } catch (err) {
                errors.push(`${label}: ${err?.message || String(err)}`);
            }
        }
        if (errors.length > 0) {
            throw new Error(`CleanupStack encountered error(s): ${errors.join(' ; ')}`);
        }
    }
}

export async function snapshotCompanyProfile(token) {
    const res = await apiRequest('/api/v1/admin/profile', { token });
    assert.equal(res.status, 200, `Failed to snapshot company profile (${res.status}): ${res.text}`);
    const data = res.json?.data ?? res.json?.profile ?? res.json;
    assert.ok(data && typeof data === 'object', 'Company profile snapshot payload missing');
    return structuredClone(data);
}

export async function restoreCompanyProfile(token, snapshot) {
    if (!snapshot) return;
    const payload = { ...snapshot };
    delete payload.id;
    delete payload.created_at;
    delete payload.updated_at;

    const res = await apiRequest('/api/v1/admin/profile', {
        method: 'PUT',
        token,
        body: payload,
    });
    assert.equal(res.status, 200, `Failed to restore company profile (${res.status}): ${res.text}`);
}
