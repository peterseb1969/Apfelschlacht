<script lang="ts">
	import { onMount } from 'svelte';
	import { setupCanvas } from '../canvas';
	import { BAND_NAMES, BAND_RANGES, cssColor, wavelengthColor } from '../light';

	const W = 1100, H = 200;
	let canvas: HTMLCanvasElement;

	// visible spectrum from 700 nm (left) to 400 nm (right), with infrared and UV beyond
	const X_IR = 300, X0 = 360, X1 = 1000, X_UV = 1060;
	const STRIP_Y = 70, STRIP_H = 42;
	const xOf = (nm: number) => X0 + ((700 - nm) / 300) * (X1 - X0);

	onMount(() => {
		const ctx = setupCanvas(canvas, W, H);
		ctx.font = '13px sans-serif';
		ctx.textAlign = 'center';

		// white light enters a prism and is split into its colours
		const prism = { x: 190, y: 95 };
		ctx.strokeStyle = '#fff';
		ctx.lineWidth = 6;
		ctx.beginPath();
		ctx.moveTo(20, 104);
		ctx.lineTo(prism.x - 22, 98);
		ctx.stroke();
		ctx.fillStyle = '#ccc';
		ctx.fillText('weisses Licht', 80, 128);
		// the colours fan out (violet is bent most) and are laid out side by side in the strip
		for (let nm = 400; nm <= 700; nm += 2) {
			ctx.strokeStyle = cssColor(wavelengthColor(nm), 0.9);
			ctx.lineWidth = 2;
			ctx.beginPath();
			ctx.moveTo(prism.x + 14, prism.y);
			ctx.lineTo(X_IR - 14, STRIP_Y - 18 + ((700 - nm) / 300) * (STRIP_H + 36));
			ctx.stroke();
		}
		ctx.beginPath();
		ctx.moveTo(prism.x, prism.y - 50);
		ctx.lineTo(prism.x - 40, prism.y + 30);
		ctx.lineTo(prism.x + 40, prism.y + 30);
		ctx.closePath();
		ctx.fillStyle = 'rgba(180, 210, 255, 0.25)';
		ctx.fill();
		ctx.strokeStyle = '#9ab';
		ctx.lineWidth = 1.5;
		ctx.stroke();
		ctx.fillStyle = '#9ab';
		ctx.fillText('Prisma', prism.x, prism.y + 48);

		// invisible ends
		const hatch = (x0: number, x1: number, color: string) => {
			ctx.fillStyle = color;
			ctx.fillRect(x0, STRIP_Y, x1 - x0, STRIP_H);
			ctx.save();
			ctx.beginPath();
			ctx.rect(x0, STRIP_Y, x1 - x0, STRIP_H);
			ctx.clip();
			ctx.strokeStyle = 'rgba(255,255,255,0.12)';
			ctx.lineWidth = 1;
			ctx.beginPath();
			for (let s = x0 - STRIP_H; s < x1; s += 8) {
				ctx.moveTo(s, STRIP_Y + STRIP_H);
				ctx.lineTo(s + STRIP_H, STRIP_Y);
			}
			ctx.stroke();
			ctx.restore();
		};
		hatch(X_IR, X0, '#2a1010');
		hatch(X1, X_UV, '#1c1028');
		for (let px = X0; px < X1; px++) {
			ctx.fillStyle = cssColor(wavelengthColor(700 - ((px - X0) / (X1 - X0)) * 300));
			ctx.fillRect(px, STRIP_Y, 1.5, STRIP_H);
		}
		ctx.font = '11px sans-serif';
		ctx.fillStyle = '#c88';
		ctx.fillText('Infrarot', (X_IR + X0) / 2, STRIP_Y + 18);
		ctx.fillText('(unsichtbar)', (X_IR + X0) / 2, STRIP_Y + 32);
		ctx.fillStyle = '#b9e';
		ctx.fillText('UV', (X1 + X_UV) / 2, STRIP_Y + 18);
		ctx.fillText('(unsichtbar)', (X1 + X_UV) / 2, STRIP_Y + 32);

		// colour names and wavelengths
		ctx.font = '13px sans-serif';
		ctx.fillStyle = '#ddd';
		const names: [string, number][] = [['Rot', 660], ['Orange', 610], ['Gelb', 578], ['Grün', 530], ['Blau', 465], ['Violett', 415]];
		for (const [name, nm] of names) ctx.fillText(name, xOf(nm), STRIP_Y + STRIP_H + 18);
		ctx.font = '11px sans-serif';
		ctx.fillStyle = '#888';
		for (const nm of [700, 600, 500, 400]) ctx.fillText(`${nm} nm`, xOf(nm), STRIP_Y - 8);

		// the three bands the page calculates with
		ctx.font = '11px sans-serif';
		BAND_RANGES.forEach(([lo, hi], b) => {
			const x0 = xOf(Math.min(hi, 700)) + 2, x1 = xOf(lo) - 2, y = STRIP_Y - 26;
			ctx.strokeStyle = '#777';
			ctx.lineWidth = 1;
			ctx.beginPath();
			ctx.moveTo(x0, y + 5);
			ctx.lineTo(x0, y);
			ctx.lineTo(x1, y);
			ctx.lineTo(x1, y + 5);
			ctx.stroke();
			ctx.fillStyle = '#aaa';
			ctx.fillText(`Bereich ${BAND_NAMES[b]}`, (x0 + x1) / 2, y - 4);
		});

		// energy arrow
		const ay = STRIP_Y + STRIP_H + 42;
		ctx.strokeStyle = '#f5b041';
		ctx.fillStyle = '#f5b041';
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.moveTo(X0, ay);
		ctx.lineTo(X_UV - 10, ay);
		ctx.stroke();
		ctx.beginPath();
		ctx.moveTo(X_UV, ay);
		ctx.lineTo(X_UV - 12, ay - 6);
		ctx.lineTo(X_UV - 12, ay + 6);
		ctx.closePath();
		ctx.fill();
		ctx.font = '13px sans-serif';
		ctx.fillText('Energie des Lichts nimmt zu', (X0 + X_UV) / 2, ay + 18);
	});
</script>

<canvas bind:this={canvas} style:aspect-ratio="{W} / {H}" aria-label="Spektrum des sichtbaren Lichts: Rot, Orange, Gelb, Grün, Blau, Violett; die Energie steigt Richtung Violett, dahinter UV"></canvas>

<style>
	canvas {
		width: 100%;
		display: block;
		background: #141414;
		border: 1px solid #333;
		border-radius: 6px;
	}
</style>
