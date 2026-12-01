import type { MotionSpecies, MotionState } from '../engine/types';

export const SPECIES_COLORS: Record<MotionSpecies, string> = {
	small: '#7fb3d5',
	big: '#f4d03f',
	A: '#e74c3c',
	B: '#3498db',
	water: '#5dade2',
	solute: '#f39c12'
};

export interface RenderOptions {
	showSmall: boolean;
	showTrail: boolean;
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
		if (state.mode === 'brown' && options.showTrail) this.drawTrail(state);

		for (const p of state.particles) {
			if (p.species === 'small' && !options.showSmall) continue;
			ctx.beginPath();
			ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
			ctx.fillStyle = SPECIES_COLORS[p.species];
			ctx.fill();
			if (p.species === 'big') {
				ctx.lineWidth = 2;
				ctx.strokeStyle = '#7d6608';
				ctx.stroke();
			}
		}

		if (state.mode === 'diffusion' && state.wallPresent) this.drawWall(W / 2, H);
		if (state.mode === 'osmosis' && state.dividerX !== null) this.drawMembrane(state.dividerX, H);
	}

	private drawTrail(state: MotionState): void {
		const ctx = this.ctx;
		const t = state.trail;
		if (t.length < 2) return;
		ctx.beginPath();
		ctx.moveTo(t[0].x, t[0].y);
		for (let i = 1; i < t.length; i++) ctx.lineTo(t[i].x, t[i].y);
		ctx.lineWidth = 2;
		ctx.strokeStyle = 'rgba(231, 76, 60, 0.75)';
		ctx.stroke();
		// start marker
		ctx.beginPath();
		ctx.arc(t[0].x, t[0].y, 5, 0, Math.PI * 2);
		ctx.fillStyle = '#e74c3c';
		ctx.fill();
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

		ctx.font = '22px sans-serif';
		ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
		ctx.textAlign = 'center';
		ctx.fillText('reines Wasser', X / 2, 36);
		ctx.fillText('Lösung', X + (W - X) / 2, 36);
	}

	private drawMembrane(x: number, H: number): void {
		const ctx = this.ctx;
		ctx.setLineDash([14, 8]);
		ctx.strokeStyle = '#ecf0f1';
		ctx.lineWidth = 4;
		ctx.beginPath();
		ctx.moveTo(x, 0);
		ctx.lineTo(x, H);
		ctx.stroke();
		ctx.setLineDash([]);
	}
}
