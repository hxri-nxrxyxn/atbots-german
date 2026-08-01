<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		children: Snippet;
		index?: number;
		class?: string;
	}

	let { children, index = 0, class: className = '' }: Props = $props();
	let visible = $state(false);

	function reveal(node: HTMLElement) {
		const io = new IntersectionObserver(
			([entry]) => {
				if (entry.isIntersecting) {
					visible = true;
					io.disconnect();
				}
			},
			{ threshold: 0.12 }
		);

		io.observe(node);

		return () => io.disconnect();
	}
</script>

<div
	{@attach reveal}
	class={className}
	style={`opacity:${visible ? 1 : 0};transform:${visible ? 'none' : 'translateY(12px)'};transition:opacity 600ms cubic-bezier(0.16,1,0.3,1),transform 600ms cubic-bezier(0.16,1,0.3,1);transition-delay:${index * 80}ms`}
>
	{@render children()}
</div>
