import { describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createLink, linksFor, live, resolveToken, revokeLink } from './links';
import { logoType } from './logo';
import { brandToConfig, parseBrand } from './config';

const file = () => join(mkdtempSync(join(tmpdir(), 'oa-links-')), 'share-links.json');
const DAY = 86_400_000;

describe('share links', () => {
	it('a link opens its artifact until it expires, and only the hash is stored', async () => {
		const f = file();
		const now = Date.UTC(2026, 10, 29);
		const { token, link } = await createLink('dashboard:weekly-sales', 7, 'Dana', now, f);
		expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
		expect(readFileSync(f, 'utf8')).not.toContain(token);
		expect(link).not.toHaveProperty('hash');
		expect(await resolveToken(token, now + DAY, f, true)).toMatchObject({ kind: 'dashboard', slug: 'weekly-sales' });
		expect(await resolveToken(token, now + 7 * DAY + 1, f, true)).toBeNull();
	});

	it('nothing opens when links are switched off, or for a wrong or malformed token', async () => {
		const f = file();
		const { token } = await createLink('page:weekly-report', 1, 'Dana', Date.now(), f);
		expect(await resolveToken(token, Date.now(), f, false)).toBeNull();
		expect(await resolveToken(token.slice(0, -1) + (token.endsWith('A') ? 'B' : 'A'), Date.now(), f, true)).toBeNull();
		expect(await resolveToken('../../etc/passwd', Date.now(), f, true)).toBeNull();
	});

	it('revoking turns a link off at once; lists show only live links for that artifact', async () => {
		const f = file();
		const now = Date.now();
		const a = await createLink('page:weekly-report', 30, 'Dana', now, f);
		await createLink('page:other', 30, 'Dana', now, f);
		expect((await linksFor('page:weekly-report', now, f)).map((l) => l.id)).toEqual([a.link.id]);
		expect(await revokeLink(a.link.id, now, f)).toBe(true);
		expect(await resolveToken(a.token, now, f, true)).toBeNull();
		expect(await revokeLink('nope', now, f)).toBe(false);
	});

	it('only the offered lengths and real artifact keys are accepted', () => {
		expect(() => createLink('page:x', 365, 'x')).toThrow();
		expect(() => createLink('archive:x', 7, 'x')).toThrow();
		expect(() => createLink('page:../x', 7, 'x')).toThrow();
	});

	it('expired links are dropped', () => {
		const l = (expires: string) => ({ id: 'a', hash: 'h', key: 'page:a', created: '', by: '', expires });
		expect(live([l('2026-01-01T00:00:00Z'), l('2027-01-01T00:00:00Z')], Date.UTC(2026, 5, 1))).toHaveLength(1);
	});
});

describe('branding', () => {
	it('logo type comes from the bytes; SVG and others are refused', () => {
		expect(logoType(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe('png');
		expect(logoType(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))).toBe('jpg');
		expect(logoType(new TextEncoder().encode('RIFF\0\0\0\0WEBPVP8 '))).toBe('webp');
		expect(logoType(new TextEncoder().encode('<svg onload="alert(1)"></svg>'))).toBeNull();
	});

	it('accent must be #rrggbb; saving keeps unknown keys and leaves defaults out', () => {
		expect(parseBrand({ accent: '#2563EB' }).accent).toBe('#2563eb');
		expect(parseBrand({ accent: 'red;}body{display:none' }).accent).toBe('');
		const b = parseBrand({ name: 'Harbor', accent: '#16a34a' });
		expect(brandToConfig(b, { custom: 1, org: 'old' })).toEqual({ custom: 1, name: 'Harbor', accent: '#16a34a' });
	});
});
