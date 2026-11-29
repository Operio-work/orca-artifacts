import type { LayoutServerLoad } from './$types';
import { BRAND } from '#lib/server/config.js';
import { loadCatalog } from '#lib/server/catalog.js';
import { canAdmin } from '#lib/server/identity.js';
import { SHARE_LINKS } from '#lib/server/links.js';

export const load: LayoutServerLoad = async ({ locals, depends }) => {
	depends('app:catalog');
	const brand = { ...BRAND };
	// A public share link sees the branding and nothing else about the library.
	if (locals.shared) return { lang: locals.lang, user: '', userName: '', canEdit: false, isAdmin: false, shareLinks: false, shared: true, brand, drafts: 0 };
	const drafts = (await loadCatalog()).filter((i) => i.status === 'draft').length;
	return {
		lang: locals.lang,
		user: locals.user,
		userName: locals.userName,
		canEdit: locals.canEdit,
		isAdmin: canAdmin(locals.role),
		shareLinks: SHARE_LINKS,
		shared: false,
		brand,
		drafts
	};
};
