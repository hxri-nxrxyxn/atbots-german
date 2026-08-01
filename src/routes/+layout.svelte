<script lang="ts">
	import '../app.css';
	import favicon from '$lib/assets/favicon.svg';

	let { children } = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<div
	class="pointer-events-none fixed inset-0 -z-10"
	style="background: radial-gradient(55% 45% at 18% -5%, rgb(247 246 243 / 0.85), transparent 70%), radial-gradient(45% 40% at 95% 105%, rgb(235 240 246 / 0.8), transparent 70%);"
	aria-hidden="true"
></div>

{@render children()}
