<script lang="ts">
	import { browser } from '$app/environment';

	const ChenilleCanvas = browser
		? import('$lib/components/chenille/ChenilleCanvas.svelte').then((module) => module.default)
		: new Promise<never>(() => {});
</script>

{#await ChenilleCanvas}
	<div class="px-3 py-6 sm:px-4 lg:px-5">
		<div class="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-600">
			Chargement du jeu...
		</div>
	</div>
{:then Component}
	<Component />
{/await}
