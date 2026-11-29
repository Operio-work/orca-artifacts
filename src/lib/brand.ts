/** Pure: a #rrggbb accent → CSS that recolours the app (empty for anything else). */
export function accentStyle(accent: string | undefined): string {
	if (!accent || !/^#[0-9a-f]{6}$/i.test(accent)) return '';
	return `:root:root{--primary:${accent};--ring:${accent};--accent:color-mix(in srgb, ${accent} 12%, var(--color-surface));--primary-foreground:${readableOn(accent)}}`;
}

/** Pure: dark or white text, whichever reads better on this colour (WCAG relative luminance). */
export function readableOn(hex: string): string {
	const [r, g, b] = [1, 3, 5].map((i) => {
		const c = parseInt(hex.slice(i, i + 2), 16) / 255;
		return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
	// contrast vs white = 1.05/(lum+0.05); vs near-black (#18181b, lum≈0.009) = (lum+0.05)/0.059
	return 1.05 / (lum + 0.05) >= (lum + 0.05) / 0.059 ? '#ffffff' : '#18181b';
}
