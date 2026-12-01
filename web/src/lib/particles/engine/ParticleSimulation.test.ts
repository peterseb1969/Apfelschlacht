import { afterEach, describe, expect, it, vi } from 'vitest';
import { ParticleSimulation } from './ParticleSimulation';
import { seedRandom } from '../../test/seededRandom';

afterEach(() => vi.restoreAllMocks());

function kineticEnergy(sim: ParticleSimulation): number {
	return sim.getState().particles.reduce((e, p) => e + 0.5 * p.mass * (p.vx * p.vx + p.vy * p.vy), 0);
}

function countHistory(hertz: number, ticks: number): number[] {
	seedRandom(42);
	const sim = new ParticleSimulation();
	sim.hertz = hertz;
	sim.setup();
	sim.running = true;
	const history: number[] = [];
	for (let t = 0; t < ticks; t++) {
		sim.tick(1 / hertz);
		history.push(sim.getState().countC);
	}
	return history;
}

describe('ParticleSimulation', () => {
	it('evolves identically per tick regardless of Hertz (equilibrium is Hertz-independent)', () => {
		const base = countHistory(30, 3000);
		expect(Math.max(...base)).toBeGreaterThan(0); // complexes actually form and decay
		expect(countHistory(60, 3000)).toEqual(base);
		expect(countHistory(120, 3000)).toEqual(base);
	});

	it('conserves kinetic energy when only elastic collisions occur', () => {
		seedRandom(7);
		const sim = new ParticleSimulation();
		sim.countY = 0; // no X+Y reactions
		sim.countZ = 150;
		sim.setup();
		sim.running = true;
		const before = kineticEnergy(sim);
		for (let t = 0; t < 2000; t++) sim.tick(1 / sim.hertz);
		expect(kineticEnergy(sim)).toBeCloseTo(before, 6);
	});

	it('conserves the number of X, Y and Z units through complex formation and decay', () => {
		seedRandom(3);
		const sim = new ParticleSimulation();
		sim.setup();
		sim.running = true;
		const s0 = sim.getState();
		for (let t = 0; t < 3000; t++) sim.tick(1 / sim.hertz);
		const s = sim.getState();
		expect(s.countX + s.countC + s.countS).toBe(s0.countX);
		expect(s.countY + s.countC + s.countS).toBe(s0.countY);
		expect(s.countZ + s.countS).toBe(s0.countZ);
	});
});
