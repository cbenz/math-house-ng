<script lang="ts">
	import type { Snippet } from 'svelte';

	let { class: className = '', children } = $props<{ class?: string; children?: Snippet }>();
</script>

<div class={`flex flex-col space-y-1.5 text-center sm:text-left ${className}`}>
	{@render children?.()}
</div>
