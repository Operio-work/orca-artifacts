import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { SHARE_LINKS, createLink, linksFor, revokeLink } from '#lib/server/links.js';
import { getDashboard } from '#lib/server/dashboards.js';
import { readJson } from '#lib/server/json.js';
import { SITE_DIR } from '#lib/server/config.js';
import { join } from 'node:path';
import { stat } from 'node:fs/promises';

const KEY = /^(page|dashboard):([a-z0-9][a-z0-9-]{0,80})$/;

/** Only listed (approved) artifacts can be shared. */
async function shareable(key: string) {
	const m = KEY.exec(key);
	if (!m) return false;
	if (m[1] === 'dashboard') {
		const spec = await getDashboard(m[2]);
		return Boolean(spec && !spec.status);
	}
	if (!(await stat(join(SITE_DIR, m[2], 'index.html')).catch(() => null))?.isFile()) return false;
	const meta = await readJson<{ status?: string; hidden?: boolean }>(join(SITE_DIR, m[2], 'meta.json'), {});
	return !meta.status && !meta.hidden;
}

export const GET: RequestHandler = async ({ url, locals }) => {
	if (!SHARE_LINKS) error(404, 'share links are off');
	if (!locals.canEdit) error(403, 'view-only access');
	const key = url.searchParams.get('key') ?? '';
	if (!KEY.test(key)) error(400, 'bad key');
	return json({ links: await linksFor(key) });
};

export const POST: RequestHandler = async ({ request, locals }) => {
	if (!SHARE_LINKS) error(404, 'share links are off');
	if (!locals.canEdit) error(403, 'view-only access');
	const b = await request.json().catch(() => null);
	if (b?.op === 'create') {
		const key = String(b.key ?? '');
		if (!(await shareable(key))) error(409, 'only approved pages and dashboards can be shared');
		try {
			const { token, link } = await createLink(key, Number(b.days), locals.userName || locals.user || 'local');
			return json({ token, link });
		} catch {
			error(400, 'bad request');
		}
	}
	if (b?.op === 'revoke') {
		const ok = await revokeLink(String(b.id ?? ''));
		return json({ ok });
	}
	error(400, 'unknown op');
};
