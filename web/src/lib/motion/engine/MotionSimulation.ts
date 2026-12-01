import {
	SCREEN_WIDTH, SCREEN_HEIGHT, DEFAULT_HERTZ, DEFAULT_TEMPERATURE_K, KE_PER_KELVIN,
	THERMOSTAT_COUPLING, GRID_CELL,
	BROWN_SMALL_RADIUS, BROWN_SMALL_MASS, BROWN_BIG_RADIUS, BROWN_BIG_MASS,
	DEFAULT_BROWN_SMALL_COUNT, TRAIL_MAX_POINTS,
	DIFF_RADIUS, DIFF_MASS, DEFAULT_DIFF_COUNT,
	WATER_RADIUS, WATER_MASS, SOLUTE_RADIUS, SOLUTE_MASS, DEFAULT_WATER_COUNT, DEFAULT_SOLUTE_COUNT,
	MEMBRANE_MASS, MEMBRANE_DAMPING, DEFAULT_MEMBRANE_STIFFNESS, MEMBRANE_MARGIN, PRESSURE_SMOOTHING
} from './constants';
import type { MotionMode, MotionParticle, MotionSettings, MotionSpecies, MotionState } from './types';

/**
 * Particle motion simulation: Brownian motion, diffusion and osmosis.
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
		diffCountA: DEFAULT_DIFF_COUNT,
		diffCountB: DEFAULT_DIFF_COUNT,
		waterCount: DEFAULT_WATER_COUNT,
		soluteCount: DEFAULT_SOLUTE_COUNT,
		membraneStiffness: DEFAULT_MEMBRANE_STIFFNESS,
		membraneFixed: false
	};

	particles: MotionParticle[] = [];
	private nextId = 0;

	/** Diffusion: whether the separating wall is still in place. */
	wallPresent = true;

	/** Osmosis: membrane position and velocity (x only). */
	membraneX = SCREEN_WIDTH / 2;
	private membraneV = 0;

	/** Brownian motion: path of the big particle and its start position. */
	trail: { x: number; y: number }[] = [];
	private brownStart = { x: 0, y: 0 };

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
		this.trail = [];
		this.wallPresent = true;
		this.membraneX = this.width / 2;
		this.membraneV = 0;
		this.pressure = { left: 0, right: 0 };
		this.pressureSamples = 0;

		const W = this.width;
		const H = this.height;
		const s = this.settings;

		if (this.mode === 'brown') {
			const big = this.spawn('big', W / 2, H / 2, BROWN_BIG_RADIUS, BROWN_BIG_MASS);
			big.vx = 0;
			big.vy = 0;
			this.brownStart = { x: big.x, y: big.y };
			this.trail.push({ x: big.x, y: big.y });
			this.fill('small', s.brownSmallCount, 0, W, BROWN_SMALL_RADIUS, BROWN_SMALL_MASS);
		} else if (this.mode === 'diffusion') {
			this.fill('A', s.diffCountA, 0, W / 2, DIFF_RADIUS, DIFF_MASS);
			this.fill('B', s.diffCountB, W / 2, W, DIFF_RADIUS, DIFF_MASS);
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

	get temperatureK(): number {
		if (this.particles.length === 0) return 0;
		return this.meanKineticEnergy() / KE_PER_KELVIN;
	}

	tick(dt: number): void {
		if (!this.running) return;
		this.simTime += dt;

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
		}

		// 5. Trail of the big particle
		if (this.mode === 'brown') {
			const big = this.particles[0];
			this.trail.push({ x: big.x, y: big.y });
			if (this.trail.length > TRAIL_MAX_POINTS) this.trail.shift();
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
		const big = this.mode === 'brown' ? this.particles[0] : null;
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
			trail: this.trail,
			brownDistance: big ? Math.hypot(big.x - this.brownStart.x, big.y - this.brownStart.y) : 0,
			diffAOnLeftPct: aTotal ? (100 * aLeft) / aTotal : 0,
			diffBOnRightPct: bTotal ? (100 * bRight) / bTotal : 0,
			waterLeft,
			waterRight,
			rightVolumePct: (100 * (this.width - divider)) / this.width,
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

	/** Place `count` particles at random non-overlapping positions within [x0, x1]. */
	private fill(species: MotionSpecies, count: number, x0: number, x1: number, r: number, m: number): void {
		const margin = r + 1;
		for (let i = 0; i < count; i++) {
			let x = 0, y = 0;
			for (let attempt = 0; attempt < 200; attempt++) {
				x = x0 + margin + Math.random() * (x1 - x0 - 2 * margin);
				y = margin + Math.random() * (this.height - 2 * margin);
				if (!this.overlapsAny(x, y, r)) break;
			}
			this.spawn(species, x, y, r, m);
		}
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
		const W = this.width;
		const H = this.height;
		let impulseLeft = 0;
		let impulseRight = 0;
		for (const p of this.particles) {
			const r = p.r;
			let impulse = 0;
			if (p.x - r < 0) {
				p.x = 2 * r - p.x;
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
		const lenLeft = H + 2 * divider;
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
