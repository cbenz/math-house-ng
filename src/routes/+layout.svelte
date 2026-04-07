<script lang="ts">
	import './layout.css';
	import favicon from '$lib/assets/favicon.svg';

	let { children } = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>Math House</title>
</svelte:head>

<div class="flex h-svh flex-col overflow-hidden bg-slate-50 text-slate-900">
	<header class="shrink-0 border-b border-slate-200 bg-white/90 backdrop-blur">
		<div class="flex w-full items-center justify-between px-3 py-3 sm:px-4 lg:px-5">
			<a href="/" class="text-xl font-black tracking-tight text-emerald-700">Math House</a>
			<nav class="flex items-center gap-2 text-sm font-semibold">
				<a href="/" class="rounded-lg px-3 py-2 text-slate-700 hover:bg-slate-100">Accueil</a>
				<a href="/chenille" class="rounded-lg px-3 py-2 text-slate-700 hover:bg-slate-100">
					Dessinons une chenille
				</a>
				<a href="/chaussures" class="rounded-lg px-3 py-2 text-slate-700 hover:bg-slate-100">
					Chaussures
				</a>
				<a href="/voix-test" class="rounded-lg px-3 py-2 text-slate-700 hover:bg-slate-100">
					Voix test
				</a>
			</nav>
		</div>
	</header>

	<main class="min-h-0 w-full flex-1 overflow-auto">
		{@render children()}
	</main>
</div>
