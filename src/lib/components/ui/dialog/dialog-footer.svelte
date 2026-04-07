<script lang="ts">
	import type { Snippet } from 'svelte';

	let { class: className = '', children } = $props<{ class?: string; children?: Snippet }>();
</script>

<div class={`flex flex-col-reverse gap-2 sm:flex-row sm:justify-end ${className}`}>
	{@render children?.()}
</div>
