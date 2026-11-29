import { describe, expect, it } from 'vitest';
import { cleanLinks, linkKind } from './links';
import { accentStyle, readableOn } from './brand';

describe('artifact links', () => {
	it('knows Drive, Docs, Sheets and Slides', () => {
		expect(linkKind('https://drive.google.com/drive/folders/abc')).toBe('drive');
		expect(linkKind('https://docs.google.com/spreadsheets/d/abc')).toBe('sheet');
		expect(linkKind('https://docs.google.com/presentation/d/abc')).toBe('slides');
		expect(linkKind('https://docs.google.com/document/d/abc')).toBe('doc');
		expect(linkKind('https://example.com')).toBe('web');
	});
	it('https only, labels cleaned, a default label from the kind', () => {
		expect(cleanLinks([{ url: 'https://drive.google.com/x', label: '' }])).toEqual([{ url: 'https://drive.google.com/x', label: 'Drive' }]);
		expect(cleanLinks([{ url: 'https://www.acme.com/a', label: ' <b>Q4</b> ' }])).toEqual([{ url: 'https://www.acme.com/a', label: 'bQ4/b' }]);
		expect(cleanLinks([{ url: 'javascript:alert(1)' }])).toBeNull();
		expect(cleanLinks([{ url: 'http://example.com' }])).toBeNull();
		expect(cleanLinks('x')).toBeNull();
		expect(cleanLinks(Array.from({ length: 20 }, () => ({ url: 'https://a.com' })))).toHaveLength(8);
	});
});

describe('accent colour', () => {
	it('only a #rrggbb makes CSS; text colour follows contrast', () => {
		expect(accentStyle('#2563eb')).toContain('--primary:#2563eb');
		expect(accentStyle('#fff;}')).toBe('');
		expect(readableOn('#18181b')).toBe('#ffffff');
		expect(readableOn('#f5a623')).toBe('#18181b');
	});
});
