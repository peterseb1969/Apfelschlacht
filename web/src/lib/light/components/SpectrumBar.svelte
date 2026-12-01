<script lang="ts">
	import { onMount } from 'svelte';
	import { drawSpectrumBar, setupCanvas } from '../canvas';
	import type { Bands } from '../light';

	/** A small spectrum showing which colours a light contains (missing parts crossed out). */
	let { light, label, hidden = false }: { light: Bands; label: string; hidden?: boolean } = $props();

	const W = 300, H = 22;
	let canvas: HTMLCanvasElement;
	let ctx: CanvasRenderingContext2D | null = $state(null);

	onMount(() => {
		ctx = setupCanvas(canvas, W, H);
	});

	$effect(() => {
		if (!ctx) return;
		ctx.clearRect(0, 0, W, H);
		if (hidden) {
			ctx.fillStyle = '#2a2a2a';
			ctx.fillRect(0, 0, W, H);
			ctx.fillStyle = '#aaa';
			ctx.font = 'bold 13px sans-serif';
			ctx.textAlign = 'center';
			ctx.fillText('?', W / 2, H / 2 + 5);
		} else {
			drawSpectrumBar(ctx, 1, 1, W - 2, H - 2, light);
		}
	});
</script>

<div class="row">
	<span class="label">{label}</span>
	<canvas bind:this={canvas} style:aspect-ratio="{W} / {H}"></canvas>
</div>

<style>
	.row {
		display: grid;
		grid-template-columns: 150px 1fr;
		align-items: center;
		gap: 10px;
		font-size: 0.8rem;
		color: #aaa;
	}

	canvas {
		width: 100%;
		max-width: 300px;
		display: block;
	}
</style>
