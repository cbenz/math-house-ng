<script lang="ts">
	let {
		selected,
		onSelect
	}: {
		selected: number;
		onSelect: (value: number) => void;
	} = $props();

	const values = Array.from({ length: 11 }, (_, i) => i);
</script>

<div class="flex flex-col gap-2">
	<p class="text-xs font-semibold tracking-wide text-slate-500 uppercase">Nombre (0 a 10)</p>
	<div class="grid grid-cols-6 gap-2 sm:grid-cols-11">
		{#each values as value (value)}
			<button
				type="button"
				class={[
					'flex h-10 w-full items-center justify-center rounded-lg border text-center text-sm leading-none font-bold transition active:scale-[0.98] sm:h-11',
					selected === value
						? 'border-indigo-600 bg-indigo-100 text-indigo-900'
						: 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
				]}
				onclick={() => onSelect(value)}
			>
				{value}
			</button>
		{/each}
	</div>
</div>
