import { afterEach, describe, expect, it, vi } from 'vitest';
import { PhaseSimulation, KELVIN_PER_UNIT, MAX_HEAT_PER_PARTICLE, N_PARTICLES, type Substance } from './PhaseSimulation';
import { seedRandom } from '../../test/seededRandom';

afterEach(() => vi.restoreAllMocks());

function make(substance: Substance, power: number, openTop = false): PhaseSimulation {
	seedRandom(31);
	const sim = new PhaseSimulation(substance);
	sim.power = power;
	sim.openTop = openTop;
	sim.running = true;
	return sim;
}

function run(sim: PhaseSimulation, frames: number): void {
	for (let f = 0; f < frames; f++) sim.tick();
}

/** Slope of temperature (model units) per added energy between two history points. */
function slope(a: { heat: number; kelvin: number }, b: { heat: number; kelvin: number }): number {
	return (b.kelvin - a.kelvin) / KELVIN_PER_UNIT / (b.heat - a.heat);
}

describe('PhaseSimulation', () => {
	it('starts as a cold crystal', () => {
		const sim = make('liquid', 0);
		expect(sim.fractions.solid).toBeGreaterThan(0.95);
		expect(sim.kelvin).toBeLessThan(60);
		expect(sim.n).toBe(N_PARTICLES);
	});

	it('heating raises and cooling lowers the temperature; the added energy is accounted for', () => {
		const sim = make('liquid', 1);
		const t0 = sim.temperature;
		run(sim, 600);
		expect(sim.temperature).toBeGreaterThan(t0 * 2);
		// constant power: energy added = power · rate · particles · frames
		expect(sim.heatAdded).toBeCloseTo(600 * MAX_HEAT_PER_PARTICLE * N_PARTICLES, 6);
		const hot = sim.temperature;
		sim.power = -1;
		run(sim, 300);
		expect(sim.temperature).toBeLessThan(hot);
	});

	it('the model substance melts into a real liquid and boils on a much flatter stretch than the gas heats', () => {
		const sim = make('liquid', 0.5);
		run(sim, 11000);
		const h = sim.history;
		expect(Math.max(...h.map((p) => p.liquid))).toBeGreaterThan(0.5);
		// boiling: from 20 % to 60 % gas
		const start = h.find((p) => p.gas > 0.2)!;
		const end = h.find((p) => p.gas > 0.6)!;
		expect(start && end).toBeTruthy();
		const boiling = slope(start, end);
		// heating the gas afterwards (last stretch, almost all gas)
		const last = h[h.length - 1];
		const before = h[Math.floor(h.length * 0.9)];
		expect(last.gas).toBeGreaterThan(0.85);
		const gasHeating = slope(before, last);
		expect(boiling).toBeLessThan(0.2);
		expect(gasHeating).toBeGreaterThan(2 * boiling);
	});

	it('dry ice in an open container sublimates: it goes to gas without becoming liquid', () => {
		const sim = make('dryice', 0.3, true);
		let liquidShare = 0, samples = 0;
		for (let f = 0; f < 9000; f++) {
			sim.tick();
			if (f % 300 === 0) {
				const fr = sim.fractions;
				const condensed = fr.solid + fr.liquid;
				if (condensed > 0.2) {
					liquidShare += fr.liquid / condensed;
					samples++;
				}
			}
		}
		expect(sim.escaped).toBeGreaterThan(50);
		expect(liquidShare / samples).toBeLessThan(0.1);
	});

	it('in an open container without heating the liquid cools down as particles evaporate', () => {
		const sim = make('liquid', 1);
		run(sim, 2500); // warm liquid
		sim.openTop = true;
		sim.power = 0;
		run(sim, 300);
		const warm = sim.temperature;
		const n = sim.n;
		run(sim, 4000);
		expect(sim.n).toBeLessThan(n);
		expect(sim.temperature).toBeLessThan(warm);
	});

	it('a mixture: the volatile component evaporates first, so the liquid changes as it boils', () => {
		const sim = make('mixture', 0.3);
		let checked = false;
		for (let f = 0; f < 16000 && !checked; f++) {
			sim.tick();
			const fr = sim.fractions;
			if (f % 100 === 0 && fr.gas > 0.2 && fr.gas < 0.35) {
				const v = sim.volatileShare;
				expect(v.gas!).toBeGreaterThan(0.65); // the vapour is mostly the volatile component
				expect(v.condensed!).toBeLessThan(0.46); // the liquid keeps more of the other one
				checked = true;
			}
		}
		expect(checked).toBe(true);
	});
});
