import {
	SCREEN_WIDTH, SCREEN_HEIGHT, DEFAULT_HERTZ, DEFAULT_TEMPERATURE_K, KE_PER_KELVIN,
	THERMOSTAT_COUPLING, GRID_CELL,
	BROWN_SMALL_RADIUS, BROWN_SMALL_MASS, BROWN_BIG_RADIUS, BROWN_BIG_MASS,
	DEFAULT_BROWN_SMALL_COUNT, DEFAULT_TRAIL_LENGTH, TRAIL_UNLIMITED_CAP,
	DEFAULT_BROWN_BIG_COUNT, MAX_BROWN_BIG_COUNT,
	DIFF_RADIUS, DIFF_MASS, DEFAULT_DIFF_COUNT,
	WATER_RADIUS, WATER_MASS, SOLUTE_RADIUS, SOLUTE_MASS, DEFAULT_WATER_COUNT, DEFAULT_SOLUTE_COUNT,
	MEMBRANE_MASS, MEMBRANE_DAMPING, DEFAULT_MEMBRANE_STIFFNESS, MEMBRANE_MARGIN, PRESSURE_SMOOTHING,
	LEVEL_BOX_LEFT, LEVEL_BOX_RIGHT, LEVEL_WATER_RADIUS, LEVEL_SOLUTE_RADIUS, LEVEL_SOLUTE_MASS,
	LEVEL_AREA_FRACTION, LEVEL_START_HEIGHT, DEFAULT_LEVEL_SOLUTE_COUNT, LEVEL_BALANCE_PER_SOLUTE,
	LEVEL_SUBSTEPS, LEVEL_HYDROSTATIC, LEVEL_SURFACE_MASS, LEVEL_SURFACE_DAMPING,
	LEVEL_MEMBRANE_FRACTION, LEVEL_SETTLE_TICKS, LEVEL_SMOOTHING
} from './constants';
import type { MotionMode, MotionParticle, MotionSettings, MotionSpecies, MotionState } from './types';

type Side = 'left' | 'right';

/**
 * Particle motion simulation: Brownian motion, diffusion and two osmosis experiments
 * (a movable membrane; two containers of liquid whose levels can change).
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
		levelSoluteCount: DEFAULT_LEVEL_SOLUTE_COUNT
	};

	particles: MotionParticle[] = [];
	private nextId = 0;
	private tickCount = 0;

	/** Inner walls of the container(s). */
	boxLeft = 0;
	boxRight = SCREEN_WIDTH;

	/** Diffusion: whether the separating wall is still in place. */
	wallPresent = true;

	/** Osmosis (movable membrane): membrane position and velocity (x only). */
	membraneX = SCREEN_WIDTH / 2;
	private membraneV = 0;

	/** Brownian motion: the large particles (first in `particles`), their paths and starts. */
	private bigCount = 0;
	trails: { x: number; y: number }[][] = [];
	private brownStarts: { x: number; y: number }[] = [];
	/** Ticks between stored trail points (grows when an unlimited trail is thinned out). */
	private trailStride = 1;

	/** Osmosis with liquid levels: liquid heights, coupled surface velocity, membrane state. */
	heights = { left: 0, right: 0 };
	/** Velocity of the right surface (up = positive); the left surface moves the opposite way. */
	private surfaceV = 0;
	membraneOpen = false;
	private levelStart = 0;
	private waterRightAtOpening = 0;
	private crossings = { leftToRight: 0, rightToLeft: 0 };
	private rates = { leftToRight: 0, rightToLeft: 0 };
	private levelDiffAvg = 0;
	private levelSamples = 0;

	/** Smoothed wall pressure per side (impulse per tick per unit wall length). */
	private pressure = { left: 0, right: 0 };
	private pressureSamples = 0;
	private impulse = { left: 0, right: 0 };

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
		this.tickCount = 0;
		this.bigCount = 0;
		this.trailStride = 1;
		this.trails = [];
		this.brownStarts = [];
		this.boxLeft = 0;
		this.boxRight = this.width;
		this.wallPresent = true;
		this.membraneX = this.width / 2;
		this.membraneV = 0;
		this.membraneOpen = false;
		this.surfaceV = 0;
		this.rates = { leftToRight: 0, rightToLeft: 0 };
		this.levelDiffAvg = 0;
		this.levelSamples = 0;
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

	/** Osmosis with liquid levels: replace the lower part of the divider by the membrane. */
	openMembrane(): void {
		if (this.mode !== 'osmosisLevel' || this.membraneOpen) return;
		this.membraneOpen = true;
		this.waterRightAtOpening = this.countWater('right');
		this.rates = { leftToRight: 0, rightToLeft: 0 };
		this.levelSamples = 0;
	}

	/** x position of the divider that splits the box into left/right for statistics. */
	get dividerX(): number {
		return this.mode === 'osmosis' ? this.membraneX : this.width / 2;
	}

	/** y coordinate of the top of the membrane (osmosisLevel); solid wall above. */
	get membraneTop(): number {
		return this.height * (1 - LEVEL_MEMBRANE_FRACTION);
	}

	/** Liquid height above the floor on each side (osmosisLevel). */
	get levels(): { left: number; right: number } {
		return { ...this.heights };
	}

	get temperatureK(): number {
		if (this.particles.length === 0) return 0;
		let ke = 0;
		for (const p of this.particles) ke += 0.5 * p.m * (p.vx * p.vx + p.vy * p.vy);
		return ke / this.particles.length / KE_PER_KELVIN;
	}

	setTargetTemperature(kelvin: number): void {
		this.targetTemperatureK = Math.max(0, kelvin);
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

		this.impulse = { left: 0, right: 0 };
		this.crossings = { leftToRight: 0, rightToLeft: 0 };
		const level = this.mode === 'osmosisLevel';
		const substeps = level ? LEVEL_SUBSTEPS : 1;
		for (let s = 0; s < substeps; s++) this.substep(1 / substeps);
		if (level && this.membraneOpen) this.moveSurfaces();

		this.updatePressure();
		if (level) this.updateLevelStats();

		// Trails of the large particles
		if (this.mode === 'brown' && this.tickCount % this.trailStride === 0) {
			for (let i = 0; i < this.bigCount; i++) {
				const big = this.particles[i];
				this.trails[i].push({ x: big.x, y: big.y });
			}
			this.limitTrails();
		}
	}

	private substep(f: number): void {
		const divider = this.dividerX;
		const sideBefore = this.particles.map((p) => p.x < divider);

		// 1. Move
		for (const p of this.particles) {
			p.x += p.vx * f;
			p.y += p.vy * f;
		}

		// 2. Particle–particle collisions
		this.collide();

		// 3. Outer walls. Walls are enforced after collisions so overlap correction can
		//    never push a particle through.
		this.bounceOuterWalls(divider);

		// 4. Divider and surfaces
		if (this.mode === 'diffusion' && this.wallPresent) {
			this.particles.forEach((p, i) => this.keepOnSide(p, sideBefore[i], this.width / 2));
		} else if (this.mode === 'osmosis') {
			this.updateMembrane();
		} else if (this.mode === 'osmosisLevel') {
			this.updateLevelDivider(sideBefore);
			this.bounceSurfaces();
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

	getState(): MotionState {
		const divider = this.dividerX;
		let aLeft = 0, aTotal = 0, bRight = 0, bTotal = 0, waterLeft = 0, waterRight = 0;
		let foreignLeft = 0, foreignRight = 0;
		for (const p of this.particles) {
			const left = p.x < divider;
			if (p.species === 'A') { aTotal++; if (left) aLeft++; }
			else if (p.species === 'B') { bTotal++; if (!left) bRight++; }
			else if (p.species === 'water') {
				if (left) { waterLeft++; if (p.origin === 'right') foreignLeft++; }
				else { waterRight++; if (p.origin === 'left') foreignRight++; }
			}
		}
		const level = this.mode === 'osmosisLevel';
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
			levelLeft: level ? this.heights.left : 0,
			levelRight: level ? this.heights.right : 0,
			levelStart: this.levelStart,
			membraneOpen: this.membraneOpen,
			membraneTop: this.membraneTop,
			levelDiffAvg: this.levelDiffAvg,
			overpressure: (this.pressure.right - this.pressure.left) * 1000,
			counterPressure: LEVEL_HYDROSTATIC * (this.heights.right - this.heights.left) * 1000,
			rateLeftToRight: this.rates.leftToRight,
			rateRightToLeft: this.rates.rightToLeft,
			netTransfer: level && this.membraneOpen ? waterRight - this.waterRightAtOpening : 0,
			foreignWaterLeftPct: waterLeft ? (100 * foreignLeft) / waterLeft : 0,
			foreignWaterRightPct: waterRight ? (100 * foreignRight) / waterRight : 0,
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
		if (species === 'water') p.origin = x < this.width / 2 ? 'left' : 'right';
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

	// ---------------------------------------------------------------- thermostat and pressure

	/**
	 * Gently rescale velocities toward the target temperature. Containers that cannot exchange
	 * energy (closed divider, and always the two liquid containers) each get their own heat
	 * bath; otherwise a single shared thermostat would let one side stay warmer for good.
	 */
	private applyThermostat(): void {
		if (this.particles.length === 0) return;
		const separate = this.mode === 'osmosisLevel' || (this.mode === 'diffusion' && this.wallPresent);
		if (!separate) {
			this.thermostatGroup(this.particles);
			return;
		}
		const mid = this.width / 2;
		this.thermostatGroup(this.particles.filter((p) => p.x < mid));
		this.thermostatGroup(this.particles.filter((p) => p.x >= mid));
	}

	private thermostatGroup(group: MotionParticle[]): void {
		if (group.length === 0) return;
		let ke = 0;
		for (const p of group) ke += 0.5 * p.m * (p.vx * p.vx + p.vy * p.vy);
		const current = ke / group.length / KE_PER_KELVIN;
		const target = this.targetTemperatureK;
		if (current < 1e-6) {
			// Frozen system being heated: give particles fresh random velocities.
			if (target > 0) {
				for (const p of group) {
					const [vx, vy] = this.thermalVelocity(p.m);
					p.vx = vx * 0.05;
					p.vy = vy * 0.05;
				}
			}
			return;
		}
		const scale2 = 1 + THERMOSTAT_COUPLING * (target / current - 1);
		const scale = Math.min(1.1, Math.max(0.9, Math.sqrt(Math.max(0, scale2))));
		for (const p of group) {
			p.vx *= scale;
			p.vy *= scale;
		}
	}

	/** Turn this tick's wall impulses into a smoothed pressure per side. */
	private updatePressure(): void {
		const H = this.height;
		const divider = this.dividerX;
		let lenLeft: number, lenRight: number, smoothing: number;
		if (this.mode === 'osmosisLevel') {
			// outer wall + floor + surface of each container
			lenLeft = this.heights.left + 2 * (divider - this.boxLeft);
			lenRight = this.heights.right + 2 * (this.boxRight - divider);
			smoothing = LEVEL_SMOOTHING;
		} else {
			// one vertical wall + top/bottom pieces
			lenLeft = H + 2 * (divider - this.boxLeft);
			lenRight = H + 2 * (this.boxRight - divider);
			smoothing = PRESSURE_SMOOTHING;
		}
		// Running average at first, then an exponential moving average.
		this.pressureSamples++;
		const a = Math.max(smoothing, 1 / this.pressureSamples);
		this.pressure.left += a * (this.impulse.left / lenLeft - this.pressure.left);
		this.pressure.right += a * (this.impulse.right / lenRight - this.pressure.right);
	}

	// ---------------------------------------------------------------- walls

	private bounceOuterWalls(divider: number): void {
		const L = this.boxLeft;
		const W = this.boxRight;
		const H = this.height;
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
				if (p.x < divider) this.impulse.left += impulse;
				else this.impulse.right += impulse;
			}
		}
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

	// ---------------------------------------------------------------- osmosis (movable membrane)

	/**
	 * Gas osmosis: a semi-permeable membrane lets the small particles (helium, species 'water')
	 * through; the large ones (air, species 'solute') bounce off it. The membrane is held by a
	 * spring (an elastic skin); the air particles push it toward the helium side, so the mixture
	 * expands and helium flows in.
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

	private setupLevels(): void {
		const s = this.settings;
		const H = this.height;
		const mid = this.width / 2;
		this.boxLeft = LEVEL_BOX_LEFT;
		this.boxRight = LEVEL_BOX_RIGHT;
		this.heights = { left: LEVEL_START_HEIGHT, right: LEVEL_START_HEIGHT };
		this.levelStart = LEVEL_START_HEIGHT;

		// Same area fraction on both sides; the dissolved particles take the place of water.
		// A small measured correction makes both closed containers start at equal pressure.
		const waterArea = Math.PI * LEVEL_WATER_RADIUS ** 2;
		const soluteArea = Math.PI * LEVEL_SOLUTE_RADIUS ** 2;
		const width = mid - this.boxLeft;
		const liquidArea = LEVEL_AREA_FRACTION * width * LEVEL_START_HEIGHT;
		const solute = Math.max(0, Math.round(s.levelSoluteCount));
		const waterLeft = Math.round(liquidArea / waterArea);
		const waterRight = Math.round((liquidArea - solute * soluteArea) / waterArea + LEVEL_BALANCE_PER_SOLUTE * solute);

		this.fillLattice(this.boxLeft, mid, H - LEVEL_START_HEIGHT, [{ species: 'water', count: waterLeft }]);
		this.fillLattice(mid, this.boxRight, H - LEVEL_START_HEIGHT, [
			{ species: 'water', count: waterRight },
			{ species: 'solute', count: solute }
		]);

		// Let the closed containers settle so the start is a relaxed liquid at equal pressure.
		for (let i = 0; i < LEVEL_SETTLE_TICKS; i++) this.step();
		this.tickCount = 0;
		this.levelSamples = 0;
	}

	/** Fill a container from the floor up on a hexagonal lattice, species shuffled. */
	private fillLattice(x0: number, x1: number, yTop: number, groups: { species: MotionSpecies; count: number }[]): void {
		const H = this.height;
		const items: MotionSpecies[] = groups.flatMap((g) => Array(g.count).fill(g.species));
		for (let i = items.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[items[i], items[j]] = [items[j], items[i]];
		}
		const area = (x1 - x0) * (H - yTop);
		const a = Math.sqrt((2 * area) / (Math.sqrt(3) * items.length)) * 0.995;
		const points: [number, number][] = [];
		for (let row = 0; points.length < items.length; row++) {
			const y = H - a / 2 - (row * a * Math.sqrt(3)) / 2;
			if (y < LEVEL_WATER_RADIUS) break;
			for (let x = x0 + a / 2 + ((row % 2) * a) / 2; x < x1 - a / 2 + 1 && points.length < items.length; x += a) {
				points.push([x, y]);
			}
		}
		items.forEach((species, i) => {
			const [x, y] = points[i % points.length];
			if (species === 'solute') this.spawn('solute', x, y, LEVEL_SOLUTE_RADIUS, LEVEL_SOLUTE_MASS);
			else this.spawn('water', x, y, LEVEL_WATER_RADIUS, WATER_MASS);
		});
	}

	private countWater(side: Side): number {
		const mid = this.width / 2;
		return this.particles.filter((p) => p.species === 'water' && (p.x < mid) === (side === 'left')).length;
	}

	/**
	 * Divider between the containers: a solid wall, except that once inserted the membrane
	 * in its lower part lets water through (dissolved particles bounce off it).
	 */
	private updateLevelDivider(sideBefore: boolean[]): void {
		const X = this.width / 2;
		const top = this.membraneTop;
		this.particles.forEach((p, i) => {
			const wasLeft = sideBefore[i];
			const nowLeft = p.x < X;
			if (nowLeft === wasLeft && Math.abs(p.x - X) >= p.r) return;
			const passes = this.membraneOpen && p.species === 'water' && p.y - p.r >= top;
			if (passes) {
				if (nowLeft !== wasLeft) {
					if (wasLeft) this.crossings.leftToRight++;
					else this.crossings.rightToLeft++;
				}
				return;
			}
			this.keepOnSide(p, wasLeft, X);
		});
	}

	/** Particles bounce off the liquid surfaces; their hits push the surfaces. */
	private bounceSurfaces(): void {
		const H = this.height;
		const mid = this.width / 2;
		const M = LEVEL_SURFACE_MASS;
		const moving = this.membraneOpen;
		for (const p of this.particles) {
			const left = p.x < mid;
			const surfaceY = H - (left ? this.heights.left : this.heights.right);
			if (p.y - p.r >= surfaceY) continue;
			p.y = surfaceY + p.r;
			// Vertical velocity of this surface (+y = down): the right one rises with surfaceV.
			const V = moving ? (left ? this.surfaceV : -this.surfaceV) : 0;
			if (p.vy - V >= 0) continue;
			const before = p.vy;
			if (!moving) {
				p.vy = 2 * V - p.vy;
			} else {
				const m = p.m;
				const newV = ((M - m) * V + 2 * m * p.vy) / (m + M);
				p.vy = ((m - M) * p.vy + 2 * M * V) / (m + M);
				this.surfaceV = left ? newV : -newV;
			}
			const impulse = p.m * Math.abs(p.vy - before);
			if (left) this.impulse.left += impulse;
			else this.impulse.right += impulse;
		}
	}

	/**
	 * The surfaces are coupled like a U-tube: when the solution side rises, the water side
	 * falls by the same amount, so the total volume stays exactly constant. The higher
	 * column presses back with ρ·g·Δh.
	 */
	private moveSurfaces(): void {
		const width = this.width / 2 - this.boxLeft;
		const dh = this.heights.right - this.heights.left;
		this.surfaceV += (-LEVEL_HYDROSTATIC * dh * width) / LEVEL_SURFACE_MASS;
		this.surfaceV *= LEVEL_SURFACE_DAMPING;
		this.heights.right += this.surfaceV;
		this.heights.left -= this.surfaceV;
	}

	private updateLevelStats(): void {
		this.levelSamples++;
		const a = Math.max(LEVEL_SMOOTHING, 1 / this.levelSamples);
		const perSecond = DEFAULT_HERTZ;
		this.rates.leftToRight += a * (this.crossings.leftToRight * perSecond - this.rates.leftToRight);
		this.rates.rightToLeft += a * (this.crossings.rightToLeft * perSecond - this.rates.rightToLeft);
		this.levelDiffAvg += a * (this.heights.right - this.heights.left - this.levelDiffAvg);
	}

	// ---------------------------------------------------------------- collisions

	/** Particles on opposite sides of a divider only meet through an open membrane. */
	private separated(a: MotionParticle, b: MotionParticle): boolean {
		const mid = this.width / 2;
		if ((a.x < mid) === (b.x < mid)) return false;
		if (this.mode === 'diffusion') return this.wallPresent;
		if (this.mode !== 'osmosisLevel') return false;
		const top = this.membraneTop;
		const throughMembrane = this.membraneOpen && a.species === 'water' && b.species === 'water'
			&& a.y - a.r >= top && b.y - b.r >= top;
		return !throughMembrane;
	}

	private collide(): void {
		const n = this.particles.length;
		const cols = this.gridCols;
		const rows = this.gridRows;
		if (this.cellNext.length < n) this.cellNext = new Int32Array(n * 2);
		const head = this.cellHead;
		const next = this.cellNext;
		head.fill(-1);
		const checkDivider = this.mode === 'osmosisLevel' || (this.mode === 'diffusion' && this.wallPresent);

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
						const b = this.particles[j];
						if (checkDivider && this.separated(a, b)) continue;
						this.resolve(a, b);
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
