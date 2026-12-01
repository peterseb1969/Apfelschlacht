import { vi } from 'vitest';

/** Replace Math.random with a deterministic mulberry32 PRNG for the current test. */
export function seedRandom(seed: number): void {
	let a = seed >>> 0;
	vi.spyOn(Math, 'random').mockImplementation(() => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	});
}
