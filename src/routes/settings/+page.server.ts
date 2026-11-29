import { error, fail } from '@sveltejs/kit';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Actions, PageServerLoad } from './$types';
import { BRAND, SITE_DIR, TZ_FROM_ENV, saveBrand } from '#lib/server/config.js';
import { canAdmin } from '#lib/server/identity.js';
import { queueCommit } from '#lib/server/git.js';
import { logoType } from '#lib/server/logo.js';

const MAX_LOGO = 512 * 1024;
const text = (f: FormData, k: string, max: number) => String(f.get(k) ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max);

export const load: PageServerLoad = async ({ locals }) => {
	if (!canAdmin(locals.role)) error(403, 'Only admins can change the settings');
	return { tzLocked: TZ_FROM_ENV };
};

export const actions: Actions = {
	save: async ({ request, locals }) => {
		if (!canAdmin(locals.role)) error(403, 'admins only');
		const f = await request.formData();
		const name = text(f, 'name', 40);
		if (!name) return fail(400, { problem: 'name' });
		const accent = text(f, 'accent', 7).toLowerCase();
		if (accent && !/^#[0-9a-f]{6}$/.test(accent)) return fail(400, { problem: 'accent' });
		const timeZone = text(f, 'timeZone', 60);
		try {
			if (timeZone) new Intl.DateTimeFormat('en', { timeZone });
		} catch {
			return fail(400, { problem: 'timeZone' });
		}
		const notesUrl = text(f, 'notesUrl', 300);
		const notesHome = text(f, 'notesHome', 300);
		if ((notesUrl && !/^https?:\/\//.test(notesUrl)) || (notesHome && !/^https?:\/\//.test(notesHome))) return fail(400, { problem: 'notes' });
		await saveBrand({
			name,
			org: text(f, 'org', 60),
			accent,
			timeZone: timeZone || 'UTC',
			source: text(f, 'source', 120),
			notes: notesUrl ? { label: text(f, 'notesLabel', 30) || 'Notes', url: notesUrl, home: notesHome } : null
		});
		queueCommit('orca-artifacts.config.json', `settings (${locals.user || 'local'})`);
		return { saved: true };
	},
	logo: async ({ request, locals }) => {
		if (!canAdmin(locals.role)) error(403, 'admins only');
		const f = await request.formData();
		if (f.get('reset') === '1') {
			await saveBrand({ logo: '' });
			queueCommit('orca-artifacts.config.json', `logo reset (${locals.user || 'local'})`);
			return { saved: true };
		}
		const file = f.get('logo');
		if (!(file instanceof File) || !file.size) return fail(400, { problem: 'logo' });
		if (file.size > MAX_LOGO) return fail(400, { problem: 'logoSize' });
		const buf = Buffer.from(await file.arrayBuffer());
		const ext = logoType(buf);
		if (!ext) return fail(400, { problem: 'logoType' });
		const name = `logo-${createHash('sha256').update(buf).digest('hex').slice(0, 10)}.${ext}`;
		const dir = join(SITE_DIR, 'assets', 'brand');
		await mkdir(dir, { recursive: true });
		await writeFile(join(dir, name), buf);
		await saveBrand({ logo: `/assets/brand/${name}` });
		queueCommit(`site/assets/brand/${name}`, `logo (${locals.user || 'local'})`);
		queueCommit('orca-artifacts.config.json', `logo (${locals.user || 'local'})`);
		return { saved: true, logo: BRAND.logo };
	}
};
