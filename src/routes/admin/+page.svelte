<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Reveal from '$lib/components/Reveal.svelte';
	import {
		master,
		students,
		loginStudent,
		logoutMaster,
		enrollStudent,
		topUp,
		removeStudent,
		TOKEN_LIMIT,
		LEVELS,
		LEVEL_LABELS
	} from '$lib/app.svelte';
	import type { Level, Student } from '$lib/app.svelte';

	let enrollName = $state('');
	let enrollLevel = $state<Level>('A1');
	let enrollTokens = $state(TOKEN_LIMIT);
	let enrolledNote = $state('');

	onMount(async () => {
		if (!master.loggedIn) await goto(resolve('/teacher'), { replaceState: true });
	});

	const pctUsed = (s: Student) => Math.round(((TOKEN_LIMIT - s.tokens) / TOKEN_LIMIT) * 100);

	async function signOut() {
		logoutMaster();
		await goto(resolve('/'));
	}

	async function openStudent(id: number) {
		loginStudent(id);
		await goto(resolve('/dashboard'));
	}

	function submitEnroll(event: SubmitEvent) {
		event.preventDefault();
		const name = enrollName.trim();
		if (!name) return;
		const { code } = enrollStudent(name, enrollLevel, enrollTokens);
		enrollName = '';
		enrollTokens = TOKEN_LIMIT;
		enrolledNote = `${name} enrolled at ${enrollLevel} — student code ${code}.`;
	}

	function remove(id: number, name: string) {
		if (confirm(`Remove ${name} from the roster?`)) removeStudent(id);
	}
</script>

<div class="mx-auto min-h-screen max-w-6xl px-9 py-10">
	<header class="flex items-center justify-between border-b border-line pb-6">
		<div class="flex items-center gap-3">
			<span
				class="grid h-8 w-8 place-items-center rounded-md bg-ink-strong font-serif text-xs text-white"
				>ab</span
			>
			<span class="text-[15px] font-semibold tracking-tight text-ink-strong"
				>atbots german institute</span
			>
		</div>
		<div class="flex items-center gap-3">
			<span class="chip bg-blue-pale text-blue-deep">Master mode</span>
			<button class="btn-ghost !px-3 !py-1.5 text-xs" onclick={signOut}>Sign out</button>
		</div>
	</header>

	<div class="grid gap-8 pt-10 lg:grid-cols-5">
		<Reveal class="lg:col-span-3">
			<section class="flex h-full flex-col rounded-lg border border-line bg-surface p-6">
				<p class="font-mono text-[10px] tracking-[0.16em] text-muted uppercase">Roster</p>
				<h2 class="mt-3 font-serif text-3xl font-medium tracking-tight text-ink-strong">
					Enrolled students
				</h2>
				<p class="mt-2 text-sm text-muted">
					Manage enrollments, tokens and access. Codes are shared with each student.
				</p>

				<div class="mt-6 flex-1">
					{#if students.length}
						<ul class="divide-y divide-line">
							{#each students as s (s.id)}
								<li class="flex flex-wrap items-center gap-x-5 gap-y-3 py-4">
									<div class="min-w-0 flex-1">
										<p class="text-sm font-medium text-ink-strong">{s.name}</p>
										<p class="mt-0.5 font-mono text-[10px] tracking-[0.14em] text-muted uppercase">
											Code {s.code} · {s.level} · {LEVEL_LABELS[s.level]}
										</p>
									</div>
									<div class="w-32">
										<div class="flex items-center justify-between">
											<span class="font-mono text-[9px] tracking-[0.12em] text-muted uppercase"
												>Tokens</span
											>
											<span class="font-mono text-xs font-medium text-ink-strong"
												>{s.tokens.toLocaleString('en-US')}</span
											>
										</div>
										<div class="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-bone">
											<div
												class="h-full rounded-full bg-ink-strong/80"
												style={`width:${pctUsed(s)}%`}
											></div>
										</div>
									</div>
									<div class="flex items-center gap-2">
										<button class="btn-ghost !px-3 !py-1.5 text-xs" onclick={() => topUp(s.id)}>
											+500
										</button>
										<button
											class="btn-ghost !px-3 !py-1.5 text-xs"
											onclick={() => openStudent(s.id)}
										>
											Open
										</button>
										<button
											class="rounded-md px-2.5 py-1.5 font-mono text-[10px] font-medium tracking-[0.14em] text-muted uppercase transition hover:text-red-700"
											onclick={() => remove(s.id, s.name)}
										>
											Remove
										</button>
									</div>
								</li>
							{/each}
						</ul>
					{:else}
						<div
							class="grid h-40 place-items-center rounded-md border border-dashed border-line bg-bone/60"
						>
							<div class="text-center">
								<p class="font-mono text-[10px] tracking-[0.16em] text-muted uppercase">
									No students yet
								</p>
								<p class="mt-1 text-xs text-muted">Enroll your first student on the right.</p>
							</div>
						</div>
					{/if}
				</div>
			</section>
		</Reveal>

		<div class="flex flex-col gap-8 lg:col-span-2">
			<Reveal index={1}>
				<section class="rounded-lg border border-line bg-surface p-6">
					<p class="font-mono text-[10px] tracking-[0.16em] text-muted uppercase">Administration</p>
					<h2 class="mt-3 font-serif text-2xl font-medium tracking-tight text-ink-strong">
						Enroll a student
					</h2>
					<p class="mt-2 text-sm text-muted">Register a new student with their course details.</p>

					<form onsubmit={submitEnroll} class="mt-6 space-y-5">
						<div>
							<label class="label" for="name">Full name</label>
							<input
								class="field"
								id="name"
								type="text"
								bind:value={enrollName}
								placeholder="e.g. Jonas Weber"
							/>
						</div>
						<div class="grid grid-cols-2 gap-4">
							<div>
								<label class="label" for="level">Course level</label>
								<select class="field field--select" id="level" bind:value={enrollLevel}>
									{#each LEVELS as lvl (lvl)}
										<option value={lvl}>{lvl} — {LEVEL_LABELS[lvl]}</option>
									{/each}
								</select>
							</div>
							<div>
								<label class="label" for="tokens">Tokens</label>
								<input
									class="field"
									id="tokens"
									type="number"
									min="0"
									step="10"
									bind:value={enrollTokens}
								/>
							</div>
						</div>
						<button class="btn-primary w-full" type="submit" disabled={!enrollName.trim()}>
							Enroll student
						</button>
					</form>

					{#if enrolledNote}
						<p class="mt-4 rounded-md bg-green-pale px-4 py-2.5 text-[13px] text-green-deep">
							{enrolledNote}
						</p>
					{/if}
				</section>
			</Reveal>

			<Reveal index={2}>
				<section class="flex h-full flex-col rounded-lg border border-line bg-surface p-6">
					<div class="flex items-center gap-1.5">
						<span class="h-3 w-3 rounded-full bg-[#e0e0de]"></span>
						<span class="h-3 w-3 rounded-full bg-[#e0e0de]"></span>
						<span class="h-3 w-3 rounded-full bg-[#e0e0de]"></span>
					</div>
					<p class="mt-6 font-mono text-[10px] tracking-[0.16em] text-muted uppercase">Ad space</p>
					<h2
						class="mt-3 font-serif text-2xl font-medium leading-tight tracking-tight text-ink-strong"
					>
						Your institute,<br />your message.
					</h2>
					<p class="mt-3 text-sm leading-relaxed text-muted">
						Showcase offers, schedules or news here – visible to every student at login.
					</p>
					<div class="mt-auto pt-6">
						<div
							class="grid h-24 place-items-center rounded-md border border-dashed border-line bg-bone/60"
						>
							<div class="text-center">
								<p class="font-mono text-[10px] tracking-[0.16em] text-muted uppercase">Ad area</p>
								<p class="mt-1 text-xs text-muted">Space for your ad</p>
							</div>
						</div>
					</div>
				</section>
			</Reveal>
		</div>
	</div>
</div>
