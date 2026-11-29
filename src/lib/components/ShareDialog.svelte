<script lang="ts">
	// Share an artifact: a public read-only link that expires, plus Drive (or any https) links kept with it.
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { page } from '$app/state';
	import { t, fmtDate } from '#lib/i18n.svelte.js';
	import { api, stateOp } from '#lib/api.js';
	import { withBase } from '#lib/base.js';
	import type { ItemLink, Kind } from '#lib/types.js';
	import { linkKind, MAX_LINKS } from '#lib/links.js';
	import LinkKindIcon from './LinkKindIcon.svelte';
	import Copy from '@lucide/svelte/icons/copy';
	import Trash from '@lucide/svelte/icons/trash-2';
	import Plus from '@lucide/svelte/icons/plus';
	import Globe from '@lucide/svelte/icons/globe';

	let {
		open = $bindable(false),
		kind,
		slug,
		title,
		links = [],
		onlinks
	}: { open?: boolean; kind: Kind; slug: string; title: string; links?: ItemLink[]; onlinks?: (l: ItemLink[]) => void } = $props();

	type PublicLink = { id: string; key: string; expires: string; created: string; by: string };
	const key = $derived(`${kind}:${slug}`);
	const canShare = $derived(page.data.shareLinks && page.data.canEdit && kind !== 'archive');
	let shares = $state<PublicLink[]>([]);
	let fresh = $state<Record<string, string>>({}); // id -> full URL, only for links made in this session
	let days = $state(7);
	let busy = $state(false);
	let url = $state('');
	let label = $state('');
	let mine = $state<ItemLink[]>([]);

	$effect(() => {
		if (!open) return;
		mine = [...links];
		url = '';
		label = '';
		if (canShare) loadShares();
	});

	async function loadShares() {
		const res = await fetch(withBase(`/api/links?key=${encodeURIComponent(key)}`));
		shares = res.ok ? (await res.json()).links : [];
	}
	async function toast() {
		return (await import('svelte-sonner')).toast;
	}
	async function create() {
		busy = true;
		try {
			const r = await api<{ token?: string; link?: PublicLink; message?: string }>('/api/links', { op: 'create', key, days });
			if (!r.token || !r.link) return (await toast()).error(r.message ?? t('shareFailed'));
			const full = new URL(withBase(`/s/${r.token}`), location.href).href;
			fresh[r.link.id] = full;
			shares = [...shares, r.link];
			await navigator.clipboard?.writeText(full).catch(() => {});
			(await toast()).success(t('shareCreated'));
		} finally {
			busy = false;
		}
	}
	async function copy(id: string) {
		await navigator.clipboard.writeText(fresh[id]);
		(await toast()).success(t('copied'));
	}
	async function revoke(id: string) {
		await api('/api/links', { op: 'revoke', id });
		shares = shares.filter((s) => s.id !== id);
		delete fresh[id];
		(await toast()).success(t('shareRevoked'));
	}
	async function saveLinks(next: ItemLink[]) {
		const r = await stateOp<{ item?: { links?: ItemLink[] } }>({ op: 'links', key, links: next });
		mine = r.item?.links ?? [];
		onlinks?.(mine);
	}
	async function addLink(e: Event) {
		e.preventDefault();
		const u = url.trim();
		if (!/^https:\/\/\S+$/.test(u)) return (await toast()).error(t('linkHttps'));
		await saveLinks([...mine, { url: u, label: label.trim() }]);
		url = '';
		label = '';
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title>{t('shareAndLinks')}</Dialog.Title>
			<Dialog.Description class="truncate">{title}</Dialog.Description>
		</Dialog.Header>

		{#if canShare}
			<section class="grid gap-3" aria-labelledby="share-pub">
				<h3 id="share-pub" class="flex items-center gap-2 text-sm font-semibold"><Globe class="size-4" />{t('sharePublic')}</h3>
				<p class="-mt-1 text-sm text-pretty text-[var(--text-secondary)]">{t('sharePublicHint')}</p>
				<div class="flex flex-wrap items-center gap-2">
					<div class="flex overflow-hidden rounded-md border" role="radiogroup" aria-label={t('shareExpires')}>
						{#each [1, 7, 30, 90] as d (d)}
							<button
								type="button"
								role="radio"
								aria-checked={days === d}
								class="px-3 py-1.5 text-sm font-medium text-[var(--text-secondary)] transition-colors duration-300 aria-checked:bg-primary aria-checked:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
								onclick={() => (days = d)}>{d === 1 ? t('share1d') : `${d} ${t('shareDays')}`}</button
							>
						{/each}
					</div>
					<Button size="sm" onclick={create} disabled={busy}>{t('shareCreate')}</Button>
				</div>
				{#if shares.length}
					<ul class="grid gap-2">
						{#each shares as s (s.id)}
							<li class="flex flex-wrap items-center gap-2 rounded-md border px-3 py-2 text-sm">
								<span class="min-w-0 flex-1">
									<span class="block font-mono text-xs text-[var(--text-tertiary)]">/s/{s.id}…</span>
									<span class="block">{t('linkExpires')} {fmtDate(s.expires)}{#if s.by}{' · '}{s.by}{/if}</span>
								</span>
								{#if fresh[s.id]}<Button size="xs" variant="outline" onclick={() => copy(s.id)}><Copy /> {t('copyLink')}</Button>{/if}
								<Button size="xs" variant="ghost" onclick={() => revoke(s.id)} aria-label={t('shareRevoke')}><Trash /> {t('shareRevoke')}</Button>
							</li>
						{/each}
					</ul>
					<p class="text-xs text-[var(--text-tertiary)]">{t('shareOnce')}</p>
				{/if}
			</section>
			<hr class="border-[var(--color-border)]" />
		{/if}

		<section class="grid gap-3" aria-labelledby="share-links">
			<h3 id="share-links" class="text-sm font-semibold">{t('driveLinks')}</h3>
			<p class="-mt-1 text-sm text-pretty text-[var(--text-secondary)]">{t('driveLinksHint')}</p>
			{#if mine.length}
				<ul class="grid gap-2">
					{#each mine as l, i (l.url + i)}
						<li class="flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
							<LinkKindIcon kind={linkKind(l.url)} class="size-4 shrink-0" />
							<a href={l.url} target="_blank" rel="noopener noreferrer" class="min-w-0 flex-1 truncate hover:underline">{l.label}</a>
							{#if page.data.canEdit}<Button size="icon-sm" variant="ghost" aria-label={t('remove')} onclick={() => saveLinks(mine.filter((_, j) => j !== i))}><Trash /></Button>{/if}
						</li>
					{/each}
				</ul>
			{/if}
			{#if page.data.canEdit && mine.length < MAX_LINKS}
				<form class="grid gap-2 sm:grid-cols-[1fr_140px_auto] sm:items-end" onsubmit={addLink}>
					<div class="grid gap-1.5">
						<Label for="link-url">{t('linkUrl')}</Label>
						<Input id="link-url" type="url" bind:value={url} placeholder="https://drive.google.com/…" required />
					</div>
					<div class="grid gap-1.5">
						<Label for="link-label">{t('linkLabel')}</Label>
						<Input id="link-label" bind:value={label} maxlength={60} placeholder={t('optional')} />
					</div>
					<Button type="submit" variant="outline"><Plus /> {t('linkAdd')}</Button>
				</form>
			{:else if !mine.length}
				<p class="text-sm text-[var(--text-tertiary)]">{t('linksNone')}</p>
			{/if}
		</section>
	</Dialog.Content>
</Dialog.Root>
