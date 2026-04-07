<script lang="ts">
	import type { ElementType } from '$lib/games/chenille/types';

	type PaletteItem = {
		id: ElementType;
		label: string;
	};

	let {
		items,
		active,
		onSelect
	}: {
		items: readonly PaletteItem[];
		active: ElementType;
		onSelect: (value: ElementType) => void;
	} = $props();
</script>

<div class="flex flex-col gap-2">
	<p class="text-xs font-semibold tracking-wide text-slate-500 uppercase">Elements</p>
	<div class="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2">
		{#each items as item (item.id)}
			<button
				type="button"
				class={[
					'rounded-xl border px-3 py-3 text-sm font-semibold transition active:scale-[0.98]',
					active === item.id
						? 'border-emerald-600 bg-emerald-100 text-emerald-900'
						: 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
				]}
				onclick={() => onSelect(item.id)}
			>
				{item.label}
			</button>
		{/each}
	</div>
</div>
