<script lang="ts">
	import { onMount } from 'svelte';

	type Preset = {
		label: string;
		text: string;
	};

	const presets: Preset[] = [
		{ label: 'Rire de sorciere 1', text: 'Mouhahaha !' },
		{ label: 'Rire de sorciere 2', text: 'Ha ha ha ha ! Je suis une sorciere !' },
		{ label: 'Rire de sorciere 3', text: 'Hinhinhin, quelle drole de chenille !' },
		{ label: 'Voix douce', text: 'Bonjour petite chenille, on joue ensemble ?' },
		{ label: 'Voix energique', text: 'Super ! Clique encore pour ajouter des yeux !' }
	];

	let text = $state(presets[0]?.text ?? '');
	let selectedPreset = $state(0);
	let voices = $state<SpeechSynthesisVoice[]>([]);
	let selectedVoiceURI = $state('');
	let rate = $state(0.9);
	let pitch = $state(1.2);
	let volume = $state(1);
	let isSpeaking = $state(false);
	let copyStatus = $state('');

	let selectedVoice = $derived(voices.find((voice) => voice.voiceURI === selectedVoiceURI));

	function sortVoices(all: SpeechSynthesisVoice[]): SpeechSynthesisVoice[] {
		return [...all].sort((a, b) => {
			const aFr = a.lang.toLowerCase().startsWith('fr') ? 0 : 1;
			const bFr = b.lang.toLowerCase().startsWith('fr') ? 0 : 1;
			if (aFr !== bFr) return aFr - bFr;
			return a.name.localeCompare(b.name);
		});
	}

	function loadVoices(): void {
		if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
		const loaded = sortVoices(window.speechSynthesis.getVoices());
		voices = loaded;
		if (!selectedVoiceURI && loaded.length > 0) {
			const preferred =
				loaded.find((voice) => voice.lang.toLowerCase().startsWith('fr')) ?? loaded[0];
			if (preferred) selectedVoiceURI = preferred.voiceURI;
		}
	}

	function choosePreset(index: number): void {
		selectedPreset = index;
		text = presets[index]?.text ?? text;
	}

	function stopSpeaking(): void {
		if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
		window.speechSynthesis.cancel();
		isSpeaking = false;
	}

	function speak(): void {
		if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
		const trimmed = text.trim();
		if (!trimmed) return;

		window.speechSynthesis.cancel();
		const utterance = new SpeechSynthesisUtterance(trimmed);
		utterance.rate = rate;
		utterance.pitch = pitch;
		utterance.volume = volume;
		if (selectedVoice) {
			utterance.voice = selectedVoice;
			utterance.lang = selectedVoice.lang;
		} else {
			utterance.lang = 'fr-FR';
		}

		utterance.onstart = () => {
			isSpeaking = true;
		};
		utterance.onend = () => {
			isSpeaking = false;
		};
		utterance.onerror = () => {
			isSpeaking = false;
		};

		window.speechSynthesis.speak(utterance);
	}

	async function copySettings(): Promise<void> {
		const payload = {
			text,
			voiceURI: selectedVoiceURI,
			voiceName: selectedVoice?.name ?? '',
			lang: selectedVoice?.lang ?? 'fr-FR',
			rate,
			pitch,
			volume
		};

		const serialized = `export const HEAD_LAUGH_SPEAK_SETTINGS: HeadLaughSpeakSettings = ${JSON.stringify(
			{
				text: payload.text,
				voiceURI: payload.voiceURI || undefined,
				lang: payload.lang,
				rate: payload.rate,
				pitch: payload.pitch,
				volume: payload.volume
			},
			null,
			2
		)};`;

		try {
			if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
				await navigator.clipboard.writeText(serialized);
			} else if (typeof document !== 'undefined') {
				const temp = document.createElement('textarea');
				temp.value = serialized;
				document.body.appendChild(temp);
				temp.select();
				document.execCommand('copy');
				document.body.removeChild(temp);
			}
			copyStatus = 'Snippet copie. Colle-le dans src/lib/games/chenille/speech-settings.ts';
		} catch (error) {
			console.error('[voix-test] Failed to copy speech settings snippet:', error);
			copyStatus = 'Impossible de copier automatiquement.';
		}
	}

	onMount(() => {
		loadVoices();
		if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
		window.speechSynthesis.onvoiceschanged = loadVoices;
		return () => {
			window.speechSynthesis.onvoiceschanged = null;
			window.speechSynthesis.cancel();
		};
	});
</script>

<section class="grid gap-4 px-3 py-6 sm:px-4 lg:grid-cols-[360px_1fr] lg:px-5">
	<aside class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
		<h1 class="text-xl font-black text-slate-900">Explorateur de synthese vocale</h1>
		<p class="mt-1 text-sm text-slate-600">
			Teste des textes, change la voix, puis garde celui que tu preferes.
		</p>

		<p class="mt-4 text-xs font-semibold tracking-wide text-slate-500 uppercase">Presets</p>
		<div class="mt-2 space-y-2">
			{#each presets as preset, index (preset.label)}
				<button
					type="button"
					onclick={() => choosePreset(index)}
					class={[
						'w-full rounded-xl border px-3 py-2 text-left text-sm font-semibold transition',
						selectedPreset === index
							? 'border-emerald-500 bg-emerald-50 text-emerald-900'
							: 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
					]}
				>
					{preset.label}
				</button>
			{/each}
		</div>
	</aside>

	<div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
		<label
			class="block text-xs font-semibold tracking-wide text-slate-500 uppercase"
			for="tts-text"
		>
			Texte a prononcer
		</label>
		<textarea
			id="tts-text"
			bind:value={text}
			rows="5"
			class="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800 ring-emerald-500 outline-none focus:ring"
		></textarea>

		<div class="mt-4 grid gap-4 md:grid-cols-2">
			<div>
				<label
					class="block text-xs font-semibold tracking-wide text-slate-500 uppercase"
					for="voice-select"
				>
					Voix
				</label>
				<select
					id="voice-select"
					bind:value={selectedVoiceURI}
					class="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
				>
					{#if voices.length === 0}
						<option value="">Aucune voix detectee</option>
					{:else}
						{#each voices as voice (voice.voiceURI)}
							<option value={voice.voiceURI}>{voice.name} ({voice.lang})</option>
						{/each}
					{/if}
				</select>
			</div>

			<div class="grid grid-cols-3 gap-2">
				<div>
					<label
						class="block text-xs font-semibold tracking-wide text-slate-500 uppercase"
						for="rate">Vitesse</label
					>
					<input
						id="rate"
						type="number"
						min="0.5"
						max="2"
						step="0.1"
						bind:value={rate}
						class="mt-2 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm"
					/>
				</div>
				<div>
					<label
						class="block text-xs font-semibold tracking-wide text-slate-500 uppercase"
						for="pitch">Tonalite</label
					>
					<input
						id="pitch"
						type="number"
						min="0"
						max="2"
						step="0.1"
						bind:value={pitch}
						class="mt-2 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm"
					/>
				</div>
				<div>
					<label
						class="block text-xs font-semibold tracking-wide text-slate-500 uppercase"
						for="volume">Volume</label
					>
					<input
						id="volume"
						type="number"
						min="0"
						max="1"
						step="0.1"
						bind:value={volume}
						class="mt-2 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm"
					/>
				</div>
			</div>
		</div>

		<div class="mt-5 flex flex-wrap gap-2">
			<button
				type="button"
				onclick={speak}
				class="rounded-xl border border-emerald-700 bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700"
				>Ecouter</button
			>
			<button
				type="button"
				onclick={stopSpeaking}
				class="rounded-xl border border-slate-400 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
				>Arreter</button
			>
			<button
				type="button"
				onclick={copySettings}
				class="rounded-xl border border-sky-400 bg-white px-4 py-2 text-sm font-semibold text-sky-700 hover:bg-sky-50"
				>Copier snippet de constante</button
			>
			{#if isSpeaking}
				<p class="self-center text-sm font-semibold text-emerald-700">Lecture en cours...</p>
			{/if}
			{#if copyStatus}
				<p class="self-center text-sm font-semibold text-sky-700">{copyStatus}</p>
			{/if}
		</div>
	</div>
</section>
