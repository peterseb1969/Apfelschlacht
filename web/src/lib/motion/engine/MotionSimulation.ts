import {
	SCREEN_WIDTH, SCREEN_HEIGHT, DEFAULT_HERTZ, DEFAULT_TEMPERATURE_K, KE_PER_KELVIN,
	THERMOSTAT_COUPLING, GRID_CELL,
	BROWN_SMALL_RADIUS, BROWN_SMALL_MASS, BROWN_BIG_RADIUS, BROWN_BIG_MASS,
	DEFAULT_BROWN_SMALL_COUNT, DEFAULT_TRAIL_LENGTH, TRAIL_UNLIMITED_CAP,
	DIFF_RADIUS, DIFF_MASS, DEFAULT_DIFF_COUNT,
	WATER_RADIUS, WATER_MASS, SOLUTE_RADIUS, SOLUTE_MASS, DEFAULT_WATER_COUNT, DEFAULT_SOLUTE_COUNT,
	MEMBRANE_MASS, MEMBRANE_DAMPING, DEFAULT_MEMBRANE_STIFFNESS, MEMBRANE_MARGIN, PRESSURE_SMOOTHING,
	DEFAULT_BROWN_BIG_COUNT, MAX_BROWN_BIG_COUNT,
	LEVEL_BOX_LEFT, LEVEL_BOX_RIGHT, LEVEL_WATER_RADIUS, LEVEL_SOLUTE_RADIUS, LEVEL_SOLUTE_MASS,
	DEFAULT_LEVEL_WATER_COUNT, DEFAULT_LEVEL_SOLUTE_COUNT, LEVEL_DENSITY, LEVEL_HYDROSTATIC,
	LID_MASS, LID_DAMPING, LID_MIN_HEIGHT, LEVEL_MEMBRANE_FRACTION, LEVEL_SETTLE_TICKS, LEVEL_SETTLE_ROUNDS, LEVEL_DIFF_SMOOTHING
} from './constants';
import type { MotionMode, MotionParticle, MotionSettings, MotionSpecies, MotionState } from './types';

/**
 * Particle motion simulation: Brownian motion, diffusion and osmosis
 * (with a movable membrane, or with two containers whose liquid levels can change).
 *
 * Like the other simulations, particles move a fixed distance per tick, so
 * Hertz only changes the simulation speed, never the outcome.
 */
export class MotionSimulation {
	width = SCREEN_WIDTH;
	height = SCREEN_HEIGHT;
	hertz = DEFAULT_HERTZ;
	running = false;
	simTime = 0;

	mode: MotionMode = 'brown';
	targetTemperatureK = DEFAULT_TEMPERATURE_K;
	thermostatOn = true;

	settings: MotionSettings = {
		brownSmallCount: DEFAULT_BROWN_SMALL_COUNT,
		brownBigCount: DEFAULT_BROWN_BIG_COUNT,
		trailLength: DEFAULT_TRAIL_LENGTH,
		diffCountA: DEFAULT_DIFF_COUNT,
		diffCountB: DEFAULT_DIFF_COUNT,
		waterCount: DEFAULT_WATER_COUNT,
		soluteCount: DEFAULT_SOLUTE_COUNT,
		membraneStiffness: DEFAULT_MEMBRANE_STIFFNESS,
		membraneFixed: false,
		levelWaterCount: DEFAULT_LEVEL_WATER_COUNT,
		levelSoluteCount: DEFAULT_LEVEL_SOLUTE_COUNT,
		hydrostatic: true
	};

	particles: MotionParticle[] = [];
	private nextId = 0;

	/** Diffusion: whether the separating wall is still in place. */
	wallPresent = true;

	/** Osmosis: membrane position and velocity (x only). */
	membraneX = SCREEN_WIDTH / 2;
	private membraneV = 0;

	/** Brownian motion: the large particles (first in `particles`), their paths and starts. */
	private bigCount = 0;
	trails: { x: number; y: number }[][] = [];
	private brownStarts: { x: number; y: number }[] = [];
	/** Ticks between stored trail points (grows when an unlimited trail is thinned out). */
	private trailStride = 1;
	private tickCount = 0;

	/** Inner walls of the container(s). */
	boxLeft = 0;
	boxRight = SCREEN_WIDTH;

	/** Osmosis with liquid levels: lid (piston) position y and velocity per side. */
	lids = { left: { y: 0, v: 0 }, right: { y: 0, v: 0 } };
	private levelStart = 0;
	/** While settling before the start, the membrane is closed to water. */
	private membraneClosed = false;
	private levelDiffAvg = 0;
	private levelDiffSamples = 0;

	/** Smoothed wall pressure per side (impulse per tick per unit wall length). */
	private pressure = { left: 0, right: 0 };
	private pressureSamples = 0;

	// Collision grid (linked lists stored in typed arrays)
	private gridCols = Math.ceil(SCREEN_WIDTH / GRID_CELL);
	private gridRows = Math.ceil(SCREEN_HEIGHT / GRID_CELL);
	private cellHead = new Int32Array(this.gridCols * this.gridRows);
	private cellNext = new Int32Array(0);

	constructor() {
		this.setup();
	}

	setMode(mode: MotionMode): void {
		this.mode = mode;
		this.setup();
	}

	setup(): void {
		this.particles = [];
		this.nextId = 0;
		this.simTime = 0;
		this.bigCount = 0;
		this.trailStride = 1;
		this.tickCount = 0;
		this.trails = [];
		this.brownStarts = [];
		this.boxLeft = 0;
		this.boxRight = this.width;
		this.wallPresent = true;
		this.membraneX = this.width / 2;
		this.membraneV = 0;
		this.pressure = { left: 0, right: 0 };
		this.pressureSamples = 0;

		const W = this.width;
		const H = this.height;
		const s = this.settings;

		if (this.mode === 'brown') {
			this.bigCount = Math.max(1, Math.min(MAX_BROWN_BIG_COUNT, Math.round(s.brownBigCount)));
			if (this.bigCount === 1) {
				this.spawn('big', W / 2, H / 2, BROWN_BIG_RADIUS, BROWN_BIG_MASS);
			} else {
				// Keep the large particles away from the walls so their paths stay visible.
				for (let i = 0; i < this.bigCount; i++) {
					this.fillOne('big', W * 0.2, W * 0.8, H * 0.2, H * 0.8, BROWN_BIG_RADIUS * 3, BROWN_BIG_RADIUS, BROWN_BIG_MASS);
				}
			}
			for (const big of this.particles) {
				big.vx = 0;
				big.vy = 0;
				this.brownStarts.push({ x: big.x, y: big.y });
				this.trails.push([{ x: big.x, y: big.y }]);
			}
			this.fill('small', s.brownSmallCount, 0, W, BROWN_SMALL_RADIUS, BROWN_SMALL_MASS);
		} else if (this.mode === 'diffusion') {
			this.fill('A', s.diffCountA, 0, W / 2, DIFF_RADIUS, DIFF_MASS);
			this.fill('B', s.diffCountB, W / 2, W, DIFF_RADIUS, DIFF_MASS);
		} else if (this.mode === 'osmosisLevel') {
			this.setupLevels();
		} else {
			// Same water density on both sides; dissolved particles only on the right.
			const left = Math.round(s.waterCount / 2);
			this.fill('water', left, 0, W / 2, WATER_RADIUS, WATER_MASS);
			this.fill('water', s.waterCount - left, W / 2, W, WATER_RADIUS, WATER_MASS);
			this.fill('solute', s.soluteCount, W / 2, W, SOLUTE_RADIUS, SOLUTE_MASS);
		}
	}

	/** Diffusion: remove the separating wall. */
	removeWall(): void {
		this.wallPresent = false;
	}

	/** x position of the divider that splits the box into left/right for statistics. */
	get dividerX(): number {
		return this.mode === 'osmosis' ? this.membraneX : this.width / 2;
	}

	/** Liquid height above the floor on each side (osmosisLevel). */
	get levels(): { left: number; right: number } {
		return { left: this.height - this.lids.left.y, right: this.height - this.lids.right.y };
	}

	get temperatureK(): number {
		if (this.particles.length === 0) return 0;
		return this.meanKineticEnergy() / KE_PER_KELVIN;
	}

	tick(dt: number): void {
		if (!this.running) return;
		this.simTime += dt;
		this.step();
	}

	/** Advance the physics by one tick. */
	private step(): void {
		this.tickCount++;
		if (this.thermostatOn) this.applyThermostat();

		const divider = this.dividerX;
		const sideBefore = this.particles.map((p) => p.x < divider);

		// 1. Move
		for (const p of this.particles) {
			p.x += p.vx;
			p.y += p.vy;
		}

		// 2. Particle–particle collisions
		this.collide();

		// 3. Outer walls (and pressure measurement). Walls are enforced after
		//    collisions so overlap correction can never push a particle through.
		this.bounceOuterWalls(divider);

		// 4. Divider: diffusion wall blocks everything, membrane blocks dissolved particles
		if (this.mode === 'diffusion' && this.wallPresent) {
			this.particles.forEach((p, i) => this.keepOnSide(p, sideBefore[i], this.width / 2));
		} else if (this.mode === 'osmosis') {
			this.updateMembrane();
		} else if (this.mode === 'osmosisLevel') {
			this.updateLevelMembrane(sideBefore);
			this.updateLids();
			// running average at first, then an exponential moving average
			const { left, right } = this.levels;
			this.levelDiffSamples++;
			const a = Math.max(LEVEL_DIFF_SMOOTHING, 1 / this.levelDiffSamples);
			this.levelDiffAvg += a * (right - left - this.levelDiffAvg);
		}

		// 5. Trails of the large particles
		if (this.mode === 'brown' && this.tickCount % this.trailStride === 0) {
			for (let i = 0; i < this.bigCount; i++) {
				const big = this.particles[i];
				this.trails[i].push({ x: big.x, y: big.y });
			}
			this.limitTrails();
		}
	}

	/** Apply the trail length setting: drop the oldest points, or thin out an unlimited trail. */
	limitTrails(): void {
		const max = this.settings.trailLength;
		if (max > 0) {
			this.trailStride = 1;
			for (const t of this.trails) if (t.length > max) t.splice(0, t.length - max);
		} else if (this.trails.some((t) => t.length > TRAIL_UNLIMITED_CAP)) {
			for (let i = 0; i < this.trails.length; i++) this.trails[i] = this.trails[i].filter((_, k) => k % 2 === 0);
			this.trailStride *= 2;
		}
	}

	setTargetTemperature(kelvin: number): void {
		this.targetTemperatureK = Math.max(0, kelvin);
	}

	getState(): MotionState {
		const divider = this.dividerX;
		let aLeft = 0, aTotal = 0, bRight = 0, bTotal = 0, waterLeft = 0, waterRight = 0;
		for (const p of this.particles) {
			const left = p.x < divider;
			if (p.species === 'A') { aTotal++; if (left) aLeft++; }
			else if (p.species === 'B') { bTotal++; if (!left) bRight++; }
			else if (p.species === 'water') { if (left) waterLeft++; else waterRight++; }
		}
		const levels = this.levels;
		return {
			mode: this.mode,
			running: this.running,
			simTime: this.simTime,
			width: this.width,
			height: this.height,
			particles: this.particles,
			temperatureK: this.temperatureK,
			dividerX: this.mode === 'brown' || (this.mode === 'diffusion' && !this.wallPresent) ? null : divider,
			wallPresent: this.wallPresent,
			boxLeft: this.boxLeft,
			boxRight: this.boxRight,
			trails: this.trails,
			brownDistances: this.brownStarts.map((s, i) =>
				Math.hypot(this.particles[i].x - s.x, this.particles[i].y - s.y)
			),
			levelLeft: this.mode === 'osmosisLevel' ? levels.left : 0,
			levelRight: this.mode === 'osmosisLevel' ? levels.right : 0,
			levelStart: this.levelStart,
			membraneTop: this.membraneTop,
			levelDiffAvg: this.levelDiffAvg,
			diffAOnLeftPct: aTotal ? (100 * aLeft) / aTotal : 0,
			diffBOnRightPct: bTotal ? (100 * bRight) / bTotal : 0,
			waterLeft,
			waterRight,
			rightVolumePct: (100 * (this.boxRight - divider)) / (this.boxRight - this.boxLeft),
			pressureLeft: this.pressure.left * 1000,
			pressureRight: this.pressure.right * 1000
		};
	}

	// ---------------------------------------------------------------- setup helpers

	private spawn(species: MotionSpecies, x: number, y: number, r: number, m: number): MotionParticle {
		const [vx, vy] = this.thermalVelocity(m);
		const p: MotionParticle = { id: this.nextId++, species, x, y, vx, vy, r, m };
		this.particles.push(p);
		return p;
	}

	/** Place `count` particles at random non-overlapping positions within [x0, x1] × [y0, y1]. */
	private fill(
		species: MotionSpecies, count: number, x0: number, x1: number, r: number, m: number,
		y0 = 0, y1 = this.height
	): void {
		for (let i = 0; i < count; i++) this.fillOne(species, x0, x1, y0, y1, r, r, m);
	}

	/** Place one particle at a random position keeping at least `clearance` from others. */
	private fillOne(
		species: MotionSpecies, x0: number, x1: number, y0: number, y1: number,
		clearance: number, r: number, m: number
	): void {
		const margin = r + 1;
		let x = 0, y = 0;
		for (let attempt = 0; attempt < 200; attempt++) {
			x = x0 + margin + Math.random() * (x1 - x0 - 2 * margin);
			y = y0 + margin + Math.random() * (y1 - y0 - 2 * margin);
			if (!this.overlapsAny(x, y, clearance)) break;
		}
		this.spawn(species, x, y, r, m);
	}

	private overlapsAny(x: number, y: number, r: number): boolean {
		for (const p of this.particles) {
			const d = p.r + r;
			if ((p.x - x) ** 2 + (p.y - y) ** 2 < d * d) return true;
		}
		return false;
	}

	/** Random 2D Maxwell–Boltzmann velocity for the target temperature. */
	private thermalVelocity(m: number): [number, number] {
		const sigma = Math.sqrt((this.targetTemperatureK * KE_PER_KELVIN) / m);
		return [sigma * this.gaussian(), sigma * this.gaussian()];
	}

	private gaussian(): number {
		const u = 1 - Math.random();
		const v = Math.random();
		return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
	}

	// ---------------------------------------------------------------- physics

	private meanKineticEnergy(): number {
		let ke = 0;
		for (const p of this.particles) ke += 0.5 * p.m * (p.vx * p.vx + p.vy * p.vy);
		return ke / this.particles.length;
	}

	/** Gently rescale all velocities toward the target temperature. */
	private applyThermostat(): void {
		if (this.particles.length === 0) return;
		const current = this.temperatureK;
		const target = this.targetTemperatureK;
		if (current < 1e-6) {
			// Frozen system being heated: give particles fresh random velocities.
			if (target > 0) {
				for (const p of this.particles) {
					const [vx, vy] = this.thermalVelocity(p.m);
					p.vx = vx * 0.05;
					p.vy = vy * 0.05;
				}
			}
			return;
		}
		const scale2 = 1 + THERMOSTAT_COUPLING * (target / current - 1);
		const scale = Math.min(1.1, Math.max(0.9, Math.sqrt(Math.max(0, scale2))));
		for (const p of this.particles) {
			p.vx *= scale;
			p.vy *= scale;
		}
	}

	private bounceOuterWalls(divider: number): void {
		const L = this.boxLeft;
		const W = this.boxRight;
		const H = this.height;
		let impulseLeft = 0;
		let impulseRight = 0;
		for (const p of this.particles) {
			const r = p.r;
			let impulse = 0;
			if (p.x - r < L) {
				p.x = 2 * (L + r) - p.x;
				impulse += 2 * p.m * Math.abs(p.vx);
				p.vx = Math.abs(p.vx);
			} else if (p.x + r > W) {
				p.x = 2 * (W - r) - p.x;
				impulse += 2 * p.m * Math.abs(p.vx);
				p.vx = -Math.abs(p.vx);
			}
			if (p.y - r < 0) {
				p.y = 2 * r - p.y;
				impulse += 2 * p.m * Math.abs(p.vy);
				p.vy = Math.abs(p.vy);
			} else if (p.y + r > H) {
				p.y = 2 * (H - r) - p.y;
				impulse += 2 * p.m * Math.abs(p.vy);
				p.vy = -Math.abs(p.vy);
			}
			if (impulse > 0) {
				if (p.x < divider) impulseLeft += impulse;
				else impulseRight += impulse;
			}
		}
		// Outer wall length belonging to each side: one vertical wall + top/bottom pieces.
		const lenLeft = H + 2 * (divider - L);
		const lenRight = H + 2 * (W - divider);
		// Running average at first, then an exponential moving average.
		this.pressureSamples++;
		const a = Math.max(PRESSURE_SMOOTHING, 1 / this.pressureSamples);
		this.pressure.left += a * (impulseLeft / lenLeft - this.pressure.left);
		this.pressure.right += a * (impulseRight / lenRight - this.pressure.right);
	}

	/** Reflect a particle off a vertical wall at `wallX` so it stays on its side. */
	private keepOnSide(p: MotionParticle, wasLeft: boolean, wallX: number): void {
		if (wasLeft && p.x + p.r > wallX) {
			p.x = 2 * (wallX - p.r) - p.x;
			p.vx = -Math.abs(p.vx);
		} else if (!wasLeft && p.x - p.r < wallX) {
			p.x = 2 * (wallX + p.r) - p.x;
			p.vx = Math.abs(p.vx);
		}
	}

	/**
	 * Semi-permeable membrane: water passes, dissolved particles bounce off it.
	 * The membrane is held by a spring (like a cell wall); dissolved particles push it
	 * toward the water side, so the solution side grows and water flows in.
	 */
	private updateMembrane(): void {
		const M = MEMBRANE_MASS;
		const rest = this.width / 2;
		const fixed = this.settings.membraneFixed;

		if (!fixed) {
			this.membraneV += (-this.settings.membraneStiffness * (this.membraneX - rest)) / M;
			this.membraneV *= MEMBRANE_DAMPING;
			this.membraneX += this.membraneV;
			const min = MEMBRANE_MARGIN;
			const max = this.width - MEMBRANE_MARGIN;
			if (this.membraneX < min) { this.membraneX = min; this.membraneV = Math.max(0, this.membraneV); }
			if (this.membraneX > max) { this.membraneX = max; this.membraneV = Math.min(0, this.membraneV); }
		} else {
			this.membraneV = 0;
		}

		const X = this.membraneX;
		for (const p of this.particles) {
			if (p.species !== 'solute') continue;
			if (p.x - p.r >= X) continue;
			// Dissolved particles always live right of the membrane.
			p.x = X + p.r;
			const rel = p.vx - this.membraneV;
			if (rel < 0) {
				if (fixed) {
					p.vx = 2 * this.membraneV - p.vx;
				} else {
					// 1D elastic collision between particle and membrane
					const m = p.m;
					const v1 = p.vx;
					const V = this.membraneV;
					p.vx = ((m - M) * v1 + 2 * M * V) / (m + M);
					this.membraneV = ((M - m) * V + 2 * m * v1) / (m + M);
				}
			}
		}
	}

	// ---------------------------------------------------------------- osmosis with liquid levels

	/** y coordinate of the top of the membrane; above it the divider is a solid wall. */
	get membraneTop(): number {
		return this.height * (1 - LEVEL_MEMBRANE_FRACTION);
	}

	/**
	 * Lid pressure. The base part holds the liquid at LEVEL_DENSITY (ideal 2D gas: P = n·kT)
	 * at any temperature. The hydrostatic part is ±k·(h − mean height): it adds exactly
	 * k·Δh between the two sides without compressing the liquid as a whole.
	 */
	private lidPressure(side: 'left' | 'right'): number {
		const kT = Math.max(1, this.targetTemperatureK) * KE_PER_KELVIN;
		let p = LEVEL_DENSITY * kT;
		if (this.settings.hydrostatic) {
			const { left, right } = this.levels;
			const h = side === 'left' ? left : right;
			p += LEVEL_HYDROSTATIC * (h - (left + right) / 2);
		}
		return p;
	}

	/**
	 * Height at which the given particles in a container of width `w` balance the base lid
	 * pressure. Uses Henderson's equation of state for hard discs, P = n·kT·(1 + η²/8)/(1 − η)²,
	 * because the particles' own area raises the pressure noticeably compared with an ideal gas.
	 * Only used to split the water so both sides start level; the start is then settled for real.
	 */
	private equilibriumHeight(water: number, solute: number, w: number): number {
		const kT = Math.max(1, this.targetTemperatureK) * KE_PER_KELVIN;
		const n = water + solute;
		const area = Math.PI * (water * LEVEL_WATER_RADIUS ** 2 + solute * LEVEL_SOLUTE_RADIUS ** 2);
		const excess = (h: number) => {
			const eta = Math.min(0.9, area / (w * h));
			return ((n / (w * h)) * kT * (1 + (eta * eta) / 8)) / (1 - eta) ** 2 - LEVEL_DENSITY * kT;
		};
		let lo = LID_MIN_HEIGHT;
		let hi = this.height;
		for (let i = 0; i < 60; i++) {
			const mid = (lo + hi) / 2;
			if (excess(mid) > 0) lo = mid;
			else hi = mid;
		}
		return (lo + hi) / 2;
	}

	private setupLevels(): void {
		const s = this.settings;
		const H = this.height;
		const mid = this.width / 2;
		this.boxLeft = LEVEL_BOX_LEFT;
		this.boxRight = LEVEL_BOX_RIGHT;
		const wLeft = mid - this.boxLeft;
		const wRight = this.boxRight - mid;

		// Split the water so both containers start at the same height: the solution side
		// gets fewer water particles because the dissolved ones take up room too.
		const solute = Math.min(s.levelSoluteCount, s.levelWaterCount);
		let waterLeft = Math.round(s.levelWaterCount / 2);
		let best = Infinity;
		for (let wl = Math.round(s.levelWaterCount / 2); wl <= s.levelWaterCount; wl++) {
			const diff = Math.abs(
				this.equilibriumHeight(wl, 0, wLeft) - this.equilibriumHeight(s.levelWaterCount - wl, solute, wRight)
			);
			if (diff < best) {
				best = diff;
				waterLeft = wl;
			}
		}
		const waterRight = s.levelWaterCount - waterLeft;
		const hLeft = Math.min(H - 10, this.equilibriumHeight(waterLeft, 0, wLeft));
		const hRight = Math.min(H - 10, this.equilibriumHeight(waterRight, solute, wRight));
		this.lids = { left: { y: H - hLeft, v: 0 }, right: { y: H - hRight, v: 0 } };

		this.fill('solute', solute, mid, this.boxRight, LEVEL_SOLUTE_RADIUS, LEVEL_SOLUTE_MASS, H - hRight, H);
		this.fill('water', waterLeft, this.boxLeft, mid, LEVEL_WATER_RADIUS, WATER_MASS, H - hLeft, H);
		this.fill('water', waterRight, mid, this.boxRight, LEVEL_WATER_RADIUS, WATER_MASS, H - hRight, H);

		// Let the liquid settle with the membrane closed, so the experiment starts from the
		// real resting heights instead of the formula's estimate. After each round, move water
		// from the higher to the lower side so that both sides start level.
		this.membraneClosed = true;
		let average = { left: 0, right: 0 };
		for (let round = 0; round < LEVEL_SETTLE_ROUNDS; round++) {
			average = this.settleLevels(LEVEL_SETTLE_TICKS);
			if (round < LEVEL_SETTLE_ROUNDS - 1) this.levelWater(average);
		}
		this.membraneClosed = false;
		this.tickCount = 0;
		this.levelDiffAvg = 0;
		this.levelDiffSamples = 0;
		this.levelStart = (average.left + average.right) / 2;
	}

	/** Run `ticks` physics steps and return the liquid heights averaged over the second half. */
	private settleLevels(ticks: number): { left: number; right: number } {
		let left = 0, right = 0, n = 0;
		for (let i = 0; i < ticks; i++) {
			this.step();
			if (i >= ticks / 2) {
				const l = this.levels;
				left += l.left;
				right += l.right;
				n++;
			}
		}
		return { left: left / n, right: right / n };
	}

	/** Move water particles from the higher to the lower side to even out the levels. */
	private levelWater(levels: { left: number; right: number }): void {
		const mid = this.width / 2;
		const H = this.height;
		const fromLeft = levels.left > levels.right;
		const width = fromLeft ? mid - this.boxLeft : this.boxRight - mid;
		const source = this.particles.filter((p) => p.species === 'water' && (p.x < mid) === fromLeft);
		const sourceHeight = fromLeft ? levels.left : levels.right;
		// half the difference in height, converted to particles via the source side's density
		const perPx = source.length / sourceHeight;
		const count = Math.min(source.length, Math.round((Math.abs(levels.left - levels.right) / 2) * perPx));
		const target = fromLeft ? this.lids.right : this.lids.left;
		const x0 = fromLeft ? mid : this.boxLeft;
		const x1 = fromLeft ? this.boxRight : mid;
		for (let i = 0; i < count; i++) {
			const p = source[Math.floor(Math.random() * source.length)];
			if (p.x >= mid !== fromLeft) continue; // already moved
			const margin = p.r + 1;
			for (let attempt = 0; attempt < 100; attempt++) {
				p.x = x0 + margin + Math.random() * (x1 - x0 - 2 * margin);
				p.y = target.y + margin + Math.random() * (H - target.y - 2 * margin);
				if (!this.particles.some((q) => q !== p && (q.x - p.x) ** 2 + (q.y - p.y) ** 2 < (q.r + p.r) ** 2)) break;
			}
		}
		void width;
	}

	/**
	 * Membrane between the containers, covering the bottom part of the divider.
	 * Dissolved particles always bounce off it. Water passes through the membrane, but not
	 * through the solid wall above it, and only into liquid (below the other side's surface).
	 */
	private updateLevelMembrane(sideBefore: boolean[]): void {
		const X = this.width / 2;
		const top = this.membraneTop;
		this.particles.forEach((p, i) => {
			const wasLeft = sideBefore[i];
			const nowLeft = p.x < X;
			if (nowLeft === wasLeft && Math.abs(p.x - X) >= p.r) return;
			if (p.species === 'solute' || this.membraneClosed) {
				this.keepOnSide(p, wasLeft, X);
				return;
			}
			// Water: the whole particle must be at membrane height to pass.
			const targetLid = nowLeft ? this.lids.left : this.lids.right;
			if (p.y - p.r < top || p.y - p.r < targetLid.y) this.keepOnSide(p, wasLeft, X);
		});
	}

	/** Move the lids (pistons) and let particles bounce off them. */
	private updateLids(): void {
		const H = this.height;
		const mid = this.width / 2;
		const widths = { left: mid - this.boxLeft, right: this.boxRight - mid };
		const forces = {
			left: this.lidPressure('left') * widths.left,
			right: this.lidPressure('right') * widths.right
		};
		for (const side of ['left', 'right'] as const) {
			const lid = this.lids[side];
			lid.v = (lid.v + forces[side] / LID_MASS) * LID_DAMPING; // +y is downward
			lid.y += lid.v;
			const lowest = H - LID_MIN_HEIGHT;
			if (lid.y > lowest) { lid.y = lowest; lid.v = Math.min(0, lid.v); }
			if (lid.y < 0) { lid.y = 0; lid.v = Math.max(0, lid.v); }
		}

		const M = LID_MASS;
		for (const p of this.particles) {
			const lid = p.x < mid ? this.lids.left : this.lids.right;
			if (p.y - p.r >= lid.y) continue;
			p.y = lid.y + p.r;
			if (p.vy - lid.v < 0) {
				const m = p.m;
				const v1 = p.vy;
				const V = lid.v;
				p.vy = ((m - M) * v1 + 2 * M * V) / (m + M);
				lid.v = ((M - m) * V + 2 * m * v1) / (m + M);
			}
		}
	}

	private collide(): void {
		const n = this.particles.length;
		const cols = this.gridCols;
		const rows = this.gridRows;
		if (this.cellNext.length < n) this.cellNext = new Int32Array(n * 2);
		const head = this.cellHead;
		const next = this.cellNext;
		head.fill(-1);

		const large: number[] = [];
		for (let i = 0; i < n; i++) {
			const p = this.particles[i];
			if (p.r * 2 > GRID_CELL) {
				large.push(i);
				continue;
			}
			const c = this.cellOf(p.x, p.y, cols, rows);
			next[i] = head[c];
			head[c] = i;
		}

		// Small–small pairs via the grid
		for (let i = 0; i < n; i++) {
			const a = this.particles[i];
			if (a.r * 2 > GRID_CELL) continue;
			const cx = Math.min(cols - 1, Math.max(0, Math.floor(a.x / GRID_CELL)));
			const cy = Math.min(rows - 1, Math.max(0, Math.floor(a.y / GRID_CELL)));
			for (let dy = -1; dy <= 1; dy++) {
				const yy = cy + dy;
				if (yy < 0 || yy >= rows) continue;
				for (let dx = -1; dx <= 1; dx++) {
					const xx = cx + dx;
					if (xx < 0 || xx >= cols) continue;
					for (let j = head[yy * cols + xx]; j !== -1; j = next[j]) {
						if (j <= i) continue;
						this.resolve(a, this.particles[j]);
					}
				}
			}
		}

		// Large particles against everything
		for (const li of large) {
			const a = this.particles[li];
			for (let j = 0; j < n; j++) {
				if (j === li) continue;
				if (this.particles[j].r * 2 > GRID_CELL && j < li) continue; // large–large once
				this.resolve(a, this.particles[j]);
			}
		}
	}

	private cellOf(x: number, y: number, cols: number, rows: number): number {
		const cx = Math.min(cols - 1, Math.max(0, Math.floor(x / GRID_CELL)));
		const cy = Math.min(rows - 1, Math.max(0, Math.floor(y / GRID_CELL)));
		return cy * cols + cx;
	}

	/** Elastic collision with mass-dependent momentum transfer. */
	private resolve(a: MotionParticle, b: MotionParticle): void {
		const dx = a.x - b.x;
		const dy = a.y - b.y;
		const minDist = a.r + b.r;
		const dist2 = dx * dx + dy * dy;
		if (dist2 >= minDist * minDist || dist2 === 0) return;
		const dist = Math.sqrt(dist2);
		const nx = dx / dist;
		const ny = dy / dist;

		const vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
		if (vn < 0) {
			const impulse = (2 * vn) / (a.m + b.m);
			a.vx -= impulse * b.m * nx;
			a.vy -= impulse * b.m * ny;
			b.vx += impulse * a.m * nx;
			b.vy += impulse * a.m * ny;
		}

		const overlap = minDist - dist;
		const total = a.m + b.m;
		a.x += nx * overlap * (b.m / total);
		a.y += ny * overlap * (b.m / total);
		b.x -= nx * overlap * (a.m / total);
		b.y -= ny * overlap * (a.m / total);
	}
}
