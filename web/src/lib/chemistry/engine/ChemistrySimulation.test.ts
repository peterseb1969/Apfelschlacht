import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChemistrySimulation } from './ChemistrySimulation';
import { getReactionById } from '../data/reactionLibrary';
import { seedRandom } from '../../test/seededRandom';

afterEach(() => vi.restoreAllMocks());

const N2O4 = 'N₂O₄';
const NO2 = 'NO₂';

const INITIAL_N2O4 = 30;

/** Inject N₂O₄ at 30 Hz (injection is paced in seconds), then continue at `hertz`. */
function run(hertz: number, ticks: number) {
	seedRandom(11);
	const sim = new ChemistrySimulation();
	sim.loadReaction(getReactionById('n2o4-no2')!);
	sim.running = true;
	sim.injectSpecies(N2O4, INITIAL_N2O4);
	for (let t = 0; t < 600; t++) sim.tick(1 / sim.hertz);
	expect(sim.getSpeciesCounts()[N2O4] + sim.getSpeciesCounts()[NO2]).toBeGreaterThan(0);
	sim.hertz = hertz;
	const history: number[] = [];
	for (let t = 0; t < ticks; t++) {
		sim.tick(1 / hertz);
		history.push(sim.getSpeciesCounts()[NO2]);
	}
	return { sim, history };
}

describe('ChemistrySimulation', () => {
	it('evolves identically per tick regardless of Hertz', () => {
		const base = run(30, 2000).history;
		expect(Math.max(...base)).toBeGreaterThan(0);
		expect(run(90, 2000).history).toEqual(base);
	});

	it('conserves nitrogen in N₂O₄ ⇌ 2 NO₂', () => {
		const { sim } = run(30, 3000);
		const c = sim.getSpeciesCounts();
		expect(2 * c[N2O4] + c[NO2]).toBe(2 * INITIAL_N2O4);
	});
});
