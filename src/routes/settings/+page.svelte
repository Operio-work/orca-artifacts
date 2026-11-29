<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { BASE, withBase } from '#lib/base.js';
	import { t } from '#lib/i18n.svelte.js';
	import Brandbar from '#lib/components/Brandbar.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import Upload from '@lucide/svelte/icons/upload';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import { accentStyle } from '#lib/brand.js';
	import type { SubmitFunction } from '$app/forms';

	let { data, form } = $props();
	const b = $derived(data.brand);

	// Live preview of the accent before saving.
	let accent = $state('');
	let name = $state('');
	let org = $state('');
	$effect(() => {
		accent = b.accent || '#f5a623';
		name = b.name;
		org = b.org;
	});
	const PRESETS = ['#f5a623', '#2563eb', '#0d9488', '#16a34a', '#7c3aed', '#db2777', '#dc2626', '#18181b'];
	const zones = $derived(typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [b.timeZone]);
	let saving = $state(false);
	const PROBLEM: Record<string, Parameters<typeof t>[0]> = {
		name: 'setNameRequired',
		accent: 'setAccentBad',
		timeZone: 'setTzBad',
		notes: 'setNotesBad',
		logo: 'setLogoMissing',
		logoSize: 'setLogoSize',
		logoType: 'setLogoType'
	};

	const submit: SubmitFunction = () => {
		saving = true;
		return async ({ result, update }) => {
			saving = false;
			await update({ reset: false });
			const { toast } = await import('svelte-sonner');
			if (result.type === 'success') {
				toast.success(t('setSaved'));
				await invalidateAll();
			} else if (result.type === 'failure') toast.error(t(PROBLEM[String(result.data?.problem)] ?? 'setFailed'));
		};
	};
</script>

<svelte:head>
	<title>{t('settings')} · {b.name}</title>
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- accentStyle only emits a validated #rrggbb -->
	{@html `<style>${accentStyle(accent)}</style>`}
</svelte:head>

<div class="mx-auto max-w-[880px] px-4 pt-5 pb-16 sm:px-6">
	<Brandbar />
	<a href="{BASE}/" class="mt-5 inline-flex items-center gap-1 text-sm text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"><ArrowLeft class="size-3.5" />{t('back')}</a>
	<header class="mt-2 mb-6">
		<h1 class="text-[length:var(--text-2xl)] leading-tight font-extrabold tracking-tight">{t('settings')}</h1>
		<p class="mt-2 max-w-[60ch] text-pretty text-[var(--text-secondary)]">{t('setLead')}</p>
	</header>

	<div class="grid gap-6 md:grid-cols-[1fr_300px]">
		<div class="grid gap-6">
			<!-- Logo: its own form (file upload) -->
			<section class="rounded-lg border bg-card p-4" aria-labelledby="h-logo">
				<h2 id="h-logo" class="font-semibold">{t('setLogo')}</h2>
				<p class="mt-1 text-sm text-[var(--text-secondary)]">{t('setLogoHint')}</p>
				<div class="mt-3 flex flex-wrap items-center gap-3">
					<img src={withBase(b.logo)} alt="" class="size-12 rounded-md border bg-white object-contain" />
					<form method="POST" action="?/logo" enctype="multipart/form-data" use:enhance={submit} class="flex flex-wrap items-center gap-2">
						<Input name="logo" type="file" accept="image/png,image/jpeg,image/webp" class="max-w-64" required />
						<Button type="submit" size="sm" disabled={saving}><Upload /> {t('setUpload')}</Button>
					</form>
					{#if !b.logo.startsWith('/icons/')}
						<form method="POST" action="?/logo" use:enhance={submit}>
							<input type="hidden" name="reset" value="1" />
							<Button type="submit" size="sm" variant="outline" disabled={saving}><RotateCcw /> {t('setLogoReset')}</Button>
						</form>
					{/if}
				</div>
			</section>

			<form method="POST" action="?/save" use:enhance={submit} class="grid gap-6">
				<section class="grid gap-4 rounded-lg border bg-card p-4" aria-labelledby="h-name">
					<h2 id="h-name" class="font-semibold">{t('setNameTitle')}</h2>
					<div class="grid gap-1.5">
						<Label for="s-name">{t('setName')}</Label>
						<Input id="s-name" name="name" bind:value={name} maxlength={40} required />
					</div>
					<div class="grid gap-1.5">
						<Label for="s-org">{t('setOrg')}</Label>
						<Input id="s-org" name="org" bind:value={org} maxlength={60} placeholder={t('setOrgPh')} />
					</div>
				</section>

				<section class="grid gap-3 rounded-lg border bg-card p-4" aria-labelledby="h-accent">
					<h2 id="h-accent" class="font-semibold">{t('setAccent')}</h2>
					<input type="hidden" name="accent" value={accent === '#f5a623' ? '' : accent} />
					<div class="flex flex-wrap items-center gap-2" role="radiogroup" aria-label={t('setAccent')}>
						{#each PRESETS as c (c)}
							<button
								type="button"
								role="radio"
								aria-checked={accent === c}
								aria-label={c}
								class="size-8 rounded-full border-2 border-transparent ring-offset-2 ring-offset-card transition-transform duration-300 hover:scale-105 active:scale-95 aria-checked:ring-2 aria-checked:ring-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
								style="background:{c}"
								onclick={() => (accent = c)}
							></button>
						{/each}
						<label class="ml-1 inline-flex items-center gap-2 text-sm text-[var(--text-secondary)]">
							<input type="color" bind:value={accent} class="size-8 cursor-pointer rounded border bg-card p-0.5" />
							<code class="font-mono text-xs">{accent}</code>
						</label>
					</div>
				</section>

				<section class="grid gap-4 rounded-lg border bg-card p-4" aria-labelledby="h-more">
					<h2 id="h-more" class="font-semibold">{t('setMore')}</h2>
					<div class="grid gap-1.5">
						<Label for="s-tz">{t('setTz')}</Label>
						<select id="s-tz" name="timeZone" class="h-9 rounded-md border bg-card px-2 text-sm disabled:opacity-60" disabled={data.tzLocked} value={b.timeZone}>
							{#each zones as z (z)}<option value={z}>{z}</option>{/each}
						</select>
						{#if data.tzLocked}<input type="hidden" name="timeZone" value={b.timeZone} /><p class="text-xs text-[var(--text-tertiary)]">{t('setTzLocked')}</p>{/if}
					</div>
					<div class="grid gap-3 sm:grid-cols-[140px_1fr]">
						<div class="grid gap-1.5">
							<Label for="s-nl">{t('setNotesLabel')}</Label>
							<Input id="s-nl" name="notesLabel" value={b.notes?.label ?? ''} maxlength={30} placeholder="Notes" />
						</div>
						<div class="grid gap-1.5">
							<Label for="s-nu">{t('setNotesUrl')}</Label>
							<Input id="s-nu" name="notesUrl" type="url" value={b.notes?.url ?? ''} placeholder="https://notes.example.com/#{'{'}id{'}'}" />
						</div>
					</div>
					<p class="-mt-2 text-xs text-[var(--text-tertiary)]">{t('setNotesHint')}</p>
					<div class="grid gap-1.5">
						<Label for="s-src">{t('setSource')}</Label>
						<Input id="s-src" name="source" value={b.source} maxlength={120} placeholder="git: acme/artifacts" />
					</div>
					<input type="hidden" name="notesHome" value={b.notes?.home ?? ''} />
				</section>

				<div class="flex justify-end"><Button type="submit" disabled={saving}>{t('setSave')}</Button></div>
			</form>
		</div>

		<!-- Preview -->
		<aside class="h-fit rounded-lg border bg-card p-4 md:sticky md:top-4" aria-label={t('preview')}>
			<div class="label-mono">{t('preview')}</div>
			<div class="mt-3 flex items-center gap-2">
				<img src={withBase(b.logo)} alt="" class="size-8 rounded-md object-contain" />
				<span class="truncate font-semibold">{name || 'ORCA Artifacts'}{#if org}<span class="font-normal text-[var(--text-tertiary)]">{" · "}{org}</span>{/if}</span>
			</div>
			<div class="mt-4 rounded-md border p-3">
				<div class="text-sm font-semibold">{t('setPreviewCard')}</div>
				<div class="mt-2 flex flex-wrap gap-2">
					<Button size="sm">{t('approve')}</Button>
					<Button size="sm" variant="outline">{t('reject')}</Button>
				</div>
				<span class="mt-3 inline-block rounded-full bg-accent px-2 py-0.5 text-xs">{t('draft')}</span>
			</div>
			{#if form?.saved}<p class="mt-3 text-xs text-[var(--text-tertiary)]" role="status">{t('setSaved')}</p>{/if}
		</aside>
	</div>
</div>
