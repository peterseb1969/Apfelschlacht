/**
 * States of matter: particles that attract each other (Morse potential), heated or cooled
 * at constant power, under a lid that keeps the pressure constant.
 *
 * Units: particle size σ = 1, well depth ε = 1, mass = 1, Boltzmann constant = 1, so the
 * temperature is the mean kinetic energy per particle (2D). y points up, floor at y = 0.
 *
 * Model substances differ only in how far the attraction reaches:
 * - 'liquid':  longer-range attraction → solid, liquid and gas (melts, then boils)
 * - 'dryice':  short-range attraction → no liquid at this pressure (sublimates), like CO₂
 * - 'mixture': like 'liquid', but half the particles attract more weakly → boils over a range
 */

export type Substance = 'liquid' | 'dryice' | 'mixture';
export type PhaseCode = 0 | 1 | 2; // 0 solid, 1 liquid, 2 gas

interface SubstanceSpec {
	/** Morse steepness: larger = shorter-range attraction. */
	a: number;
	dt: number;
	substeps: number;
	/** Attraction strength of the second component (mixture only). */
	weakEpsilon?: number;
}

export const SUBSTANCES: Record<Substance, SubstanceSpec> = {
	liquid: { a: 4, dt: 0.005, substeps: 10 },
	dryice: { a: 12, dt: 0.003, substeps: 16 },
	mixture: { a: 4, dt: 0.005, substeps: 10, weakEpsilon: 0.35 }
};

/** Kelvin per model temperature unit: the liquid model substance boils near 373 K. */
export const KELVIN_PER_UNIT = 550;

export const N_PARTICLES = 300;
export const BOX_WIDTH = 48;
export const BOX_MAX_HEIGHT = 72;
export const DEFAULT_PRESSURE = 0.08;
export const GRAVITY = 0.003;
const LID_MASS = 300;
const START_TEMPERATURE = 0.05;
/** Heat per particle per frame at full heater power. */
export const MAX_HEAT_PER_PARTICLE = 0.0008;
/** The heater pauses above this temperature (the interesting part of the diagram is below). */
export const MAX_KELVIN = 700;
const HISTORY_EVERY = 30;
const CLASSIFY_EVERY = 5;
/** Particles in a connected cluster at least this large count as condensed (solid or liquid). */
const MIN_CLUSTER = 10;
/** Frames between neighbour snapshots for the "does it flow?" test. */
const FLOW_WINDOW = 100;
/** A condensed particle that kept at least this share of its neighbours does not flow: solid. */
const KEPT_NEIGHBOURS_SOLID = 0.85;

export interface HistoryPoint {
	/** Energy added per particle since the start. */
	heat: number;
	/** Temperature in K (smoothed). */
	kelvin: number;
	solid: number;
	liquid: number;
	gas: number;
}

export class PhaseSimulation {
	substance: Substance = 'liquid';
	pressure = DEFAULT_PRESSURE;
	/** −1 … +1: cooling … heating */
	power = 0.5;
	openTop = false;
	running = false;

	n = 0;
	x = new Float64Array(0);
	y = new Float64Array(0);
	vx = new Float64Array(0);
	vy = new Float64Array(0);
	private fx = new Float64Array(0);
	private fy = new Float64Array(0);
	/** Attraction strength per particle (pair strength = geometric mean). */
	eps = new Float64Array(0);
	phase = new Uint8Array(0);

	lidY = 0;
	private lidV = 0;
	heatAdded = 0;
	escaped = 0;
	frame = 0;
	/** True while the heater is paused because MAX_KELVIN was reached. */
	heaterLimited = false;
	private fractionSum = { solid: 0, liquid: 0, gas: 0, samples: 0 };
	history: HistoryPoint[] = [];
	private smoothT = START_TEMPERATURE;
	private startN = N_PARTICLES;
	/** Neighbours of each particle at the last snapshot (by particle id). */
	private refNeighbours: Set<number>[] = [];
	private refFrame = 0;
	/** Stable id per particle (indices shift when particles escape). */
	private ids = new Int32Array(0);

	private a = 4;
	private rc = 2.5;
	private rc2 = 6.25;
	private shift = 0;
	private dt = 0.005;
	private substeps = 10;
	private cellHead = new Int32Array(0);
	private cellNext = new Int32Array(0);
	private cols = 0;
	private rows = 0;

	constructor(substance: Substance = 'liquid') {
		this.setup(substance);
	}

	setup(substance: Substance = this.substance): void {
		this.substance = substance;
		const spec = SUBSTANCES[substance];
		this.a = spec.a;
		this.dt = spec.dt;
		this.substeps = spec.substeps;
		this.rc = 1 + Math.log(2 / 0.005) / this.a; // where the attraction has faded to ~0.5 %
		this.rc2 = this.rc * this.rc;
		this.shift = 0;
		this.shift = this.morse(this.rc);
		this.cols = Math.ceil(BOX_WIDTH / this.rc) + 1;
		this.rows = Math.ceil((BOX_MAX_HEIGHT + 2) / this.rc) + 1;
		this.cellHead = new Int32Array(this.cols * this.rows);

		const n = N_PARTICLES;
		this.n = n;
		this.startN = n;
		this.x = new Float64Array(n);
		this.y = new Float64Array(n);
		this.vx = new Float64Array(n);
		this.vy = new Float64Array(n);
		this.fx = new Float64Array(n);
		this.fy = new Float64Array(n);
		this.eps = new Float64Array(n).fill(1);
		this.phase = new Uint8Array(n);
		this.ids = Int32Array.from({ length: n }, (_, i) => i);
		this.refNeighbours = [];
		this.refFrame = 0;
		this.cellNext = new Int32Array(n);
		this.heatAdded = 0;
		this.escaped = 0;
		this.frame = 0;
		this.heaterLimited = false;
		this.fractionSum = { solid: 0, liquid: 0, gas: 0, samples: 0 };
		this.history = [];
		this.smoothT = START_TEMPERATURE;

		// hexagonal crystal on the floor (spacing = distance of the attraction minimum)
		const spacing = 1;
		const perRow = Math.floor((BOX_WIDTH - 1) / spacing);
		for (let i = 0; i < n; i++) {
			const row = Math.floor(i / perRow);
			const col = i % perRow;
			this.x[i] = 0.6 + col * spacing + (row % 2) * (spacing / 2);
			this.y[i] = 0.6 + (row * spacing * Math.sqrt(3)) / 2;
		}
		if (spec.weakEpsilon !== undefined) {
			// every other particle belongs to the more volatile component
			for (let i = 0; i < n; i += 2) this.eps[i] = spec.weakEpsilon;
		}
		this.lidY = this.y.reduce((m, v) => Math.max(m, v), 0) + 1.2;
		this.lidV = 0;
		this.randomVelocities(START_TEMPERATURE);
		this.computeForces();
		// relax the crystal at low temperature
		for (let f = 0; f < 400; f++) {
			this.integrate();
			this.setTemperature(START_TEMPERATURE);
		}
		this.heatAdded = 0;
		this.classify();
		this.recordHistory();
	}

	get temperature(): number {
		if (this.n === 0) return 0;
		let ke = 0;
		for (let i = 0; i < this.n; i++) ke += 0.5 * (this.vx[i] ** 2 + this.vy[i] ** 2);
		return ke / this.n;
	}

	get kelvin(): number {
		return this.smoothT * KELVIN_PER_UNIT;
	}

	/** One animation frame of simulated time. */
	tick(): void {
		if (!this.running || this.n === 0) return;
		this.frame++;
		this.heaterLimited = this.power > 0 && this.kelvin >= MAX_KELVIN;
		if (!this.heaterLimited) this.heat(this.power * MAX_HEAT_PER_PARTICLE * this.n);
		this.integrate();
		this.smoothT += (this.temperature - this.smoothT) / 60;
		if (this.frame % CLASSIFY_EVERY === 0) {
			this.classify();
			const f = this.fractions;
			this.fractionSum.solid += f.solid;
			this.fractionSum.liquid += f.liquid;
			this.fractionSum.gas += f.gas;
			this.fractionSum.samples++;
		}
		if (this.frame % HISTORY_EVERY === 0) this.recordHistory();
	}

	/** Add (q > 0) or remove (q < 0) energy by scaling all velocities. */
	heat(q: number): void {
		if (q === 0 || this.n === 0) return;
		let ke = 0;
		for (let i = 0; i < this.n; i++) ke += 0.5 * (this.vx[i] ** 2 + this.vy[i] ** 2);
		const target = Math.max(1e-4 * this.n, ke + q);
		const s = Math.sqrt(target / ke);
		for (let i = 0; i < this.n; i++) {
			this.vx[i] *= s;
			this.vy[i] *= s;
		}
		this.heatAdded += target - ke;
	}

	/**
	 * Mixture: share of the more volatile component (weaker attraction) among the gas particles
	 * and among the condensed (solid or liquid) particles. null where there are none.
	 */
	get volatileShare(): { gas: number | null; condensed: number | null } {
		let gas = 0, gasWeak = 0, cond = 0, condWeak = 0;
		for (let i = 0; i < this.n; i++) {
			const weak = this.eps[i] < 1;
			if (this.phase[i] === 2) { gas++; if (weak) gasWeak++; }
			else { cond++; if (weak) condWeak++; }
		}
		return { gas: gas ? gasWeak / gas : null, condensed: cond ? condWeak / cond : null };
	}

	/** Fractions of particles that are solid, liquid and gaseous. */
	get fractions(): { solid: number; liquid: number; gas: number } {
		let s = 0, l = 0, g = 0;
		for (let i = 0; i < this.n; i++) {
			if (this.phase[i] === 0) s++;
			else if (this.phase[i] === 1) l++;
			else g++;
		}
		const n = Math.max(1, this.n);
		return { solid: s / n, liquid: l / n, gas: g / n };
	}

	// ---------------------------------------------------------------- dynamics

	private randomVelocities(T: number): void {
		for (let i = 0; i < this.n; i++) {
			this.vx[i] = gaussian() * Math.sqrt(T);
			this.vy[i] = gaussian() * Math.sqrt(T);
		}
		this.setTemperature(T);
	}

	private setTemperature(T: number): void {
		const cur = this.temperature;
		if (cur <= 0) return;
		const s = Math.sqrt(T / cur);
		for (let i = 0; i < this.n; i++) {
			this.vx[i] *= s;
			this.vy[i] *= s;
		}
	}

	private morse(r: number): number {
		const e = Math.exp(-this.a * (r - 1));
		return (1 - e) ** 2 - 1 - this.shift;
	}

	/** Velocity Verlet for particles and lid, with walls, floor and (optionally) open top. */
	private integrate(): void {
		const dt = this.dt;
		const W = BOX_WIDTH;
		const lidForce = -this.pressure * W;
		for (let s = 0; s < this.substeps; s++) {
			const n = this.n;
			const { x, y, vx, vy, fx, fy } = this;
			for (let i = 0; i < n; i++) {
				vx[i] += 0.5 * dt * fx[i];
				vy[i] += 0.5 * dt * fy[i];
				x[i] += dt * vx[i];
				y[i] += dt * vy[i];
			}
			if (!this.openTop) {
				this.lidV += (0.5 * dt * lidForce) / LID_MASS;
				this.lidY += dt * this.lidV;
				if (this.lidY > BOX_MAX_HEIGHT) {
					this.lidY = BOX_MAX_HEIGHT;
					this.lidV = Math.min(0, this.lidV);
				}
			}
			for (let i = 0; i < n; i++) {
				if (x[i] < 0.5) { x[i] = 1 - x[i]; vx[i] = Math.abs(vx[i]); }
				else if (x[i] > W - 0.5) { x[i] = 2 * (W - 0.5) - x[i]; vx[i] = -Math.abs(vx[i]); }
				if (y[i] < 0.5) { y[i] = 1 - y[i]; vy[i] = Math.abs(vy[i]); }
				if (!this.openTop && y[i] > this.lidY - 0.5) {
					y[i] = this.lidY - 0.5;
					if (vy[i] > this.lidV) {
						const M = LID_MASS, v1 = vy[i], V = this.lidV;
						vy[i] = ((1 - M) * v1 + 2 * M * V) / (1 + M);
						this.lidV = ((M - 1) * V + 2 * v1) / (1 + M);
					}
				}
			}
			if (this.openTop) this.removeEscaped();
			this.computeForces();
			for (let i = 0; i < this.n; i++) {
				vx[i] += 0.5 * dt * fx[i];
				vy[i] += 0.5 * dt * fy[i];
			}
			if (!this.openTop) this.lidV += (0.5 * dt * lidForce) / LID_MASS;
		}
	}

	/** Open container: particles that fly out at the top are gone. */
	private removeEscaped(): void {
		let w = 0;
		for (let i = 0; i < this.n; i++) {
			if (this.y[i] > BOX_MAX_HEIGHT) {
				this.escaped++;
				continue;
			}
			if (w !== i) {
				this.x[w] = this.x[i]; this.y[w] = this.y[i];
				this.vx[w] = this.vx[i]; this.vy[w] = this.vy[i];
				this.fx[w] = this.fx[i]; this.fy[w] = this.fy[i];
				this.eps[w] = this.eps[i]; this.phase[w] = this.phase[i]; this.ids[w] = this.ids[i];
			}
			w++;
		}
		this.n = w;
	}

	private buildCells(): void {
		const { cols, rows, rc } = this;
		this.cellHead.fill(-1);
		for (let i = 0; i < this.n; i++) {
			const cx = Math.min(cols - 1, Math.max(0, Math.floor(this.x[i] / rc)));
			const cy = Math.min(rows - 1, Math.max(0, Math.floor(this.y[i] / rc)));
			const c = cy * cols + cx;
			this.cellNext[i] = this.cellHead[c];
			this.cellHead[c] = i;
		}
	}

	private computeForces(): void {
		const n = this.n;
		const { x, y, fx, fy, eps, cols, rows, rc, a } = this;
		fx.fill(0, 0, n);
		fy.fill(0, 0, n);
		this.buildCells();
		for (let i = 0; i < n; i++) {
			const cx = Math.min(cols - 1, Math.max(0, Math.floor(x[i] / rc)));
			const cy = Math.min(rows - 1, Math.max(0, Math.floor(y[i] / rc)));
			for (let dy = -1; dy <= 1; dy++) {
				const yy = cy + dy;
				if (yy < 0 || yy >= rows) continue;
				for (let dx = -1; dx <= 1; dx++) {
					const xx = cx + dx;
					if (xx < 0 || xx >= cols) continue;
					for (let j = this.cellHead[yy * cols + xx]; j !== -1; j = this.cellNext[j]) {
						if (j <= i) continue;
						const ddx = x[i] - x[j];
						const ddy = y[i] - y[j];
						const r2 = ddx * ddx + ddy * ddy;
						if (r2 >= this.rc2) continue;
						const r = Math.sqrt(Math.max(r2, 0.36));
						const e = Math.exp(-a * (r - 1));
						const strength = eps[i] === eps[j] ? eps[i] : Math.sqrt(eps[i] * eps[j]);
						// F = −dU/dr · r̂ with U = ε[(1 − e)² − 1]
						const f = (-2 * a * strength * (1 - e) * e) / r;
						fx[i] += f * ddx;
						fy[i] += f * ddy;
						fx[j] -= f * ddx;
						fy[j] -= f * ddy;
					}
				}
			}
		}
		for (let i = 0; i < n; i++) fy[i] -= GRAVITY;
	}

	// ---------------------------------------------------------------- measurement

	/**
	 * State of each particle from its neighbourhood:
	 * - gas: not part of a large connected cluster (gas particles fly alone or meet briefly)
	 * - solid: in a cluster and either its neighbours are arranged hexagonally (crystal, or bound
	 *   to crystal particles at its surface) or it keeps its neighbours, i.e. it does not flow
	 *   (an amorphous solid, e.g. where gas particles stuck where they landed)
	 * - liquid: in a cluster, disordered, and it keeps changing neighbours: it flows
	 */
	classify(): void {
		const n = this.n;
		const { x, y, cols, rows, rc } = this;
		this.buildCells();
		const count = new Uint8Array(n);
		const order = new Float64Array(n);
		const parent = new Int32Array(n);
		for (let i = 0; i < n; i++) parent[i] = i;
		const find = (i: number): number => {
			while (parent[i] !== i) {
				parent[i] = parent[parent[i]];
				i = parent[i];
			}
			return i;
		};
		const R2 = 1.35 * 1.35;
		const neighbours: number[][] = Array.from({ length: n }, () => []);
		for (let i = 0; i < n; i++) {
			const cx = Math.min(cols - 1, Math.max(0, Math.floor(x[i] / rc)));
			const cy = Math.min(rows - 1, Math.max(0, Math.floor(y[i] / rc)));
			let re = 0, im = 0, m = 0;
			for (let dy = -1; dy <= 1; dy++) {
				const yy = cy + dy;
				if (yy < 0 || yy >= rows) continue;
				for (let dx = -1; dx <= 1; dx++) {
					const xx = cx + dx;
					if (xx < 0 || xx >= cols) continue;
					for (let j = this.cellHead[yy * cols + xx]; j !== -1; j = this.cellNext[j]) {
						if (j === i) continue;
						const ddx = x[j] - x[i], ddy = y[j] - y[i];
						if (ddx * ddx + ddy * ddy >= R2) continue;
						const ang = 6 * Math.atan2(ddy, ddx);
						re += Math.cos(ang);
						im += Math.sin(ang);
						m++;
						neighbours[i].push(j);
						if (j > i) {
							const ri = find(i), rj = find(j);
							if (ri !== rj) parent[ri] = rj;
						}
					}
				}
			}
			count[i] = m;
			order[i] = m ? Math.hypot(re, im) / m : 0;
		}
		const size = new Int32Array(n);
		for (let i = 0; i < n; i++) size[find(i)]++;

		// crystal interior: ≥ 5 neighbours arranged hexagonally;
		// crystal surface: fewer neighbours, still ordered, bound to ≥ 2 interior particles
		const solid = new Uint8Array(n);
		for (let i = 0; i < n; i++) if (count[i] >= 5 && order[i] > 0.7) solid[i] = 1;
		for (let i = 0; i < n; i++) {
			if (solid[i] || count[i] < 3 || order[i] < 0.5) continue;
			let bound = 0;
			for (const j of neighbours[i]) if (solid[j] === 1) bound++;
			if (bound >= 2) solid[i] = 2;
		}
		// does it flow? compare with the neighbours at the last snapshot
		const haveReference = this.refNeighbours.length > 0;
		const current: Set<number>[] = [];
		for (let i = 0; i < n; i++) {
			const ids = new Set(neighbours[i].map((j) => this.ids[j]));
			current[this.ids[i]] = ids;
			if (solid[i] || !haveReference || count[i] < 3) continue;
			const before = this.refNeighbours[this.ids[i]];
			if (!before || before.size < 3) continue;
			let kept = 0;
			for (const id of before) if (ids.has(id)) kept++;
			if (kept / before.size >= KEPT_NEIGHBOURS_SOLID) solid[i] = 3;
		}
		if (!haveReference || this.frame - this.refFrame >= FLOW_WINDOW) {
			this.refNeighbours = current;
			this.refFrame = this.frame;
		}

		// a loose particle sitting on a crystal (few neighbours, in a mostly crystalline cluster)
		// belongs to the crystal surface, not to a liquid
		const solidInCluster = new Int32Array(n);
		for (let i = 0; i < n; i++) if (solid[i]) solidInCluster[find(i)]++;
		for (let i = 0; i < n; i++) {
			const root = find(i);
			const condensed = size[root] >= MIN_CLUSTER;
			const onCrystal = !solid[i] && count[i] < 4 && solidInCluster[root] > size[root] / 2;
			this.phase[i] = !condensed ? 2 : solid[i] || onCrystal ? 0 : 1;
		}
	}

	private recordHistory(): void {
		// fractions averaged over all classifications since the last point (less noise)
		const s = this.fractionSum;
		const f = s.samples ? { solid: s.solid / s.samples, liquid: s.liquid / s.samples, gas: s.gas / s.samples } : this.fractions;
		this.fractionSum = { solid: 0, liquid: 0, gas: 0, samples: 0 };
		this.history.push({
			heat: this.heatAdded / this.startN,
			kelvin: this.kelvin,
			solid: f.solid,
			liquid: f.liquid,
			gas: f.gas
		});
		if (this.history.length > 4000) this.history = this.history.filter((_, i) => i % 2 === 0);
	}
}

function gaussian(): number {
	const u = 1 - Math.random();
	return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random());
}
