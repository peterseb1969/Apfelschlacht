import { describe, expect, it } from 'vitest';
import { addLight, bandOf, colorName, complement, filterLight, lampMix, subtractivePath, wavelengthColor, DYES, WHITE, type Bands } from './light';
import { QUIZ, answerOf } from './quiz';

const R: Bands = [1, 0, 0], G: Bands = [0, 1, 0], B: Bands = [0, 0, 1];
const dye = (id: 'c' | 'm' | 'y') => DYES.find((d) => d.id === id)!.pass;

describe('additive mixing (light)', () => {
	it('gives the textbook colours', () => {
		expect(colorName(addLight(R, G))).toBe('Gelb');
		expect(colorName(addLight(G, B))).toBe('Cyan');
		expect(colorName(addLight(R, B))).toBe('Magenta');
		expect(colorName(addLight(R, G, B))).toBe('Weiss');
	});

	it('dimmer lamps give other colours: full red + half green is orange', () => {
		expect(colorName(lampMix({ r: 1, g: 0.5, b: 1 }, ['r', 'g']))).toBe('Orange');
	});
});

describe('subtractive mixing (dyes, filters)', () => {
	it('gives the textbook colours', () => {
		expect(colorName(filterLight(WHITE, dye('c'), dye('y')))).toBe('Grün');
		expect(colorName(filterLight(WHITE, dye('m'), dye('y')))).toBe('Rot');
		expect(colorName(filterLight(WHITE, dye('c'), dye('m')))).toBe('Blau');
		expect(colorName(filterLight(WHITE, dye('c'), dye('m'), dye('y')))).toBe('Schwarz');
	});

	it('each dye absorbs exactly its complementary colour', () => {
		expect(complement(dye('c'))).toEqual(R);
		expect(complement(dye('m'))).toEqual(G);
		expect(complement(dye('y'))).toEqual(B);
	});

	it('a leaf looks green in white light and black in red light', () => {
		const none = { c: false, m: false, y: false };
		expect(colorName(subtractivePath({ source: 'white', dyes: none, object: 'leaf' }).eye)).toBe('Grün');
		expect(colorName(subtractivePath({ source: 'red', dyes: none, object: 'leaf' }).eye)).toBe('Schwarz');
	});
});

describe('spectrum', () => {
	it('red is long, violet short wavelength, and the bands cover the visible range', () => {
		expect(bandOf(650)).toBe(0);
		expect(bandOf(530)).toBe(1);
		expect(bandOf(420)).toBe(2);
		const red = wavelengthColor(650), violet = wavelengthColor(410);
		expect(red[0]).toBeGreaterThan(red[2]);
		expect(violet[2]).toBeGreaterThan(violet[1]);
	});
});

describe('quiz', () => {
	it('every answer is one of the offered choices', () => {
		for (const q of QUIZ) expect(q.choices).toContain(answerOf(q));
	});
});
