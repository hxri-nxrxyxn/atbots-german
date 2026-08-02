<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Reveal from '$lib/components/Reveal.svelte';
	import { master, session, findStudent, loginStudentByCode, initSession } from '$lib/app.svelte';

	let code = $state('');
	let error = $state('');

	onMount(async () => {
		await initSession();
		if (session.studentId && findStudent(session.studentId)) {
			await goto(resolve('/dashboard'), { replaceState: true });
		} else if (master.loggedIn) {
			await goto(resolve('/admin'), { replaceState: true });
		}
	});

	function back() {
		goto(resolve('/'));
	}

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		const student = await loginStudentByCode(code);
		if (!student) {
			error = "We couldn't find that code. Check it with your teacher and try again.";
			return;
		}
		error = '';
		await goto(resolve('/dashboard'));
	}
</script>

<div class="mx-auto flex min-h-screen max-w-md flex-col justify-center px-9 py-12">
	<Reveal>
		<button
			onclick={back}
			class="mb-8 inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.16em] text-muted uppercase transition hover:text-ink"
		>
			<svg
				viewBox="0 0 24 24"
				width="14"
				height="14"
				fill="none"
				stroke="currentColor"
				stroke-width="1.75"
				stroke-linecap="round"
				stroke-linejoin="round"
			>
				<polyline points="15 18 9 12 15 6" />
			</svg>
			Back
		</button>

		<section class="rounded-lg border border-line bg-surface p-8">
			<div class="flex items-center gap-3">
				<span
					class="grid h-8 w-8 place-items-center rounded-md bg-ink-strong font-serif text-xs text-white"
					>ab</span
				>
				<span class="text-[15px] font-semibold tracking-tight text-ink-strong"
					>atbots german institute</span
				>
			</div>
			<p class="mt-6 font-mono text-[10px] tracking-[0.16em] text-muted uppercase">
				Student sign-in
			</p>
			<h1 class="mt-3 font-serif text-3xl font-medium tracking-tight text-ink-strong">
				Ready to practice?
			</h1>
			<p class="mt-2 text-sm text-muted">Enter your student code to continue.</p>

			<form onsubmit={submit} class="mt-7 space-y-5">
				<div>
					<label class="label" for="code">Student code</label>
					<input
						class="field !font-mono !tracking-[0.3em] !text-center"
						id="code"
						type="text"
						inputmode="numeric"
						autocomplete="one-time-code"
						maxlength="4"
						bind:value={code}
						placeholder="••••"
					/>
				</div>
				{#if error}
					<p class="rounded-md bg-red-50 px-4 py-2.5 text-[13px] text-red-700">{error}</p>
				{/if}
				<button class="btn-primary w-full" type="submit" disabled={code.trim().length !== 4}>
					Start practicing
				</button>
			</form>

			<p class="mt-6 border-t border-line pt-4 text-center">
				<a
					class="font-mono text-[10px] tracking-[0.14em] text-muted uppercase transition hover:text-ink"
					href={resolve('/teacher')}
				>
					Staff sign-in
				</a>
			</p>
		</section>
	</Reveal>
</div>
