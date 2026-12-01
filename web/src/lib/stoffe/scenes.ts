/**
 * Particle pictures of pure substances and mixtures ("Reinstoffe und Gemische").
 * Each scene is a small set of dots that move according to their state of matter:
 * solids vibrate around fixed places, liquids slide past each other, gases fly freely.
 */

export type Motion = 'solid' | 'liquid' | 'gas';

export interface Dot {
	x: number;
	y: number;
	/** Rest position (solid) or offset from the cluster centre (cluster members). */
	ax: number;
	ay: number;
	vx: number;
	vy: number;
	r: number;
	color: string;
	motion: Motion;
	/** Index into `clusters` for droplets, grains and bubbles. */
	cluster?: number;
}

export interface Cluster {
	x: number;
	y: number;
	vx: number;
	vy: number;
	r: number;
	/** How the whole droplet/grain/bubble drifts. */
	motion: Motion;
	/** Bubbles are hollow: the surrounding liquid stays out and an outline is drawn. */
	hollow: boolean;
	/** Mass for collisions with gas particles (gas particle = 1). */
	mass: number;
	outline?: string;
}

export interface Scene {
	w: number;
	h: number;
	dots: Dot[];
	clusters: Cluster[];
}

export const SCENE_W = 320;
export const SCENE_H = 200;

export const COLORS = {
	copper: '#c87533',
	zinc: '#b8bcc2',
	water: '#5dade2',
	sodium: '#af7ac5',
	chloride: '#58d68d',
	fat: '#f7dc6f',
	clay: '#8d6e63',
	air: '#aab7b8',
	soot: '#4d4d4d',
	quartz: '#d5d8dc',
	feldspar: '#e8a0a0',
	mica: '#2c3e50'
};

// ---------------------------------------------------------------- random helpers

/** Small deterministic PRNG so a scene looks the same every time it is built. */
export function rng(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function shuffle<T>(items: T[], rand: () => number): T[] {
	for (let i = items.length - 1; i > 0; i--) {
		const j = Math.floor(rand() * (i + 1));
		[items[i], items[j]] = [items[j], items[i]];
	}
	return items;
}

// ---------------------------------------------------------------- building blocks

/** Hexagonal lattice points filling the scene (or a circle, if given). */
export function latticePoints(spacing: number, circle?: { x: number; y: number; r: number }): [number, number][] {
	const pts: [number, number][] = [];
	const rowH = (spacing * Math.sqrt(3)) / 2;
	const x0 = circle ? circle.x - circle.r : spacing / 2;
	const x1 = circle ? circle.x + circle.r : SCENE_W - spacing / 2;
	const y0 = circle ? circle.y - circle.r : spacing / 2;
	const y1 = circle ? circle.y + circle.r : SCENE_H - spacing / 2;
	for (let row = 0, y = y0; y <= y1 + 1e-9; row++, y = y0 + row * rowH) {
		for (let x = x0 + (row % 2) * (spacing / 2); x <= x1 + 1e-9; x += spacing) {
			if (circle && (x - circle.x) ** 2 + (y - circle.y) ** 2 > (circle.r - spacing / 3) ** 2) continue;
			pts.push([x, y]);
		}
	}
	return pts;
}

function solidDot(x: number, y: number, r: number, color: string): Dot {
	return { x, y, ax: x, ay: y, vx: 0, vy: 0, r, color, motion: 'solid' };
}

/** Gas particles: speed spread like a 2D Maxwell distribution (mean ≈ 1.25 px per frame). */
const GAS_SIGMA = 1;
/** Mass of one particle inside a droplet or grain, relative to a gas particle. */
const CLUSTER_MEMBER_MASS = 4;

function gaussian(rand: () => number): number {
	const u = 1 - rand();
	return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

function freeDot(x: number, y: number, r: number, color: string, motion: Motion, rand: () => number): Dot {
	if (motion === 'gas') {
		return { x, y, ax: 0, ay: 0, vx: GAS_SIGMA * gaussian(rand), vy: GAS_SIGMA * gaussian(rand), r, color, motion };
	}
	return { x, y, ax: 0, ay: 0, vx: (rand() - 0.5) * 0.4, vy: (rand() - 0.5) * 0.4, r, color, motion };
}

/** Place clusters without overlapping each other. */
function placeClusters(
	count: number, rMin: number, rMax: number, motion: Motion, hollow: boolean, rand: () => number, outline?: string
): Cluster[] {
	const clusters: Cluster[] = [];
	for (let i = 0; i < count; i++) {
		const r = rMin + rand() * (rMax - rMin);
		let x = 0, y = 0;
		for (let attempt = 0; attempt < 200; attempt++) {
			x = r + 4 + rand() * (SCENE_W - 2 * r - 8);
			y = r + 4 + rand() * (SCENE_H - 2 * r - 8);
			if (clusters.every((c) => (c.x - x) ** 2 + (c.y - y) ** 2 > (c.r + r + 6) ** 2)) break;
		}
		clusters.push({ x, y, vx: 0, vy: 0, r, motion, hollow, outline, mass: Infinity });
	}
	return clusters;
}

/** Fill each cluster with packed dots that move with it. */
function fillClusters(scene: Scene, first: number, spacing: number, r: number, color: string): void {
	for (let ci = first; ci < scene.clusters.length; ci++) {
		const c = scene.clusters[ci];
		const members = latticePoints(spacing, c);
		for (const [x, y] of members) {
			scene.dots.push({ x, y, ax: x - c.x, ay: y - c.y, vx: 0, vy: 0, r, color, motion: 'solid', cluster: ci });
		}
		// droplets and grains are much heavier than a gas particle
		c.mass = members.length * CLUSTER_MEMBER_MASS;
	}
}

/** Random free dots outside all clusters. */
function fillFree(scene: Scene, count: number, r: number, color: string, motion: Motion, rand: () => number): void {
	let placed = 0;
	for (let attempt = 0; placed < count && attempt < count * 50; attempt++) {
		const x = r + rand() * (SCENE_W - 2 * r);
		const y = r + rand() * (SCENE_H - 2 * r);
		if (scene.clusters.some((c) => (c.x - x) ** 2 + (c.y - y) ** 2 < (c.r + r) ** 2)) continue;
		scene.dots.push(freeDot(x, y, r, color, motion, rand));
		placed++;
	}
}

/**
 * Fill the free space with a dense liquid: lattice spacing just above the particle
 * diameter, slightly jittered, skipping droplets/grains/bubbles. `pick` chooses the
 * particle kind for each place (used to mix in ions).
 */
function fillLiquid(
	scene: Scene, r: number, rand: () => number,
	pick: (i: number) => { r: number; color: string } = () => ({ r, color: COLORS.water })
): void {
	const spacing = 2 * r + 2;
	let i = 0;
	for (const [lx, ly] of latticePoints(spacing)) {
		const x = lx + (rand() - 0.5) * 2;
		const y = ly + (rand() - 0.5) * 2;
		const kind = pick(i);
		if (scene.clusters.some((c) => (c.x - x) ** 2 + (c.y - y) ** 2 < (c.r + kind.r + 1) ** 2)) continue;
		scene.dots.push(freeDot(x, y, kind.r, kind.color, 'liquid', rand));
		i++;
	}
}

function emptyScene(): Scene {
	return { w: SCENE_W, h: SCENE_H, dots: [], clusters: [] };
}

// ---------------------------------------------------------------- scenes

/** Copper: one kind of particle in a regular lattice. */
export function pureSubstance(): Scene {
	const scene = emptyScene();
	for (const [x, y] of latticePoints(15)) scene.dots.push(solidDot(x, y, 6.8, COLORS.copper));
	return scene;
}

/**
 * Brass: zinc atoms take random places in the copper lattice (substitutional alloy).
 * `zincFraction` 0…1 sets exactly that share of lattice sites to zinc.
 */
export function alloy(zincFraction: number, seed = 1): Scene {
	const rand = rng(seed);
	const scene = emptyScene();
	const pts = latticePoints(15);
	const zinc = Math.round(Math.max(0, Math.min(1, zincFraction)) * pts.length);
	const kinds = shuffle(pts.map((_, i) => i < zinc), rand);
	pts.forEach(([x, y], i) => scene.dots.push(solidDot(x, y, kinds[i] ? 7.1 : 6.8, kinds[i] ? COLORS.zinc : COLORS.copper)));
	return scene;
}

/** Salt water: sodium and chloride ions spread evenly between the water particles. */
export function solution(seed = 2): Scene {
	const rand = rng(seed);
	const scene = emptyScene();
	// every ~18th place holds an ion, alternating sodium and chloride, spread over the whole liquid
	const ions = new Set<number>();
	for (let k = 0; k < 20; k++) ions.add(Math.floor(rand() * 400));
	let n = 0;
	fillLiquid(scene, 5, rand, (i) => {
		if (!ions.has(i)) return { r: 5, color: COLORS.water };
		return n++ % 2 === 0 ? { r: 3.5, color: COLORS.sodium } : { r: 6, color: COLORS.chloride };
	});
	return scene;
}

/** Milk: fat droplets in water. */
export function emulsion(seed = 3): Scene {
	const rand = rng(seed);
	const scene = emptyScene();
	scene.clusters = placeClusters(5, 16, 24, 'liquid', false, rand);
	fillClusters(scene, 0, 8, 3.8, COLORS.fat);
	fillLiquid(scene, 5, rand);
	return scene;
}

/** Muddy water: small solid grains of clay in water. */
export function suspension(seed = 4): Scene {
	const rand = rng(seed);
	const scene = emptyScene();
	scene.clusters = placeClusters(6, 11, 17, 'liquid', false, rand);
	fillClusters(scene, 0, 7.5, 3.6, COLORS.clay);
	fillLiquid(scene, 5, rand);
	return scene;
}

/** Shaving foam: gas bubbles in a liquid. */
export function foam(seed = 5): Scene {
	const rand = rng(seed);
	const scene = emptyScene();
	scene.clusters = placeClusters(7, 18, 28, 'solid', true, rand, 'rgba(255,255,255,0.55)');
	for (let ci = 0; ci < scene.clusters.length; ci++) {
		const c = scene.clusters[ci];
		for (let k = 0; k < 3; k++) {
			const a = rand() * Math.PI * 2;
			const d = rand() * (c.r - 6);
			scene.dots.push({
				x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d, ax: 0, ay: 0,
				vx: GAS_SIGMA * gaussian(rand), vy: GAS_SIGMA * gaussian(rand), r: 3, color: COLORS.air, motion: 'gas', cluster: ci
			});
		}
	}
	fillLiquid(scene, 4.5, rand, () => ({ r: 4.5, color: '#ecf0f1' }));
	return scene;
}

/** Fog: water droplets floating in air. */
export function fog(seed = 6): Scene {
	const rand = rng(seed);
	const scene = emptyScene();
	scene.clusters = placeClusters(6, 9, 13, 'gas', false, rand);
	fillClusters(scene, 0, 6.5, 3.2, COLORS.water);
	fillFree(scene, 26, 3.2, COLORS.air, 'gas', rand);
	return scene;
}

/** Smoke: tiny solid soot grains floating in air. */
export function smoke(seed = 7): Scene {
	const rand = rng(seed);
	const scene = emptyScene();
	scene.clusters = placeClusters(7, 7, 11, 'gas', false, rand);
	fillClusters(scene, 0, 6, 2.9, COLORS.soot);
	fillFree(scene, 26, 3.2, COLORS.air, 'gas', rand);
	return scene;
}

/** Granite: grains of three different minerals packed together. */
export function mixtureOfSolids(seed = 8): Scene {
	const rand = rng(seed);
	const scene = emptyScene();
	const minerals = [COLORS.quartz, COLORS.feldspar, COLORS.mica];
	// grain centres; every lattice site belongs to the nearest centre (Voronoi cells)
	const centres = Array.from({ length: 11 }, (_, i) => ({
		x: rand() * SCENE_W,
		y: rand() * SCENE_H,
		color: minerals[i % minerals.length]
	}));
	for (const [x, y] of latticePoints(13)) {
		let best = centres[0];
		let bestD = Infinity;
		for (const c of centres) {
			const d = (c.x - x) ** 2 + (c.y - y) ** 2;
			if (d < bestD) { bestD = d; best = c; }
		}
		scene.dots.push(solidDot(x, y, 5.8, best.color));
	}
	return scene;
}

// ---------------------------------------------------------------- animation

/**
 * Advance a scene by one animation frame.
 * - Solids vibrate around their place.
 * - Liquid particles are jostled by their close neighbours all the time (random kicks,
 *   pushed apart where they overlap), so they slide past each other.
 * - Gas particles fly in straight lines at constant speed and only change course when they
 *   hit a wall, another gas particle or a droplet/grain (elastic collisions). Droplets and
 *   grains floating in a gas are moved only by these hits: Brownian motion.
 */
export function stepScene(scene: Scene, rand: () => number = Math.random): void {
	const { w, h } = scene;
	separateFreeDots(scene);

	for (const c of scene.clusters) {
		if (c.motion === 'solid') continue;
		if (c.motion === 'liquid') {
			c.vx = (c.vx + (rand() - 0.5) * 0.02) * 0.98;
			c.vy = (c.vy + (rand() - 0.5) * 0.02) * 0.98;
		}
		c.x += c.vx;
		c.y += c.vy;
		bounceWalls(c, c.r + 2, w, h);
	}

	for (const d of scene.dots) {
		const c = d.cluster !== undefined ? scene.clusters[d.cluster] : undefined;
		if (d.motion === 'solid') {
			// vibrate around the rest position (in the lattice or inside its droplet/grain)
			const bx = c ? c.x + d.ax : d.ax;
			const by = c ? c.y + d.ay : d.ay;
			d.vx = (d.vx + (rand() - 0.5) * 0.5) * 0.7;
			d.vy = (d.vy + (rand() - 0.5) * 0.5) * 0.7;
			d.x = bx + d.vx;
			d.y = by + d.vy;
			continue;
		}
		if (d.motion === 'gas') {
			d.x += d.vx;
			d.y += d.vy;
			if (c) bounceInside(d, c);
			else bounceWalls(d, d.r, w, h);
			continue;
		}
		// liquid
		d.vx = (d.vx + (rand() - 0.5) * 0.25) * 0.9;
		d.vy = (d.vy + (rand() - 0.5) * 0.25) * 0.9;
		d.x += d.vx;
		d.y += d.vy;
		bounceWalls(d, d.r, w, h);
		// liquid particles stay outside droplets, grains and bubbles
		for (const o of scene.clusters) {
			const dx = d.x - o.x, dy = d.y - o.y;
			const dist = Math.hypot(dx, dy) || 1;
			const min = o.r + d.r;
			if (dist < min) {
				d.x = o.x + (dx / dist) * min;
				d.y = o.y + (dy / dist) * min;
				const vn = (d.vx * dx + d.vy * dy) / dist;
				if (vn < 0) {
					d.vx -= (2 * vn * dx) / dist;
					d.vy -= (2 * vn * dy) / dist;
				}
			}
		}
	}

	collideGas(scene);
}

/** Reflect off the walls of the picture (keeping speed). */
function bounceWalls(p: { x: number; y: number; vx: number; vy: number }, margin: number, w: number, h: number): void {
	if (p.x < margin) { p.x = 2 * margin - p.x; p.vx = Math.abs(p.vx); }
	else if (p.x > w - margin) { p.x = 2 * (w - margin) - p.x; p.vx = -Math.abs(p.vx); }
	if (p.y < margin) { p.y = 2 * margin - p.y; p.vy = Math.abs(p.vy); }
	else if (p.y > h - margin) { p.y = 2 * (h - margin) - p.y; p.vy = -Math.abs(p.vy); }
}

/** Gas trapped in a bubble reflects off the bubble wall (keeping speed). */
function bounceInside(d: Dot, c: Cluster): void {
	const dx = d.x - c.x, dy = d.y - c.y;
	const dist = Math.hypot(dx, dy) || 1;
	const max = c.r - d.r - 1;
	if (dist <= max) return;
	const nx = dx / dist, ny = dy / dist;
	d.x = c.x + nx * max;
	d.y = c.y + ny * max;
	const vn = d.vx * nx + d.vy * ny;
	if (vn > 0) {
		d.vx -= 2 * vn * nx;
		d.vy -= 2 * vn * ny;
	}
}

/** Elastic collisions of free gas particles with each other and with droplets/grains. */
function collideGas(scene: Scene): void {
	const gas = scene.dots.filter((d) => d.motion === 'gas' && d.cluster === undefined);
	for (let i = 0; i < gas.length; i++) {
		const a = gas[i];
		// with other gas particles (equal mass: exchange the velocity along the line of centres)
		for (let j = i + 1; j < gas.length; j++) {
			const b = gas[j];
			const dx = a.x - b.x, dy = a.y - b.y;
			const dist = Math.hypot(dx, dy);
			const min = a.r + b.r;
			if (dist >= min || dist === 0) continue;
			const nx = dx / dist, ny = dy / dist;
			const vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
			if (vn < 0) {
				a.vx -= vn * nx; a.vy -= vn * ny;
				b.vx += vn * nx; b.vy += vn * ny;
			}
			const push = (min - dist) / 2;
			a.x += nx * push; a.y += ny * push;
			b.x -= nx * push; b.y -= ny * push;
		}
		// with droplets and grains (much heavier)
		for (const c of scene.clusters) {
			if (c.hollow) continue;
			const dx = a.x - c.x, dy = a.y - c.y;
			const dist = Math.hypot(dx, dy);
			const min = c.r + a.r;
			if (dist >= min || dist === 0) continue;
			const nx = dx / dist, ny = dy / dist;
			a.x = c.x + nx * min;
			a.y = c.y + ny * min;
			const vn = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
			if (vn >= 0) continue;
			if (!Number.isFinite(c.mass) || c.motion === 'solid') {
				a.vx -= 2 * vn * nx;
				a.vy -= 2 * vn * ny;
				continue;
			}
			const j = (-2 * vn) / (1 + 1 / c.mass);
			a.vx += j * nx; a.vy += j * ny;
			c.vx -= (j / c.mass) * nx; c.vy -= (j / c.mass) * ny;
		}
	}
}

/** Liquid particles push each other apart, so a liquid stays dense but does not pile up. */
function separateFreeDots(scene: Scene): void {
	const CELL = 14;
	const cols = Math.ceil(scene.w / CELL) + 1;
	const grid = new Map<number, Dot[]>();
	const free = scene.dots.filter((d) => d.motion === 'liquid' && d.cluster === undefined);
	for (const d of free) {
		const key = Math.floor(d.y / CELL) * cols + Math.floor(d.x / CELL);
		const cell = grid.get(key);
		if (cell) cell.push(d);
		else grid.set(key, [d]);
	}
	// Collect all corrections first and apply them afterwards. Moving particles in place one
	// after another lets the earlier one in each pair (they are stored in lattice order, from
	// the top left) take the whole push, which made the liquid drift to the top-left corner.
	const shift = free.map(() => ({ x: 0, y: 0 }));
	free.forEach((a, ia) => {
		const cx = Math.floor(a.x / CELL);
		const cy = Math.floor(a.y / CELL);
		for (let dy = -1; dy <= 1; dy++) {
			for (let dx = -1; dx <= 1; dx++) {
				for (const b of grid.get((cy + dy) * cols + cx + dx) ?? []) {
					if (b === a) continue;
					const ddx = a.x - b.x;
					const ddy = a.y - b.y;
					const dist = Math.hypot(ddx, ddy);
					const min = a.r + b.r;
					if (dist >= min || dist === 0) continue;
					// each pair is visited from both sides; each side moves by a quarter of the overlap
					const push = (min - dist) / 4;
					shift[ia].x += (ddx / dist) * push;
					shift[ia].y += (ddy / dist) * push;
				}
			}
		}
	});
	free.forEach((d, i) => {
		d.x += shift[i].x;
		d.y += shift[i].y;
	});
}

export function drawScene(ctx: CanvasRenderingContext2D, scene: Scene, scale: number): void {
	ctx.setTransform(scale, 0, 0, scale, 0, 0);
	ctx.fillStyle = '#1a1a2e';
	ctx.fillRect(0, 0, scene.w, scene.h);
	for (const c of scene.clusters) {
		if (!c.outline) continue;
		ctx.beginPath();
		ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
		ctx.fillStyle = 'rgba(255,255,255,0.04)';
		ctx.fill();
		ctx.lineWidth = 1.5;
		ctx.strokeStyle = c.outline;
		ctx.stroke();
	}
	for (const d of scene.dots) {
		ctx.beginPath();
		ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
		ctx.fillStyle = d.color;
		ctx.fill();
	}
}

// ---------------------------------------------------------------- appearance to the eye

function mix(a: string, b: string, t: number): string {
	const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
	const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
	return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

/** Colour of brass to the eye: copper-red at 0 % zinc, golden yellow from about 35 %. */
export function brassColor(zincFraction: number): string {
	return mix('#b87333', '#d9b44a', Math.min(1, Math.max(0, zincFraction / 0.35)));
}
