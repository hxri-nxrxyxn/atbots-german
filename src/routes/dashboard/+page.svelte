<script lang="ts">
	import Reveal from '$lib/components/Reveal.svelte';
	import { findStudent, session, LEVEL_LABELS } from '$lib/app.svelte';
	import { talk, tapToTalk, practiceAgain } from '$lib/talk.svelte';

	const activeStudent = $derived(findStudent(session.studentId));
	const firstName = $derived(activeStudent?.name.split(' ')[0] ?? '');
	const levelLabel = $derived(
		activeStudent ? `${activeStudent.level} · ${LEVEL_LABELS[activeStudent.level]} course` : ''
	);
	const statusLabel = $derived(
		talk.exhausted
			? 'Out of credits'
			: talk.listening
				? 'Listening…'
				: talk.thinking
					? 'Your tutor is answering…'
					: talk.speaking
						? 'Speaking…'
						: 'Tap to talk'
	);
	const busy = $derived(talk.listening || talk.thinking || talk.speaking);
	const showContinue = $derived(talk.messages.length > 0 && !busy && !talk.exhausted);

	let transcriptEl = $state<HTMLDivElement | null>(null);

	$effect(() => {
		if (talk.messages.length || talk.thinking) {
			transcriptEl?.scrollTo({ top: transcriptEl.scrollHeight, behavior: 'smooth' });
		}
	});
</script>

<div class="mx-auto max-w-3xl px-9 pt-12 pb-24">
	<Reveal>
		<header class="border-b border-line pb-10">
			<div class="flex flex-wrap items-center gap-3">
				<p class="font-mono text-[11px] font-medium tracking-[0.18em] text-muted uppercase">
					Practice
				</p>
				{#if activeStudent}
					<span class="chip bg-blue-pale text-blue-deep">{levelLabel}</span>
				{/if}
			</div>
			<h1
				class="mt-5 max-w-2xl font-serif text-5xl leading-[1.08] font-medium tracking-[-0.02em] text-ink-strong"
			>
				Practice German, {firstName}.
			</h1>
			<p class="mt-5 max-w-xl text-[15px] leading-relaxed text-muted">
				Tap the microphone and start speaking. Your tutor will answer at your course level.
			</p>
		</header>
	</Reveal>

	<Reveal index={1}>
		<section
			class="mt-6 flex flex-col items-center rounded-lg border border-line bg-surface px-8 py-14 text-center"
		>
			<button
				class="relative grid h-48 w-48 max-sm:h-36 max-sm:w-36 place-items-center rounded-full bg-ink-strong text-white transition select-none hover:bg-[#333333] active:scale-[0.97] disabled:cursor-not-allowed disabled:bg-line disabled:text-muted"
				onclick={tapToTalk}
				disabled={talk.exhausted || talk.thinking}
				aria-label={statusLabel}
			>
				{#if talk.listening}
					<span
						class="pointer-events-none absolute inset-0 animate-ping rounded-full bg-ink-strong/25"
					></span>
				{/if}
				<svg
					class="h-11 w-11"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
				>
					<rect x="9" y="2" width="6" height="12" rx="3"></rect>
					<path d="M5 10a7 7 0 0 0 14 0"></path>
					<line x1="12" y1="17" x2="12" y2="22"></line>
				</svg>
			</button>
			<p class="mt-6 font-mono text-[10px] tracking-[0.16em] text-muted uppercase">
				{statusLabel}
			</p>
			{#if showContinue && !talk.autoListen}
				<p class="mt-2 font-mono text-[10px] tracking-[0.16em] text-muted/60 uppercase">
					Tap to continue
				</p>
			{/if}
			{#if talk.autoListen}
				<p class="mt-2 font-mono text-[10px] tracking-[0.16em] text-muted/60 uppercase">
					Mic reopens automatically
				</p>
			{/if}
			{#if talk.error}
				<p class="mt-2 max-w-sm text-[13px] text-red-deep">{talk.error}</p>
			{/if}
			{#if talk.exhausted}
				<p class="mt-2 text-[13px] text-muted">
					You're out of credits — your teacher can top up your account.
				</p>
			{/if}
			<button
				class="mt-4 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 font-mono text-[10px] tracking-[0.12em] uppercase transition hover:border-ink/30 hover:text-ink"
				onclick={() => (talk.autoListen = !talk.autoListen)}
			>
				<span
					class="h-1.5 w-1.5 rounded-full"
					class:bg-green-deep={talk.autoListen}
					class:bg-muted={!talk.autoListen}
				></span>
				Auto-listen {talk.autoListen ? 'on' : 'off'}
			</button>
		</section>
	</Reveal>

	{#if talk.messages.length > 0 || talk.thinking}
		<Reveal index={2}>
			<section class="mt-4 rounded-lg border border-line bg-surface p-6">
				<div bind:this={transcriptEl} class="flex max-h-80 flex-col gap-5 overflow-y-auto pr-1">
					{#each talk.messages as m, i (i)}
						<div class={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
							<span class="mb-1 font-mono text-[9px] tracking-[0.14em] text-muted uppercase">
								{m.role === 'user' ? firstName : 'Tutor'}
							</span>
							<div
								class={`max-w-[75%] rounded-md border px-4 py-2.5 text-sm leading-relaxed ${
									m.role === 'user'
										? 'border-ink/20 bg-bone text-ink'
										: 'border-line bg-surface text-ink'
								}`}
							>
								{m.text}
							</div>
						</div>
					{/each}
					{#if talk.thinking}
						<div class="flex flex-col items-start">
							<span class="mb-1 font-mono text-[9px] tracking-[0.14em] text-muted uppercase">
								Tutor
							</span>
							<div
								class="flex items-center gap-1.5 rounded-md border border-line bg-surface px-4 py-3"
							>
								<span class="h-1.5 w-1.5 animate-bounce rounded-full bg-muted"></span>
								<span
									class="h-1.5 w-1.5 animate-bounce rounded-full bg-muted"
									style="animation-delay:0.12s"
								></span>
								<span
									class="h-1.5 w-1.5 animate-bounce rounded-full bg-muted"
									style="animation-delay:0.24s"
								></span>
							</div>
						</div>
					{/if}
				</div>
			</section>
		</Reveal>
	{/if}

	{#if talk.messages.length > 0}
		<Reveal index={3}>
			<div class="mt-4 flex items-center justify-between">
				<p class="font-mono text-[10px] tracking-[0.16em] text-muted uppercase">
					Each answer costs 10 credits
				</p>
				<button class="btn-ghost !px-3 !py-1.5 text-xs" onclick={practiceAgain}>
					New conversation
				</button>
			</div>
		</Reveal>
	{/if}
</div>
