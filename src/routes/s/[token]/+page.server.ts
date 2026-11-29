import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getDashboard, resolveAll } from '#lib/server/dashboards.js';

/** A dashboard opened through a public share link (hooks.server.ts checked the token). */
export const load: PageServerLoad = async ({ locals }) => {
	const s = locals.shared;
	if (!s || s.kind !== 'dashboard') error(404, 'Not found');
	const spec = await getDashboard(s.slug);
	if (!spec || spec.status) error(404, 'Not found');
	// Only what the page shows: no note ids, no author, no alerts.
	const { note: _n, trilium: _t, by: _b, alerts: _a, ...view } = spec;
	return { spec: view, data: await resolveAll(spec), expires: s.expires };
};
