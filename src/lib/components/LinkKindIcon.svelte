<script lang="ts">
	import HardDrive from '@lucide/svelte/icons/hard-drive';
	import FileText from '@lucide/svelte/icons/file-text';
	import Sheet from '@lucide/svelte/icons/sheet';
	import Presentation from '@lucide/svelte/icons/presentation';
	import Link from '@lucide/svelte/icons/link';
	let { kind, class: cls = 'size-4' }: { kind: 'drive' | 'doc' | 'sheet' | 'slides' | 'web'; class?: string } = $props();
</script>

{#if kind === 'drive'}<HardDrive class={cls} />{:else if kind === 'doc'}<FileText class={cls} />{:else if kind === 'sheet'}<Sheet class={cls} />{:else if kind === 'slides'}<Presentation class={cls} />{:else}<Link class={cls} />{/if}
