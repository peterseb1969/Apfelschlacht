import { describe, expect, it } from 'vitest';
import {
	alloy, brassColor, COLORS, emulsion, fog, foam, latticePoints, mixtureOfSolids, pureSubstance,
	rng, SCENE_H, SCENE_W, smoke, solution, stepScene, suspension, type Scene
} from './scenes';
import { CARDS } from './cards';

const ALL: [string, () => Scene][] = [
	['pure', pureSubstance], ['alloy', () => alloy(0.35)], ['solution', () => solution()],
	['emulsion', () => emulsion()], ['suspension', () => suspension()], ['foam', () => foam()],
	['fog', () => fog()], ['smoke', () => smoke()], ['granite', () => mixtureOfSolids()]
];

describe('Reinstoffe und Gemische scenes', () => {
	it('lattice particles do not overlap', () => {
		const pts = latticePoints(15);
		for (let i = 0; i < pts.length; i++) {
			for (let j = i + 1; j < pts.length; j++) {
				const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
				expect(d).toBeGreaterThan(2 * 7.1 - 1e-9 - 0.5); // largest lattice radius, small tolerance
			}
		}
	});

	it('the alloy has exactly the chosen share of zinc, spread over the whole lattice', () => {
		for (const f of [0, 0.2, 0.35, 0.45]) {
			const s = alloy(f);
			const zinc = s.dots.filter((d) => d.color === COLORS.zinc);
			expect(zinc.length).toBe(Math.round(f * s.dots.length));
			if (f > 0.1) {
				// homogeneous: zinc appears in every quarter of the picture
				for (const [qx, qy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
					const inQuarter = zinc.filter((d) => (d.x >= SCENE_W / 2) === (qx === 1) && (d.y >= SCENE_H / 2) === (qy === 1));
					expect(inQuarter.length).toBeGreaterThan(0);
				}
			}
		}
	});

	it('brass turns from copper-red to golden with more zinc', () => {
		expect(brassColor(0)).toBe('#b87333');
		expect(brassColor(0.35)).toBe('#d9b44a');
		expect(brassColor(0.45)).toBe('#d9b44a');
	});

	it('the solution spreads its ions evenly (homogeneous)', () => {
		const s = solution();
		const ions = s.dots.filter((d) => d.color === COLORS.sodium || d.color === COLORS.chloride);
		expect(ions).toHaveLength(20);
		const left = ions.filter((d) => d.x < SCENE_W / 2).length;
		expect(left).toBeGreaterThan(4);
		expect(left).toBeLessThan(16);
	});

	it('granite contains all three minerals', () => {
		const colors = new Set(mixtureOfSolids().dots.map((d) => d.color));
		expect(colors).toEqual(new Set([COLORS.quartz, COLORS.feldspar, COLORS.mica]));
	});

	it('while animating, particles stay in the picture, members stay in their cluster, free ones outside', () => {
		const rand = rng(99);
		for (const [name, build] of ALL) {
			const s = build();
			for (let t = 0; t < 600; t++) stepScene(s, rand);
			for (const d of s.dots) {
				expect(d.x, name).toBeGreaterThanOrEqual(-2);
				expect(d.x, name).toBeLessThanOrEqual(SCENE_W + 2);
				expect(d.y, name).toBeGreaterThanOrEqual(-2);
				expect(d.y, name).toBeLessThanOrEqual(SCENE_H + 2);
				if (d.cluster !== undefined) {
					const c = s.clusters[d.cluster];
					expect(Math.hypot(d.x - c.x, d.y - c.y), name).toBeLessThanOrEqual(c.r + 1);
				} else if (d.motion !== 'solid') {
					for (const c of s.clusters) {
						expect(Math.hypot(d.x - c.x, d.y - c.y), name).toBeGreaterThanOrEqual(c.r + d.r - 0.5);
					}
				}
			}
		}
	});

	it('moving particles do not drift to one side (no ordering bias)', () => {
		// Without a bias, the moving particles stay centred in the picture on average. Dense
		// liquids need one run; sparse gases wander as a group, so their centre is averaged
		// over many runs (chance cancels out, a systematic drift does not).
		for (const [name, build] of ALL) {
			const probe = build().dots.filter((d) => d.motion !== 'solid' && d.cluster === undefined);
			if (probe.length === 0) continue;
			const runs = probe.length >= 100 ? 1 : 30;
			let sx = 0, sy = 0;
			for (let run = 0; run < runs; run++) {
				const rand = rng(100 + run);
				const s = build();
				const free = s.dots.filter((d) => d.motion !== 'solid' && d.cluster === undefined);
				for (let t = 0; t < 4000; t++) stepScene(s, rand);
				sx += free.reduce((a, d) => a + d.x, 0) / free.length;
				sy += free.reduce((a, d) => a + d.y, 0) / free.length;
			}
			expect(Math.abs(sx / runs - SCENE_W / 2), name).toBeLessThan(10);
			expect(Math.abs(sy / runs - SCENE_H / 2), name).toBeLessThan(10);
		}
	});

	it('every card is classified consistently', () => {
		expect(CARDS).toHaveLength(9);
		const pure = CARDS.filter((c) => c.homogeneous === null);
		expect(pure.map((c) => c.id)).toEqual(['reinstoff']);
		expect(CARDS.filter((c) => c.homogeneous === true).map((c) => c.id).sort()).toEqual(['legierung', 'loesung']);
		// dispersions are exactly the heterogeneous mixtures except the Gemenge
		expect(CARDS.filter((c) => c.dispersion).map((c) => c.id).sort()).toEqual(
			['emulsion', 'nebel', 'rauch', 'schaum', 'suspension']
		);
	});
});
