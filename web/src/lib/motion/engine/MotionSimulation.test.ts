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
		for (const mode of ['brown', 'diffusion', 'osmosis', 'osmosisLevel'] as const) {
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
		expect(sim.getState().brownDistances[0]).toBeGreaterThan(10);
		expect(sim.trails[0].length).toBeGreaterThan(1000);
	});

	it('supports several large particles, each with its own trail', () => {
		const sim = make('brown', (s) => (s.settings.brownBigCount = 5));
		expect(sim.particles.slice(0, 5).every((p) => p.species === 'big')).toBe(true);
		expect(sim.particles.filter((p) => p.species === 'big')).toHaveLength(5);
		run(sim, 1000);
		const s = sim.getState();
		expect(s.trails).toHaveLength(5);
		expect(s.brownDistances).toHaveLength(5);
		expect(s.brownDistances.every((d) => d > 0)).toBe(true);
	});

	it('limits the trail to the chosen length', () => {
		const sim = make('brown', (s) => (s.settings.trailLength = 1000));
		run(sim, 3000);
		expect(sim.trails[0].length).toBe(1000);
	});

	it('an unlimited trail keeps its start point and is thinned out instead of cut', () => {
		const sim = make('brown', (s) => {
			s.settings.trailLength = 0;
			s.settings.brownSmallCount = 300;
		});
		const start = { ...sim.trails[0][0] };
		run(sim, 50000);
		const t = sim.trails[0];
		expect(t[0]).toEqual(start);
		expect(t.length).toBeLessThanOrEqual(20001);
		expect(t.length).toBeGreaterThan(5000);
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

	// These tests run full simulations to equilibrium; CI runners are several times slower than a laptop.
	describe('osmosis with liquid levels', { timeout: 60_000 }, () => {
		/** Average Δh (solution − pure water) over the second half of a run. */
		function settle(configure: (s: MotionSimulation) => void, ticks = 16000) {
			const sim = make('osmosisLevel', configure);
			const start = sim.getState();
			let sum = 0, n = 0, waterRight = 0, levelLeft = 0;
			for (let t = 0; t < ticks; t++) {
				sim.tick(1 / sim.hertz);
				if (t % 100 === 0) {
					for (const p of sim.particles) {
						const lid = p.x < sim.width / 2 ? sim.lids.left : sim.lids.right;
						expect(p.y - p.r).toBeGreaterThanOrEqual(lid.y - 1e-9);
						if (p.species === 'solute') expect(p.x).toBeGreaterThanOrEqual(sim.width / 2);
					}
				}
				if (t > ticks / 2) {
					const l = sim.levels;
					sum += l.right - l.left;
					levelLeft += l.left;
					waterRight += sim.particles.filter((p) => p.species === 'water' && p.x >= sim.width / 2).length;
					n++;
				}
			}
			return { sim, start, dh: sum / n, waterRight: waterRight / n, levelLeft: levelLeft / n };
		}

		it('starts level and stays level without dissolved particles (no shrinking or swelling)', () => {
			const { sim, start, dh } = settle((s) => (s.settings.levelSoluteCount = 0));
			const l = sim.levels;
			expect(Math.abs((l.left + l.right) / 2 - start.levelStart)).toBeLessThan(25);
			expect(Math.abs(dh)).toBeLessThan(50);
		});

		it('switching hydrostatic pressure off does not make both columns grow', () => {
			const sim = make('osmosisLevel');
			run(sim, 8000);
			const before = sim.levels;
			sim.settings.hydrostatic = false;
			run(sim, 600);
			const after = sim.levels;
			const meanBefore = (before.left + before.right) / 2;
			const meanAfter = (after.left + after.right) / 2;
			expect(Math.abs(meanAfter - meanBefore)).toBeLessThan(25);
			run(sim, 8000);
			expect(sim.levels.left).toBeLessThan(before.left - 50);
			expect(sim.levels.right).toBeGreaterThan(before.right + 50);
		});

		it('water crosses only through the membrane in the bottom part, never through the wall above', () => {
			const sim = make('osmosisLevel', (s) => (s.settings.hydrostatic = false));
			const mid = sim.width / 2;
			let throughMembrane = 0;
			for (let t = 0; t < 6000; t++) {
				const sides = sim.particles.map((p) => p.x < mid);
				sim.tick(1 / sim.hertz);
				sim.particles.forEach((p, i) => {
					if ((p.x < mid) === sides[i]) return;
					expect(p.species).toBe('water');
					expect(p.y - p.r).toBeGreaterThanOrEqual(sim.membraneTop - 1e-9);
					throughMembrane++;
				});
			}
			expect(throughMembrane).toBeGreaterThan(100);
		});

		it('the solution level rises above pure water and settles (van \'t Hoff order of magnitude)', () => {
			const { sim, start, dh, waterRight, levelLeft } = settle(() => {});
			expect(dh).toBeGreaterThan(90);
			expect(dh).toBeLessThan(300);
			const s = sim.getState();
			// water flowed into the solution; the pure-water level fell below the start
			expect(waterRight).toBeGreaterThan(start.waterRight + 30);
			expect(s.waterLeft + s.waterRight).toBe(sim.settings.levelWaterCount);
			expect(levelLeft).toBeLessThan(start.levelStart - 30);
		});

		it('more dissolved particles give a larger level difference', () => {
			const few = settle((s) => (s.settings.levelSoluteCount = 20)).dh;
			const many = settle((s) => (s.settings.levelSoluteCount = 80)).dh;
			expect(many).toBeGreaterThan(few + 80);
		});

		it('without hydrostatic pressure the inflow does not stop', () => {
			const withHead = settle(() => {}).dh;
			const without = settle((s) => (s.settings.hydrostatic = false)).dh;
			expect(without).toBeGreaterThan(withHead * 2);
		});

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
