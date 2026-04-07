import type { ElementType } from './types';
import { HEAD_LAUGH_SPEAK_SETTINGS, type HeadLaughSpeakSettings } from './speech-settings';

const ELEMENT_WORDS: Record<ElementType, string> = {
	tache: 'tache',
	oeil: 'oeil',
	antenne: 'antenne',
	pied: 'pied'
};

const ELEMENT_PHRASE_WORDS: Record<ElementType, { singular: string; plural: string }> = {
	tache: { singular: 'tache', plural: 'taches' },
	oeil: { singular: 'oeil', plural: 'yeux' },
	antenne: { singular: 'antenne', plural: 'antennes' },
	pied: { singular: 'pied', plural: 'pieds' }
};

const NUMBER_WORDS = [
	'zero',
	'un',
	'deux',
	'trois',
	'quatre',
	'cinq',
	'six',
	'sept',
	'huit',
	'neuf',
	'dix'
];

const MARBLE_ROLL_MP3_FILE = '/sounds/roll-eye.mp3';
const ANTENNA_BOING_MP3_FILE = '/sounds/boing.mp3';
const BODY_SLIDE_UP_MP3_FILE = '/sounds/slide-up.mp3';
const BODY_SLIDE_DOWN_MP3_FILE = '/sounds/slide-down.mp3';
const BLOB_MP3_FILE = '/sounds/blop.mp3';
const FX_VOLUME = 0.9;

let currentBodySlideAudio: HTMLAudioElement | null = null;

function buildFrenchUtterance(text: string): SpeechSynthesisUtterance {
	const utterance = new SpeechSynthesisUtterance(text);
	utterance.lang = 'fr-FR';
	utterance.rate = 0.92;
	utterance.pitch = 1.02;
	return utterance;
}

function stopCurrentBodySlideAudio(): void {
	if (!currentBodySlideAudio) return;
	currentBodySlideAudio.pause();
	currentBodySlideAudio.currentTime = 0;
	currentBodySlideAudio = null;
}

function playExclusiveBodySlide(src: string): void {
	if (typeof window === 'undefined') return;
	try {
		stopCurrentBodySlideAudio();
		const audio = new Audio(src);
		audio.volume = FX_VOLUME;
		audio.preload = 'auto';
		currentBodySlideAudio = audio;
		audio.onended = () => {
			if (currentBodySlideAudio === audio) {
				currentBodySlideAudio = null;
			}
		};
		audio.play().catch((error) => {
			console.error('[chenille] Failed to play body slide audio:', error);
			if (currentBodySlideAudio === audio) {
				currentBodySlideAudio = null;
			}
		});
	} catch (error) {
		console.error('[chenille] Audio API unavailable for body slide audio:', error);
	}
}

function speak(text: string): void {
	if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
	window.speechSynthesis.cancel();
	const utterance = buildFrenchUtterance(text);
	window.speechSynthesis.speak(utterance);
}

export function speakTextWithInteractionFallback(text: string): void {
	if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

	let hasStarted = false;
	let hasCleanedUp = false;

	const onFirstInteraction = () => {
		if (hasStarted) return;
		speak(text);
		cleanup();
	};

	const cleanup = () => {
		if (hasCleanedUp) return;
		hasCleanedUp = true;
		window.removeEventListener('pointerdown', onFirstInteraction, true);
		window.removeEventListener('keydown', onFirstInteraction, true);
	};

	window.addEventListener('pointerdown', onFirstInteraction, { capture: true });
	window.addEventListener('keydown', onFirstInteraction, { capture: true });

	window.speechSynthesis.cancel();
	const utterance = buildFrenchUtterance(text);
	utterance.onstart = () => {
		hasStarted = true;
		cleanup();
	};
	utterance.onerror = () => {
		// Keep fallback listeners alive for first interaction retry.
	};
	window.speechSynthesis.speak(utterance);
}

function speakMany(texts: string[]): void {
	if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
	if (!texts.length) return;
	window.speechSynthesis.cancel();
	for (const text of texts) {
		const utterance = buildFrenchUtterance(text);
		window.speechSynthesis.speak(utterance);
	}
}

function countPhrase(value: number, element: ElementType): string {
	const safe = Math.max(0, Math.min(10, value));
	const numberWord = NUMBER_WORDS[safe];
	const words = ELEMENT_PHRASE_WORDS[element];
	const noun = safe === 1 ? words.singular : words.plural;
	return `${numberWord} ${noun}`;
}

function witchLaughFallback(): void {
	if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
	window.speechSynthesis.cancel();
	const utterance = new SpeechSynthesisUtterance('Mouhahaha !');
	utterance.lang = 'fr-FR';
	utterance.rate = 0.86;
	utterance.pitch = 1.35;
	window.speechSynthesis.speak(utterance);
}

function speakWithSettings(settings: HeadLaughSpeakSettings): void {
	if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
	window.speechSynthesis.cancel();
	const utterance = new SpeechSynthesisUtterance(settings.text);
	utterance.rate = settings.rate;
	utterance.pitch = settings.pitch;
	utterance.volume = settings.volume;
	utterance.lang = settings.lang ?? 'fr-FR';

	const voices = window.speechSynthesis.getVoices();
	const voice =
		(settings.voiceURI
			? voices.find(
					(item) => item.voiceURI === settings.voiceURI || item.name === settings.voiceURI
				)
			: undefined) ??
		(settings.voiceName ? voices.find((item) => item.name === settings.voiceName) : undefined);

	if (voice) {
		utterance.voice = voice;
		utterance.lang = voice.lang;
	}

	window.speechSynthesis.speak(utterance);
}

export function speakElement(element: ElementType): void {
	speak(ELEMENT_WORDS[element]);
}

export function speakText(text: string): void {
	speak(text);
}

export function speakNumber(value: number): void {
	const safe = Math.max(0, Math.min(10, value));
	speak(NUMBER_WORDS[safe]);
}

export function speakElementThenCount(element: ElementType, value: number): void {
	speakMany([ELEMENT_WORDS[element], countPhrase(value, element)]);
}

export function speakNumberThenCount(element: ElementType, value: number): void {
	const safe = Math.max(0, Math.min(10, value));
	speakMany([NUMBER_WORDS[safe], countPhrase(safe, element)]);
}

export function playHeadLaugh(): void {
	if (typeof window === 'undefined') return;
	if (HEAD_LAUGH_SPEAK_SETTINGS.text.trim()) {
		speakWithSettings(HEAD_LAUGH_SPEAK_SETTINGS);
		return;
	}

	const audio = new Audio('/sounds/rire-sorciere.mp3');
	audio.volume = 0.95;
	audio.play().catch((error) => {
		console.error('[chenille] Failed to play head laugh audio:', error);
		witchLaughFallback();
	});
}

export function playMarbleRoll(): void {
	if (typeof window === 'undefined') return;
	try {
		const audio = new Audio(MARBLE_ROLL_MP3_FILE);
		audio.volume = FX_VOLUME;
		audio.preload = 'auto';
		audio.play().catch((error) => {
			console.error('[chenille] Failed to play marble roll audio:', error);
		});
	} catch (error) {
		console.error('[chenille] Audio API unavailable for marble roll:', error);
	}
}

export function playAntennaBoing(): void {
	if (typeof window === 'undefined') return;
	try {
		const audio = new Audio(ANTENNA_BOING_MP3_FILE);
		audio.volume = FX_VOLUME;
		audio.preload = 'auto';
		audio.play().catch((error) => {
			console.error('[chenille] Failed to play antenna boing audio:', error);
		});
	} catch (error) {
		console.error('[chenille] Audio API unavailable for antenna boing:', error);
	}
}

export function playBodySlideUp(): void {
	playExclusiveBodySlide(BODY_SLIDE_UP_MP3_FILE);
}

export function playBodySlideDown(): void {
	playExclusiveBodySlide(BODY_SLIDE_DOWN_MP3_FILE);
}

export function playBlob(): void {
	if (typeof window === 'undefined') return;
	try {
		const audio = new Audio(BLOB_MP3_FILE);
		audio.volume = FX_VOLUME;
		audio.preload = 'auto';
		audio.play().catch((error) => {
			console.error('[chenille] Failed to play blob audio:', error);
		});
	} catch (error) {
		console.error('[chenille] Audio API unavailable for blob:', error);
	}
}
