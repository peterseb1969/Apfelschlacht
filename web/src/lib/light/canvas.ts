import { BAND_RANGES, bandOf, cssColor, wavelengthColor, type Bands } from './light';

/** Sharp drawing on high-resolution screens: logical size w × h, scaled to the device pixels. */
export function setupCanvas(canvas: HTMLCanvasElement, w: number, h: number): CanvasRenderingContext2D {
	const dpr = window.devicePixelRatio || 1;
	canvas.width = Math.round(w * dpr);
	canvas.height = Math.round(h * dpr);
	const ctx = canvas.getContext('2d')!;
	ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	return ctx;
}

/** Wavelengths (nm) drawn as stripes when a beam is shown as a spectrum: red … violet. */
export const STRIPE_WAVELENGTHS = [660, 615, 585, 540, 500, 465, 425];

/**
 * A spectrum bar from 700 nm (left, red) to 400 nm (right, violet). Parts of the light that are
 * missing (absorbed) are drawn dark and crossed out.
 */
export function drawSpectrumBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, light: Bands): void {
	for (let px = 0; px < w; px++) {
		const nm = 700 - (300 * px) / w;
		const k = light[bandOf(nm)];
		const c = wavelengthColor(nm);
		ctx.fillStyle = cssColor(k > 0 ? (c.map((v) => v * k) as Bands) : (c.map((v) => v * 0.12) as Bands));
		ctx.fillRect(x + px, y, 1.5, h);
	}
	// cross out what is missing
	for (let b = 0; b < 3; b++) {
		if (light[b] > 0.02) continue;
		const [lo, hi] = BAND_RANGES[b];
		const x0 = x + ((700 - Math.min(700, hi)) / 300) * w, x1 = x + ((700 - lo) / 300) * w;
		ctx.save();
		ctx.beginPath();
		ctx.rect(x0, y, x1 - x0, h);
		ctx.clip();
		ctx.strokeStyle = 'rgba(255,255,255,0.35)';
		ctx.lineWidth = 1;
		ctx.beginPath();
		for (let s = x0 - h; s < x1; s += 7) {
			ctx.moveTo(s, y + h);
			ctx.lineTo(s + h, y);
		}
		ctx.stroke();
		ctx.restore();
	}
	ctx.strokeStyle = '#555';
	ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
}

/**
 * A light beam from (x0, y0) to (x1, y1): a band in the mixed colour, or, as a spectrum, one stripe
 * per colour that is present. No light at all is drawn as a thin dashed line.
 */
export function drawBeam(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, light: Bands, spectrum: boolean, width = 14): void {
	const len = Math.hypot(x1 - x0, y1 - y0);
	const nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
	ctx.save();
	ctx.lineCap = 'butt';
	if (Math.max(...light) < 0.02) {
		ctx.setLineDash([4, 5]);
		ctx.strokeStyle = '#555';
		ctx.lineWidth = 1;
		ctx.beginPath();
		ctx.moveTo(x0, y0);
		ctx.lineTo(x1, y1);
		ctx.stroke();
	} else if (spectrum) {
		const n = STRIPE_WAVELENGTHS.length, sw = width / n;
		STRIPE_WAVELENGTHS.forEach((nm, i) => {
			const k = light[bandOf(nm)];
			if (k < 0.02) return;
			const off = (i - (n - 1) / 2) * sw;
			ctx.strokeStyle = cssColor(wavelengthColor(nm).map((v) => v * k) as Bands);
			ctx.lineWidth = sw;
			ctx.beginPath();
			ctx.moveTo(x0 + nx * off, y0 + ny * off);
			ctx.lineTo(x1 + nx * off, y1 + ny * off);
			ctx.stroke();
		});
	} else {
		ctx.strokeStyle = cssColor(light);
		ctx.lineWidth = width;
		ctx.beginPath();
		ctx.moveTo(x0, y0);
		ctx.lineTo(x1, y1);
		ctx.stroke();
	}
	ctx.restore();
}
