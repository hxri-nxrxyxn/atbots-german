<script lang="ts">
	interface Props {
		title?: string;
		status?: string;
		tokens?: number | null;
		userName?: string;
		onlogout?: (() => void) | null;
	}

	let {
		title = 'atbots',
		status = 'online',
		tokens = null,
		userName = '',
		onlogout = null
	}: Props = $props();

	const initials = $derived(
		userName
			.split(' ')
			.filter(Boolean)
			.slice(0, 2)
			.map((part) => part[0])
			.join('')
			.toUpperCase()
	);
</script>

<header
	class="flex h-14 w-full shrink-0 items-center justify-between border-b border-line bg-surface/80 px-5 backdrop-blur"
>
	<div class="flex items-center gap-3">
		<span
			class="grid h-6 w-6 place-items-center rounded bg-ink-strong font-serif text-[10px] text-white"
			>ab</span
		>
		<span class="text-[15px] font-semibold tracking-tight text-ink-strong">{title}</span>
	</div>

	<div class="flex items-center gap-2">
		<span
			class="inline-flex items-center gap-2 rounded-full bg-green-pale px-3 py-1 font-mono text-[10px] font-medium tracking-[0.14em] text-green-deep uppercase"
		>
			<span class="h-1.5 w-1.5 rounded-full bg-green-deep"></span>
			{status}
		</span>
		{#if tokens !== null}
			<span
				class="inline-flex items-center gap-1.5 rounded-full border border-line bg-bone px-3 py-1 font-mono text-[11px] text-ink"
			>
				<span class="text-muted">Credits</span>
				{tokens.toLocaleString('en-US')}
			</span>
		{/if}
		{#if userName}
			<span
				class="grid h-8 w-8 place-items-center rounded-md bg-ink-strong font-mono text-[11px] font-medium text-white"
			>
				{initials}
			</span>
		{/if}
		{#if onlogout}
			<button
				class="rounded-md px-2.5 py-1.5 font-mono text-[10px] font-medium tracking-[0.14em] text-muted uppercase transition hover:text-ink"
				onclick={onlogout}
			>
				Sign out
			</button>
		{/if}
	</div>
</header>
