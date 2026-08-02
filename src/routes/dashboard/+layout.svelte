<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Header from '$lib/components/Header.svelte';
	import { findStudent, session, logoutStudent, initSession } from '$lib/app.svelte';

	let { children } = $props();

	const activeStudent = $derived(findStudent(session.studentId));

	onMount(async () => {
		await initSession();
		if (!session.studentId || !activeStudent) {
			logoutStudent();
			await goto(resolve('/student'), { replaceState: true });
		}
	});

	async function logout() {
		logoutStudent();
		await goto(resolve('/student'));
	}
</script>

<div class="flex h-screen flex-col">
	<Header
		title="atbots german institute"
		tokens={activeStudent?.tokens ?? null}
		userName={activeStudent?.name ?? ''}
		onlogout={logout}
	/>
	<main class="min-w-0 flex-1 overflow-y-auto">
		{@render children()}
	</main>
</div>
