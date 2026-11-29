import { existsSync, readFileSync } from 'node:fs';
import { writeJson } from './json';
import { resolve } from 'node:path';
import type { Brand } from '#lib/types.js';
import { ssoSecret } from './identity';

/**
 * The library: the folder that holds your artifacts (site/, dashboards/, state/, var/).
 * ARTIFACTS_LIBRARY wins; ARTIFACTS_REPO is the old name. Default: ./library, else the bundled demo.
 */
function libraryDir(): string {
	const env = process.env.ARTIFACTS_LIBRARY || process.env.ARTIFACTS_REPO;
	if (env) return resolve(env);
	const own = resolve(process.cwd(), 'library');
	return existsSync(own) ? own : resolve(process.cwd(), 'demo-library');
}

export const REPO_DIR = libraryDir();
export const SITE_DIR = resolve(REPO_DIR, 'site');
export const DASH_DIR = resolve(REPO_DIR, 'dashboards');
export const DASH_DATA_DIR = resolve(DASH_DIR, 'data');
export const STATE_DIR = resolve(REPO_DIR, 'state'); // shared organization (collections, tags)
export const VAR_DIR = resolve(REPO_DIR, 'var'); // per-viewer pins; keep out of git
/** Folders under site/ that are app internals, not artifacts. */
export const SITE_SKIP = new Set(['assets', 'archive']);
export const RESERVED = new Set(['d', 'api', '_app', 'healthz', 'assets', 'archive', 'icons', 'auth', 'share', 's', 'settings']);

/** Who is viewing. none = everyone is "local"; tailscale = Tailscale Serve identity headers;
 *  header = any reverse proxy that sets ARTIFACTS_USER_HEADER (oauth2-proxy, Authelia, …);
 *  orca = signed in through ORCA or ORCA Host (identity.ts). */
export type AuthMode = 'none' | 'tailscale' | 'header' | 'orca';
export const AUTH: AuthMode = (['none', 'tailscale', 'header', 'orca'] as const).find((m) => m === process.env.ARTIFACTS_AUTH) ?? 'none';
export const USER_HEADER = (process.env.ARTIFACTS_USER_HEADER || 'x-forwarded-user').toLowerCase();
export const USER_NAME_HEADER = (process.env.ARTIFACTS_USER_NAME_HEADER || '').toLowerCase();

/** folder = plain files; git = commit the app's saves (dashboards/, state/) after 20 s of quiet. */
const legacyAutocommit = process.env.ARTIFACTS_AUTOCOMMIT === '1';
export const STORAGE: 'folder' | 'git' = process.env.ARTIFACTS_STORAGE === 'git' || legacyAutocommit ? 'git' : 'folder';
export const AUTOCOMMIT = STORAGE === 'git';
/** Push after each commit. Off unless asked (old ARTIFACTS_AUTOCOMMIT=1 setups pushed). */
export const GIT_PUSH = process.env.ARTIFACTS_GIT_PUSH ? process.env.ARTIFACTS_GIT_PUSH === '1' : legacyAutocommit;

/** Publishing from ORCA or scripts (POST /api/publish, Bearer token). Unset or shorter than 24 = off. */
const tok = process.env.ARTIFACTS_PUBLISH_TOKEN ?? '';
export const PUBLISH_TOKEN = tok.length >= 24 ? tok : '';
/** 1 = a publisher may skip the approval step (draft: false). Default: everything lands as a draft. */
export const PUBLISH_DIRECT = process.env.ARTIFACTS_PUBLISH_DIRECT === '1';

/** ARTIFACTS_AUTH=orca: the secret ORCA signs people with (default: derived from the publish token). */
export const ORCA_SECRET = ssoSecret(process.env.ARTIFACTS_ORCA_SECRET ?? '', PUBLISH_TOKEN);
/** Where to send someone who is not signed in (their ORCA panel). Optional. */
export const ORCA_URL = /^https?:\/\//.test(process.env.ARTIFACTS_ORCA_URL ?? '') ? process.env.ARTIFACTS_ORCA_URL! : '';

/** Push alerts: VAPID contact (mailto: or https:). Keys come from env or var/vapid.json (made on first use). */
export const VAPID_SUBJECT = /^(mailto:|https:\/\/)/.test(process.env.ARTIFACTS_VAPID_SUBJECT ?? '') ? process.env.ARTIFACTS_VAPID_SUBJECT! : 'https://github.com/Operio-work/orca-artifacts';

const DEFAULT_BRAND: Brand = {
	name: 'ORCA Artifacts',
	org: '',
	logo: '/icons/orca-artifacts.svg',
	timeZone: 'UTC',
	notes: null,
	theme: '',
	source: '',
	accent: ''
};

const str = (v: unknown, fb: string) => (typeof v === 'string' && v.trim() ? v.trim() : fb);
const isUrl = (v: unknown): v is string => typeof v === 'string' && /^https?:\/\//.test(v);

/** Pure: raw config JSON (+ env time zone) → Brand. Exported for tests. */
export function parseBrand(raw: Record<string, unknown>, envTz?: string): Brand {
	let timeZone = str(envTz ?? raw.timeZone, DEFAULT_BRAND.timeZone);
	try {
		new Intl.DateTimeFormat('en', { timeZone });
	} catch {
		console.error(`[config] unknown time zone "${timeZone}", using UTC`);
		timeZone = 'UTC';
	}
	const n = (raw.notes ?? null) as Record<string, unknown> | null;
	const notes = n && isUrl(n.url) ? { label: str(n.label, 'Notes'), url: n.url, home: isUrl(n.home) ? n.home : '' } : null;
	return {
		name: str(raw.name, DEFAULT_BRAND.name),
		org: str(raw.org, ''),
		logo: str(raw.logo, DEFAULT_BRAND.logo),
		timeZone,
		notes,
		theme: typeof raw.theme === 'string' && /^\/[^\s]*\.css$/.test(raw.theme) ? raw.theme : '',
		source: str(raw.source, ''),
		accent: typeof raw.accent === 'string' && /^#[0-9a-f]{6}$/i.test(raw.accent) ? raw.accent.toLowerCase() : ''
	};
}

/** Pure: Brand → what goes back into the config file (defaults left out). Exported for tests. */
export function brandToConfig(b: Brand, prev: Record<string, unknown> = {}): Record<string, unknown> {
	const out: Record<string, unknown> = { ...prev, name: b.name, org: b.org || undefined, logo: b.logo === DEFAULT_BRAND.logo ? undefined : b.logo };
	out.timeZone = b.timeZone === 'UTC' ? undefined : b.timeZone;
	out.notes = b.notes ?? undefined;
	out.theme = b.theme || undefined;
	out.source = b.source || undefined;
	out.accent = b.accent || undefined;
	for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
	return out;
}

/** Branding and note links come from <library>/orca-artifacts.config.json (all fields optional). */
export const CONFIG_FILE = resolve(REPO_DIR, 'orca-artifacts.config.json');

function readConfig(): Record<string, unknown> {
	try {
		return JSON.parse(readFileSync(CONFIG_FILE, 'utf8'));
	} catch (e) {
		if ((e as NodeJS.ErrnoException).code !== 'ENOENT') console.error('[config] orca-artifacts.config.json:', (e as Error).message);
		return {};
	}
}

/** One object for the whole process: the settings screen updates it in place, so every import sees the change. */
export const BRAND: Brand = parseBrand(readConfig(), process.env.ARTIFACTS_TZ);
/** ARTIFACTS_TZ pins the time zone; the settings screen then shows it read-only. */
export const TZ_FROM_ENV = Boolean(process.env.ARTIFACTS_TZ);

/** Save branding from the settings screen. Unknown keys already in the file are kept. */
export async function saveBrand(next: Record<string, unknown>): Promise<Brand> {
	const prev = readConfig();
	const parsed = parseBrand({ ...prev, ...next }, TZ_FROM_ENV ? process.env.ARTIFACTS_TZ : undefined);
	const file = brandToConfig(parsed, prev);
	if (TZ_FROM_ENV) {
		if (prev.timeZone === undefined) delete file.timeZone;
		else file.timeZone = prev.timeZone;
	}
	await writeJson(CONFIG_FILE, file);
	Object.assign(BRAND, parsed);
	return BRAND;
}
