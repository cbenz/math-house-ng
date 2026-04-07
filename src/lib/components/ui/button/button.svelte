<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { buttonVariants, type ButtonSize, type ButtonVariant } from './variants';

	let {
		variant = 'default',
		size = 'default',
		class: className = '',
		children,
		...restProps
	} = $props<
		HTMLButtonAttributes & {
			variant?: ButtonVariant;
			size?: ButtonSize;
			children?: Snippet;
		}
	>();
</script>

<button class={buttonVariants({ variant, size, className })} {...restProps}>
	{@render children?.()}
</button>
