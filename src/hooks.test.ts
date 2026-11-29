import { describe, expect, it } from 'vitest';
import { fromAcceptLanguage, sharedPathOk } from './hooks.server';

describe('fromAcceptLanguage', () => {
	it('follows the browser', () => {
		expect(fromAcceptLanguage('en-US,en;q=0.9')).toBe('en');
		expect(fromAcceptLanguage('es-MX,es;q=0.9,en;q=0.8')).toBe('es');
		expect(fromAcceptLanguage('en;q=0.5,es;q=0.9')).toBe('es');
	});
	it('falls back to Spanish', () => {
		expect(fromAcceptLanguage(null)).toBe('es');
		expect(fromAcceptLanguage('fr-FR,fr;q=0.9')).toBe('es');
		expect(fromAcceptLanguage('fr,en;q=0.5')).toBe('en');
	});
});

describe('sharedPathOk', () => {
	it('its own folder and the shared assets only', () => {
		for (const p of ['/weekly-report', '/weekly-report/', '/weekly-report/data.json', '/assets/orca.css']) expect(sharedPathOk(p, 'weekly-report'), p).toBe(true);
	});
	it('no way out, encoded or not', () => {
		for (const p of ['/secret/', '/weekly-report/../secret/index.html', '/weekly-report/..%2fsecret/index.html', '/weekly-report%2f..%2fsecret', '/assets/%2e%2e/secret/index.html', '/weekly-report/%5c..%5csecret', '/weekly-report/%00', '/weekly-report-2/', '/%E0%A4%A'])
			expect(sharedPathOk(p, 'weekly-report'), p).toBe(false);
	});
});
