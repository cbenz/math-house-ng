export type HeadLaughSpeakSettings = {
	text: string;
	voiceURI?: string;
	voiceName?: string;
	lang?: string;
	rate: number;
	pitch: number;
	volume: number;
};

// Colle ici les valeurs generees depuis /voix-test
export const HEAD_LAUGH_SPEAK_SETTINGS: HeadLaughSpeakSettings = {
	text: 'ah, ah, ah !',
	voiceURI: 'Google français',
	voiceName: 'Google français',
	lang: 'fr-FR',
	rate: 1.3,
	pitch: 1.5,
	volume: 1
};
