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

<DialogPrimitive.Description class={`text-sm text-slate-600 ${className}`} {...restProps}>
	{@render children?.()}
</DialogPrimitive.Description>
