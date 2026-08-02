<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Reveal from '$lib/components/Reveal.svelte';
	import { master, loginMaster, initSession } from '$lib/app.svelte';

	let username = $state('');
	let password = $state('');

	onMount(async () => {
		await initSession();
		if (master.loggedIn) await goto(resolve('/admin'), { replaceState: true });
	});

	function back() {
		goto(resolve('/'));
	}

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (!username.trim()) return;
		await loginMaster(username.trim());
		await goto(resolve('/admin'));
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
			<p class="mt-6 font-mono text-[10px] tracking-[0.16em] text-muted uppercase">Staff sign-in</p>
			<h1 class="mt-3 font-serif text-3xl font-medium tracking-tight text-ink-strong">
				Welcome back.
			</h1>
			<p class="mt-2 text-sm text-muted">Sign in to manage your students and enrollments.</p>

			<form onsubmit={submit} class="mt-7 space-y-5">
				<div>
					<label class="label" for="username">Username</label>
					<input
						class="field"
						id="username"
						type="text"
						bind:value={username}
						autocomplete="username"
						placeholder="e.g. m.berger"
					/>
				</div>
				<div>
					<label class="label" for="password">Password</label>
					<input
						class="field"
						id="password"
						type="password"
						bind:value={password}
						autocomplete="current-password"
						placeholder="••••••"
					/>
				</div>
				<p class="rounded-md bg-bone px-4 py-2.5 text-xs text-muted">
					Use your atbots staff account to sign in.
				</p>
				<button class="btn-primary w-full" type="submit" disabled={!username.trim()}>Sign in</button
				>
			</form>
		</section>
	</Reveal>
</div>
