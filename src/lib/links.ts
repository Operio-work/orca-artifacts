import type { ItemLink } from './types';

export const MAX_LINKS = 8;

/** Pure: what kind of link this is, for the icon and the default label. */
export function linkKind(url: string): 'drive' | 'doc' | 'sheet' | 'slides' | 'web' {
	let u: URL;
	try {
		u = new URL(url);
	} catch {
		return 'web';
	}
	if (u.hostname === 'docs.google.com') {
		if (u.pathname.startsWith('/spreadsheets/')) return 'sheet';
		if (u.pathname.startsWith('/presentation/')) return 'slides';
		return 'doc';
	}
	if (u.hostname === 'drive.google.com') return 'drive';
	return 'web';
}

const DEFAULT_LABEL = { drive: 'Drive', doc: 'Docs', sheet: 'Sheets', slides: 'Slides', web: '' } as const;

/** Pure: validate links sent from the browser. https only, short labels, at most MAX_LINKS. null = invalid. */
export function cleanLinks(raw: unknown): ItemLink[] | null {
	if (!Array.isArray(raw)) return null;
	const out: ItemLink[] = [];
	for (const r of raw.slice(0, MAX_LINKS)) {
		const url = String((r as ItemLink)?.url ?? '').trim();
		let u: URL;
		try {
			u = new URL(url);
		} catch {
			return null;
		}
		if (u.protocol !== 'https:' || url.length > 2000) return null;
		const label = String((r as ItemLink)?.label ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 60);
		out.push({ url: u.href, label: label || DEFAULT_LABEL[linkKind(u.href)] || u.hostname.replace(/^www\./, '') });
	}
	return out;
}
