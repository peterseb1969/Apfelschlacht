import { derived, writable } from 'svelte/store';
import type { Lamp, SubtractiveSetup } from './light';
import { QUIZ } from './quiz';

export interface AdditiveState {
	on: Record<Lamp['id'], boolean>;
	level: Record<Lamp['id'], number>;
}

export const additive = writable<AdditiveState>({
	on: { r: true, g: true, b: true },
	level: { r: 1, g: 1, b: 1 }
});

export const subtractive = writable<SubtractiveSetup>({
	source: 'white',
	dyes: { c: false, m: false, y: false },
	object: 'leaf'
});

/** Draw beams as the colours of the spectrum they contain instead of their mixed colour. */
export const showSpectrum = writable(false);

export interface QuizState {
	active: boolean;
	index: number;
	/** The chosen answer, null while the question is open. */
	choice: string | null;
	correct: number;
	answered: number;
}

export const quiz = writable<QuizState>({ active: false, index: 0, choice: null, correct: 0, answered: 0 });

/** While a quiz question is open, the side it asks about hides its result. */
export const hidden = derived(quiz, (q) => {
	const open = q.active && q.choice === null;
	const side = QUIZ[q.index]?.side;
	return { additive: open && side === 'additive', subtractive: open && side === 'subtractive' };
});

/** Set up the scene that a quiz question asks about. */
export function applyQuestion(index: number): void {
	const q = QUIZ[index];
	if (q.additive) {
		const on = { r: q.additive.includes('r'), g: q.additive.includes('g'), b: q.additive.includes('b') };
		additive.set({ on, level: { r: 1, g: 1, b: 1 } });
	}
	if (q.subtractive) subtractive.set({ ...q.subtractive, dyes: { ...q.subtractive.dyes } });
}
