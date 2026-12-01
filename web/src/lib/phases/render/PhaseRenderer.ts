import { BOX_MAX_HEIGHT, BOX_WIDTH, DEFAULT_PRESSURE, type PhaseSimulation } from '../engine/PhaseSimulation';

export const PHASE_COLORS = ['#3498db', '#1abc9c', '#f39c12']; // solid, liquid, gas
export const PHASE_LABELS = ['fest', 'flüssig', 'gasförmig'];

const SCALE = 9; // px per σ
const CANVAS_W = 1200;
const CANVAS_H = 800;
const LEFT = (CANVAS_W - BOX_WIDTH * SCALE) / 2;
const FLOOR = CANVAS_H - 40;

export class PhaseRenderer {
	private ctx: CanvasRenderingContext2D;

	constructor(private canvas: HTMLCanvasElement) {
		this.ctx = canvas.getContext('2d')!;
	}

	render(sim: PhaseSimulation): void {
		const ctx = this.ctx;
		const sx = this.canvas.width / CANVAS_W;
		const sy = this.canvas.height / CANVAS_H;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.fillStyle = '#111';
		ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
		ctx.setTransform(sx, 0, 0, sy, 0, 0);

		const W = BOX_WIDTH * SCALE;
		const top = FLOOR - BOX_MAX_HEIGHT * SCALE;

		// inside of the container
		ctx.fillStyle = '#1a1a2e';
		ctx.fillRect(LEFT, top, W, FLOOR - top);

		// heater plate: red when heating, blue when cooling
		const p = sim.power;
		const glow = Math.min(1, Math.abs(p) * 1.5);
		ctx.fillStyle = p > 0 ? `rgba(231, 76, 60, ${0.25 + 0.75 * glow})` : p < 0 ? `rgba(52, 152, 219, ${0.25 + 0.75 * glow})` : '#555';
		ctx.fillRect(LEFT - 6, FLOOR, W + 12, 14);
		ctx.font = '14px sans-serif';
		ctx.fillStyle = '#ccc';
		ctx.textAlign = 'center';
		ctx.fillText(p > 0 ? 'Heizen' : p < 0 ? 'Kühlen' : 'Heizung aus', LEFT + W / 2, FLOOR + 31);

		// walls
		ctx.fillStyle = '#bdc3c7';
		ctx.fillRect(LEFT - 6, top, 6, FLOOR - top + 14);
		ctx.fillRect(LEFT + W, top, 6, FLOOR - top + 14);

		// particles
		for (let i = 0; i < sim.n; i++) {
			const x = LEFT + sim.x[i] * SCALE;
			const y = FLOOR - sim.y[i] * SCALE;
			ctx.beginPath();
			ctx.arc(x, y, 0.5 * SCALE, 0, Math.PI * 2);
			ctx.fillStyle = PHASE_COLORS[sim.phase[i]];
			ctx.fill();
			if (sim.eps[i] < 1) {
				// the more volatile component of the mixture
				ctx.beginPath();
				ctx.arc(x, y, 0.18 * SCALE, 0, Math.PI * 2);
				ctx.fillStyle = '#fff';
				ctx.fill();
			}
		}

		// lid with weights (more weight = higher pressure), or open top
		if (!sim.openTop) {
			const ly = FLOOR - sim.lidY * SCALE;
			ctx.fillStyle = '#95a5a6';
			ctx.fillRect(LEFT, ly - 8, W, 8);
			const blocks = Math.max(1, Math.round((sim.pressure / DEFAULT_PRESSURE) * 3));
			for (let b = 0; b < blocks; b++) {
				ctx.fillStyle = '#7f8c8d';
				ctx.fillRect(LEFT + W / 2 - 30, ly - 8 - (b + 1) * 12, 60, 10);
			}
		} else {
			ctx.fillStyle = 'rgba(255,255,255,0.5)';
			ctx.fillText('offen', LEFT + W / 2, top - 8);
		}
	}
}
