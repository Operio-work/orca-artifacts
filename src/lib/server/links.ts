// Public share links: a read-only link to one page or dashboard that stops working on a set date.
//
// Off unless ARTIFACTS_SHARE_LINKS=1 (the app must be reachable by the people you send links to).
// The link is /s/<token>/ ; only a SHA-256 of the token is stored (var/share-links.json), so a copy
// of the library cannot be turned back into working links. People with edit rights make and revoke them.
import { createHash, randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { VAR_DIR } from './config';
import { readJson, writeJson } from './json';

export const SHARE_LINKS = process.env.ARTIFACTS_SHARE_LINKS === '1';
export const SHARE_DAYS = [1, 7, 30, 90] as const;
const FILE = join(VAR_DIR, 'share-links.json');
const KEY = /^(page|dashboard):[a-z0-9][a-z0-9-]{0,80}$/;
export const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

export interface ShareLink {
	id: string; // first 12 hex chars of the hash: names the link in lists and for revoking
	hash: string;
	key: string; // page:<slug> | dashboard:<slug>
	expires: string; // ISO
	created: string;
	by: string;
}

/** What the browser sees (never the hash). */
export type PublicLink = Omit<ShareLink, 'hash'>;

const sha = (s: string) => createHash('sha256').update(s).digest('hex');

let lock: Promise<unknown> = Promise.resolve();
function locked<T>(fn: () => Promise<T>): Promise<T> {
	const next = lock.then(fn, fn);
	lock = next.catch(() => {});
	return next;
}

export const readLinks = (file = FILE) => readJson<ShareLink[]>(file, []);

/** Pure: keep links that have not expired. */
export const live = (links: ShareLink[], now = Date.now()) => links.filter((l) => Date.parse(l.expires) > now);

const strip = ({ hash: _h, ...rest }: ShareLink): PublicLink => rest;

export async function linksFor(key: string, now = Date.now(), file = FILE): Promise<PublicLink[]> {
	return live(await readLinks(file), now)
		.filter((l) => l.key === key)
		.map(strip);
}

/** Make a link. Returns the token once; it is not stored. */
export function createLink(key: string, days: number, by: string, now = Date.now(), file = FILE) {
	if (!KEY.test(key)) throw new Error('bad key');
	if (!(SHARE_DAYS as readonly number[]).includes(days)) throw new Error('bad days');
	return locked(async () => {
		const token = randomBytes(32).toString('base64url');
		const hash = sha(token);
		const link: ShareLink = {
			id: hash.slice(0, 12),
			hash,
			key,
			expires: new Date(now + days * 86_400_000).toISOString(),
			created: new Date(now).toISOString(),
			by: by.slice(0, 120)
		};
		// expired links are dropped whenever the file is written
		await writeJson(file, [...live(await readLinks(file), now), link]);
		return { token, link: strip(link) };
	});
}

export function revokeLink(id: string, now = Date.now(), file = FILE) {
	return locked(async () => {
		const all = live(await readLinks(file), now);
		const keep = all.filter((l) => l.id !== id);
		await writeJson(file, keep);
		return keep.length !== all.length;
	});
}

/** Token → the artifact it opens, or null (unknown, expired, or links switched off). */
export async function resolveToken(token: string, now = Date.now(), file = FILE, enabled = SHARE_LINKS): Promise<{ kind: 'page' | 'dashboard'; slug: string; expires: string } | null> {
	if (!enabled || !TOKEN_RE.test(token)) return null;
	const hash = sha(token);
	const hit = live(await readLinks(file), now).find((l) => l.hash === hash);
	if (!hit) return null;
	const [kind, slug] = hit.key.split(':') as ['page' | 'dashboard', string];
	return { kind, slug, expires: hit.expires };
}
