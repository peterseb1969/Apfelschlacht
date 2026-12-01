import { afterEach, describe, expect, it, vi } from 'vitest';
import { Simulation } from './Simulation';
import { Algorithm } from './constants';
import { seedRandom } from '../test/seededRandom';

afterEach(() => vi.restoreAllMocks());

function totalApples(sim: Simulation): number {
	const players = [sim.oldMan, sim.youngBoy];
	return players.reduce((n, p) => n + p.myApples.length + p.objsInMotion.length, 0);
}

describe.each([Algorithm.NearestApple, Algorithm.Random, Algorithm.SpontaneousCombustion])('Apfelschlacht (%s)', (algo) => {
	it('never creates or loses apples', () => {
		seedRandom(5);
		const sim = new Simulation();
		sim.setAlgorithm(algo);
		sim.running = true;
		const n = sim.appleCount;
		for (let t = 0; t < 5000; t++) {
			sim.tick(1 / sim.hertz);
			if (t % 500 === 0) expect(totalApples(sim)).toBe(n);
		}
		expect(totalApples(sim)).toBe(n);
		// apples actually crossed the fence
		expect(sim.oldMan.myApples.length + sim.youngBoy.objsInMotion.length).toBeGreaterThan(0);
	});
});
