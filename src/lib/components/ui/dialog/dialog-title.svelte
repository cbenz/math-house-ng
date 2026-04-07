<script lang="ts">
	import { Dialog as DialogPrimitive } from 'bits-ui';
	import type { Snippet } from 'svelte';

	let {
		class: className = '',
		children,
		...restProps
	} = $props<{
		class?: string;
		children?: Snippet;
		[k: string]: unknown;
	}>();
</script>

<DialogPrimitive.Title
	class={`text-lg leading-none font-semibold text-slate-900 ${className}`}
	{...restProps}
>
	{@render children?.()}
</DialogPrimitive.Title>
