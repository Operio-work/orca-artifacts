<script lang="ts">
	import { t, tl, fmtDate } from '#lib/i18n.svelte.js';
	import { withBase } from '#lib/base.js';
	import Dashboard from '#lib/dash/Dashboard.svelte';
	import LangToggle from '#lib/components/LangToggle.svelte';
	import type { DashboardSpec } from '#lib/types.js';

	let { data } = $props();
	const spec = $derived(data.spec as DashboardSpec);
	const updated = $derived([spec.updated, ...Object.values(data.data).map((d) => d.updated)].filter(Boolean).sort().at(-1));
	const brand = $derived(data.brand);
</script>

<svelte:head>
	<title>{tl(spec.title)} · {brand.org || brand.name}</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<div class="mx-auto max-w-[1280px] px-4 pt-5 pb-16 sm:px-6">
	<div class="flex items-center gap-3">
		<img src={withBase(brand.logo)} alt="" class="size-8 rounded-md" />
		<span class="min-w-0 flex-1 truncate font-semibold">{brand.org || brand.name}</span>
		<LangToggle />
	</div>
	<header class="mt-6 mb-5">
		<div class="label-mono">{t('sharedView')}</div>
		<h1 class="mt-2 text-[length:var(--text-2xl)] leading-tight font-extrabold tracking-tight text-balance">{tl(spec.title)}</h1>
		{#if spec.description}<p class="mt-2 max-w-[72ch] text-[var(--text-secondary)]">{tl(spec.description)}</p>{/if}
	</header>

	<Dashboard {spec} data={data.data} />

	<footer class="mt-10 flex flex-wrap gap-x-6 gap-y-1 border-t pt-4 text-xs text-[var(--text-tertiary)]">
		{#if updated}<span>{t('updated')}: {fmtDate(updated)}</span>{/if}
		<span>{t('linkExpires')} {fmtDate(data.expires)}</span>
		<span>ORCA Artifacts</span>
	</footer>
</div>
