<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Reveal from '$lib/components/Reveal.svelte';
	import { master, session, findStudent, initSession } from '$lib/app.svelte';

	onMount(async () => {
		await initSession();
		if (master.loggedIn) {
			await goto(resolve('/admin'), { replaceState: true });
		} else if (session.studentId && findStudent(session.studentId)) {
			await goto(resolve('/dashboard'), { replaceState: true });
		}
	});

	function go(path: '/' | '/teacher' | '/student') {
		goto(resolve(path));
	}
</script>

<div class="mx-auto flex min-h-screen max-w-4xl flex-col justify-center px-9 py-12">
	<Reveal>
		<div class="flex items-center justify-between">
			<span
				class="grid h-9 w-9 place-items-center rounded-md bg-ink-strong font-serif text-sm text-white"
				>ab</span
			>
			<span class="font-mono text-[10px] tracking-[0.16em] text-muted uppercase"
				>atbots german institute</span
			>
		</div>
	</Reveal>

	<Reveal index={1}>
		<h1
			class="mt-14 max-w-2xl font-serif text-6xl leading-[1.05] font-medium tracking-[-0.02em] text-ink-strong"
		>
			Learn German by speaking it.
		</h1>
		<p class="mt-5 max-w-xl text-[15px] leading-relaxed text-muted">
			Guided speaking practice matched to your course level.
		</p>
	</Reveal>

	<Reveal index={2}>
		<div class="mt-12 grid gap-4 md:grid-cols-2">
			<button
				onclick={() => go('/teacher')}
				class="group flex flex-col items-start rounded-lg border border-line bg-surface p-7 text-left transition hover:border-ink/20 hover:shadow-lift"
			>
				<span class="font-mono text-[10px] tracking-[0.16em] text-muted uppercase">Teacher</span>
				<span class="mt-3 font-serif text-2xl font-medium tracking-tight text-ink-strong"
					>Manage students</span
				>
				<span class="mt-2 text-sm leading-relaxed text-muted"
					>Enroll students, manage credits, and open practice sessions.</span
				>
			</button>
			<button
				onclick={() => go('/student')}
				class="group flex flex-col items-start rounded-lg border border-ink-strong bg-ink-strong p-7 text-left transition hover:bg-[#333333]"
			>
				<span class="font-mono text-[10px] tracking-[0.16em] text-white/60 uppercase">Student</span>
				<span class="mt-3 font-serif text-2xl font-medium tracking-tight text-white"
					>Start practicing</span
				>
				<span class="mt-2 text-sm leading-relaxed text-white/70"
					>Enter your student code and start speaking.</span
				>
			</button>
		</div>
	</Reveal>
</div>
