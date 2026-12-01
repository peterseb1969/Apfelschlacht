import { afterEach, describe, expect, it, vi } from 'vitest';
import { MotionSimulation } from './MotionSimulation';
import type { MotionMode } from './types';
import { seedRandom } from '../../test/seededRandom';

afterEach(() => vi.restoreAllMocks());

function make(mode: MotionMode, configure: (s: MotionSimulation) => void = () => {}): MotionSimulation {
	seedRandom(21);
	const sim = new MotionSimulation();
	configure(sim);
	sim.setMode(mode);
	sim.running = true;
	return sim;
}

function run(sim: MotionSimulation, ticks: number): void {
	for (let t = 0; t < ticks; t++) sim.tick(1 / sim.hertz);
}

function kineticEnergy(sim: MotionSimulation): number {
	return sim.particles.reduce((e, p) => e + 0.5 * p.m * (p.vx * p.vx + p.vy * p.vy), 0);
}

describe('MotionSimulation', () => {
	it('keeps every particle inside the box', () => {
		for (const mode of ['brown', 'diffusion', 'osmosis'] as const) {
			const sim = make(mode);
			run(sim, 2000);
			for (const p of sim.particles) {
				expect(p.x).toBeGreaterThanOrEqual(p.r - 1e-9);
				expect(p.x).toBeLessThanOrEqual(sim.width - p.r + 1e-9);
				expect(p.y).toBeGreaterThanOrEqual(p.r - 1e-9);
				expect(p.y).toBeLessThanOrEqual(sim.height - p.r + 1e-9);
			}
		}
	});

	it('conserves kinetic energy without the thermostat (elastic collisions only)', () => {
		const sim = make('diffusion', (s) => (s.thermostatOn = false));
		const before = kineticEnergy(sim);
		run(sim, 2000);
		expect(kineticEnergy(sim)).toBeCloseTo(before, 6);
	});

	it('thermostat holds the target temperature and can cool to absolute zero', () => {
		const sim = make('brown');
		run(sim, 500);
		expect(sim.temperatureK).toBeGreaterThan(280);
		expect(sim.temperatureK).toBeLessThan(306);
		sim.setTargetTemperature(0);
		run(sim, 1500);
		expect(sim.temperatureK).toBeLessThan(0.01);
	});

	it('Brownian particle wanders away from its start', () => {
		const sim = make('brown');
		run(sim, 3000);
		expect(sim.getState().brownDistance).toBeGreaterThan(10);
		expect(sim.trail.length).toBeGreaterThan(1000);
	});

	it('diffusion wall blocks all particles until removed, then they mix', () => {
		const sim = make('diffusion');
		run(sim, 2000);
		let s = sim.getState();
		expect(s.diffAOnLeftPct).toBe(100);
		expect(s.diffBOnRightPct).toBe(100);

		sim.removeWall();
		run(sim, 9000);
		s = sim.getState();
		expect(s.diffAOnLeftPct).toBeGreaterThan(35);
		expect(s.diffAOnLeftPct).toBeLessThan(65);
		expect(s.diffBOnRightPct).toBeGreaterThan(35);
		expect(s.diffBOnRightPct).toBeLessThan(65);
	});

	it('osmosis: dissolved particles never cross the membrane, water flows into the solution', () => {
		const sim = make('osmosis');
		const s0 = sim.getState();
		expect(s0.waterLeft).toBe(s0.waterRight);
		for (let t = 0; t < 6000; t++) {
			sim.tick(1 / sim.hertz);
			if (t % 100 === 0) {
				for (const p of sim.particles) {
					if (p.species === 'solute') expect(p.x).toBeGreaterThanOrEqual(sim.membraneX);
				}
			}
		}
		const s = sim.getState();
		expect(s.waterLeft + s.waterRight).toBe(s0.waterLeft + s0.waterRight);
		expect(s.rightVolumePct).toBeGreaterThan(53);
		expect(s.waterRight).toBeGreaterThan(s.waterLeft);
	});

	it('osmosis with a fixed membrane builds up higher pressure on the solution side', () => {
		const sim = make('osmosis', (s) => (s.settings.membraneFixed = true));
		run(sim, 6000);
		const s = sim.getState();
		expect(sim.membraneX).toBe(sim.width / 2);
		expect(s.pressureRight).toBeGreaterThan(s.pressureLeft);
	});

	it('evolves identically per tick regardless of Hertz', () => {
		const history = (hertz: number) => {
			const sim = make('osmosis', (s) => (s.hertz = hertz));
			const xs: number[] = [];
			for (let t = 0; t < 1500; t++) {
				sim.tick(1 / hertz);
				if (t % 50 === 0) xs.push(sim.membraneX);
			}
			return xs;
		};
		expect(history(90)).toEqual(history(30));
	});
});
