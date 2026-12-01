import type { MotionSpecies, MotionState } from '../engine/types';

export const SPECIES_COLORS: Record<MotionSpecies, string> = {
	small: '#7fb3d5',
	big: '#f4d03f',
	A: '#e74c3c',
	B: '#3498db',
	water: '#5dade2',
	solute: '#f39c12'
};

/** One colour per large Brownian particle; used for the particle, its trail and its chart line. */
export const BIG_COLORS = ['#f4d03f', '#2ecc71', '#e056fd', '#e67e22', '#00bcd4'];

export interface RenderOptions {
	showSmall: boolean;
	showTrail: boolean;
	/** Colour water by the side it started on. */
	colorByOrigin?: boolean;
	originColorLeft?: string;
	originColorRight?: string;
}

export class MotionRenderer {
	private ctx: CanvasRenderingContext2D;

	constructor(private canvas: HTMLCanvasElement) {
		this.ctx = canvas.getContext('2d')!;
	}

	render(state: MotionState, options: RenderOptions): void {
		const ctx = this.ctx;
		const { width: W, height: H } = state;
		const sx = this.canvas.width / W;
		const sy = this.canvas.height / H;

		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.fillStyle = state.mode === 'brown' && !options.showSmall ? '#e8e4d8' : '#1a1a2e';
		ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
		ctx.setTransform(sx, 0, 0, sy, 0, 0);

		if (state.mode === 'osmosis') this.drawOsmosisBackground(state);
		if (state.mode === 'osmosisLevel') this.drawContainers(state);
		if (state.mode === 'brown' && options.showTrail) this.drawTrails(state);

		let bigIndex = 0;
		for (const p of state.particles) {
			if (p.species === 'small' && !options.showSmall) continue;
			ctx.beginPath();
			ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
			if (p.species === 'big') {
				ctx.fillStyle = BIG_COLORS[bigIndex++ % BIG_COLORS.length];
				ctx.fill();
				ctx.lineWidth = 2;
				ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
				ctx.stroke();
			} else if (options.colorByOrigin && p.origin) {
				ctx.fillStyle = (p.origin === 'left' ? options.originColorLeft : options.originColorRight) ?? SPECIES_COLORS.water;
				ctx.fill();
			} else {
				ctx.fillStyle = SPECIES_COLORS[p.species];
				ctx.fill();
			}
		}

		if (state.mode === 'diffusion' && state.wallPresent) this.drawWall(W / 2, H);
		if (state.mode === 'osmosis' && state.dividerX !== null) this.drawMembrane(state.dividerX, 0, H);
		if (state.mode === 'osmosisLevel') this.drawLevelOverlay(state);
	}

	private drawTrails(state: MotionState): void {
		const ctx = this.ctx;
		state.trails.forEach((t, i) => {
			if (t.length < 2) return;
			const color = BIG_COLORS[i % BIG_COLORS.length];
			ctx.beginPath();
			ctx.moveTo(t[0].x, t[0].y);
			for (let k = 1; k < t.length; k++) ctx.lineTo(t[k].x, t[k].y);
			ctx.lineWidth = 2.5;
			ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
			ctx.stroke();
			ctx.lineWidth = 1.5;
			ctx.strokeStyle = color;
			ctx.stroke();
			// start marker
			ctx.beginPath();
			ctx.arc(t[0].x, t[0].y, 5, 0, Math.PI * 2);
			ctx.fillStyle = color;
			ctx.fill();
		});
	}

	private drawWall(x: number, H: number): void {
		const ctx = this.ctx;
		ctx.fillStyle = '#95a5a6';
		ctx.fillRect(x - 3, 0, 6, H);
	}

	private drawOsmosisBackground(state: MotionState): void {
		const ctx = this.ctx;
		const W = state.width;
		const H = state.height;
		const X = state.dividerX ?? W / 2;
		ctx.fillStyle = 'rgba(243, 156, 18, 0.07)';
		ctx.fillRect(X, 0, W - X, H);
		// rest position of the membrane
		ctx.setLineDash([4, 8]);
		ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
		ctx.lineWidth = 1;
		ctx.beginPath();
		ctx.moveTo(W / 2, 0);
		ctx.lineTo(W / 2, H);
		ctx.stroke();
		ctx.setLineDash([]);

		this.label('nur Helium', X / 2, 36);
		this.label('Helium + Luft', X + (W - X) / 2, 36);
	}

	private drawMembrane(x: number, y0: number, y1: number): void {
		const ctx = this.ctx;
		ctx.setLineDash([14, 8]);
		ctx.strokeStyle = '#ecf0f1';
		ctx.lineWidth = 4;
		ctx.beginPath();
		ctx.moveTo(x, y0);
		ctx.lineTo(x, y1);
		ctx.stroke();
		ctx.setLineDash([]);
	}

	/** Liquid fill behind the particles (osmosisLevel). */
	private drawContainers(state: MotionState): void {
		const ctx = this.ctx;
		const { width: W, height: H, boxLeft: L, boxRight: R } = state;
		const mid = W / 2;
		// outside the containers
		ctx.fillStyle = '#111';
		ctx.fillRect(0, 0, L, H);
		ctx.fillRect(R, 0, W - R, H);
		// liquid
		ctx.fillStyle = 'rgba(93, 173, 226, 0.16)';
		ctx.fillRect(L, H - state.levelLeft, mid - L, state.levelLeft);
		ctx.fillStyle = 'rgba(243, 156, 18, 0.16)';
		ctx.fillRect(mid, H - state.levelRight, R - mid, state.levelRight);
	}

	/** Container walls, membrane, surfaces, start level and Δh (osmosisLevel). */
	private drawLevelOverlay(state: MotionState): void {
		const ctx = this.ctx;
		const { width: W, height: H, boxLeft: L, boxRight: R } = state;
		const mid = W / 2;
		const yL = H - state.levelLeft;
		const yR = H - state.levelRight;

		// divider: solid until the membrane is inserted, then membrane in the bottom part
		const wallBottom = state.membraneOpen ? state.membraneTop : H;
		ctx.fillStyle = '#bdc3c7';
		ctx.fillRect(mid - 3, 0, 6, wallBottom);
		if (state.membraneOpen) this.drawMembrane(mid, state.membraneTop, H);

		// container walls
		ctx.strokeStyle = '#bdc3c7';
		ctx.lineWidth = 6;
		ctx.beginPath();
		ctx.moveTo(L - 3, 0);
		ctx.lineTo(L - 3, H);
		ctx.moveTo(R + 3, 0);
		ctx.lineTo(R + 3, H);
		ctx.stroke();

		// start level
		const yStart = H - state.levelStart;
		ctx.setLineDash([6, 6]);
		ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
		ctx.lineWidth = 1.5;
		ctx.beginPath();
		ctx.moveTo(L, yStart);
		ctx.lineTo(R, yStart);
		ctx.stroke();
		ctx.setLineDash([]);
		ctx.font = '16px sans-serif';
		ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
		ctx.textAlign = 'left';
		ctx.fillText('Start', R + 12, yStart + 5);

		// liquid surfaces
		ctx.lineWidth = 3;
		ctx.strokeStyle = '#5dade2';
		ctx.beginPath();
		ctx.moveTo(L, yL);
		ctx.lineTo(mid, yL);
		ctx.stroke();
		ctx.strokeStyle = '#f39c12';
		ctx.beginPath();
		ctx.moveTo(mid, yR);
		ctx.lineTo(R, yR);
		ctx.stroke();

		// Δh between the two surfaces, drawn left of the containers
		const top = Math.min(yL, yR);
		const bottom = Math.max(yL, yR);
		const x = L - 40;
		ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
		ctx.lineWidth = 1;
		ctx.setLineDash([3, 4]);
		ctx.beginPath();
		// the higher surface is extended across both containers, the lower one to the wall
		ctx.moveTo(x - 10, top);
		ctx.lineTo(R, top);
		ctx.moveTo(x - 10, bottom);
		ctx.lineTo(L, bottom);
		ctx.stroke();
		ctx.setLineDash([]);
		if (bottom - top > 6) {
			ctx.lineWidth = 2;
			ctx.beginPath();
			ctx.moveTo(x, top);
			ctx.lineTo(x, bottom);
			ctx.stroke();
			ctx.font = '20px sans-serif';
			ctx.fillStyle = '#fff';
			ctx.textAlign = 'right';
			ctx.fillText('Δh', x - 8, (top + bottom) / 2 + 6);
		}

		this.label('reines Wasser', (L + mid) / 2, 36);
		this.label('Lösung', (mid + R) / 2, 36);
	}

	private label(text: string, x: number, y: number): void {
		const ctx = this.ctx;
		ctx.font = '22px sans-serif';
		ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
		ctx.textAlign = 'center';
		ctx.fillText(text, x, y);
	}
}
