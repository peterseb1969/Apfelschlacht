import { afterEach, describe, expect, it, vi } from 'vitest';
import { MotionSimulation } from './MotionSimulation';
import type { MotionMode } from './types';
import { LEVEL_START_HEIGHT } from './constants';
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

	it('water remembers its starting side, so mixing across the membrane can be followed', () => {
		const sim = make('osmosis');
		const mid = sim.width / 2;
		for (const p of sim.particles) {
			if (p.species === 'water') expect(p.origin).toBe(p.x < mid ? 'left' : 'right');
			else expect(p.origin).toBeUndefined();
		}
		let s = sim.getState();
		expect(s.foreignWaterLeftPct).toBe(0);
		expect(s.foreignWaterRightPct).toBe(0);
		run(sim, 3000);
		s = sim.getState();
		expect(s.foreignWaterLeftPct).toBeGreaterThan(5);
		expect(s.foreignWaterRightPct).toBeGreaterThan(5);
	});

	it('osmosis with a fixed membrane builds up higher pressure on the solution side', () => {
		const sim = make('osmosis', (s) => (s.settings.membraneFixed = true));
		run(sim, 6000);
		const s = sim.getState();
		expect(sim.membraneX).toBe(sim.width / 2);
		expect(s.pressureRight).toBeGreaterThan(s.pressureLeft);
	});

	// These tests run a dense liquid (8 sub-steps per tick); CI runners are much slower than a laptop.
	describe('osmosis with liquid levels', { timeout: 180_000 }, () => {
		it('closed containers start level and at equal pressure, and nothing crosses', () => {
			const sim = make('osmosisLevel');
			const mid = sim.width / 2;
			const sides = sim.particles.map((p) => p.x < mid);
			let dp = 0, n = 0;
			for (let t = 0; t < 1500; t++) {
				sim.tick(1 / sim.hertz);
				if (t > 300) {
					const st = sim.getState();
					dp += st.pressureRight - st.pressureLeft;
					n++;
				}
			}
			const s = sim.getState();
			expect(s.membraneOpen).toBe(false);
			expect(s.levelLeft).toBe(LEVEL_START_HEIGHT);
			expect(s.levelRight).toBe(LEVEL_START_HEIGHT);
			expect(Math.abs(dp / n)).toBeLessThan(1.5); // total pressure ≈ 145
			sim.particles.forEach((p, i) => expect(p.x < mid).toBe(sides[i]));
		});

		it('after inserting the membrane water flows into the solution at constant total volume', () => {
			const sim = make('osmosisLevel', (s) => (s.settings.levelSoluteCount = 80));
			const mid = sim.width / 2;
			const top = sim.membraneTop;
			const volume = sim.heights.left + sim.heights.right;
			sim.openMembrane();
			let balance = 0, n = 0;
			for (let t = 0; t < 7000; t++) {
				const sides = sim.particles.map((p) => p.x < mid);
				sim.tick(1 / sim.hertz);
				sim.particles.forEach((p, i) => {
					if ((p.x < mid) === sides[i]) return;
					// only water crosses, and only through the membrane in the bottom part
					// (it may have moved up by at most one tick's travel after passing in a sub-step)
					expect(p.species).toBe('water');
					expect(p.y - p.r).toBeGreaterThanOrEqual(top - Math.abs(p.vy) - 3);
				});
				if (t % 100 === 0) expect(Math.abs(sim.heights.left + sim.heights.right - volume)).toBeLessThan(1e-6);
				if (t > 4000) {
					const st = sim.getState();
					balance += st.overpressure - st.counterPressure;
					n++;
				}
			}
			const s = sim.getState();
			expect(s.levelDiffAvg).toBeGreaterThan(60);
			expect(s.netTransfer).toBeGreaterThan(40);
			// many crossings in both directions, nearly equal: a dynamic equilibrium
			expect(s.rateLeftToRight).toBeGreaterThan(30);
			expect(Math.abs(s.rateLeftToRight - s.rateRightToLeft)).toBeLessThan(0.15 * s.rateLeftToRight);
			// in equilibrium the extra pressure of the solution equals the column's counter-pressure
			expect(Math.abs(balance / n)).toBeLessThan(1.5);
		});

		it('without dissolved particles the levels stay level', () => {
			const sim = make('osmosisLevel', (s) => (s.settings.levelSoluteCount = 0));
			sim.openMembrane();
			run(sim, 4000);
			expect(Math.abs(sim.getState().levelDiffAvg)).toBeLessThan(60);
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
