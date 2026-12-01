<script lang="ts">
	import { onMount } from 'svelte';
	import { isTypingInField } from '$lib/utils/keyboard';
	import { PhaseSimulation } from '../engine/PhaseSimulation';
	import { PhaseRenderer } from '../render/PhaseRenderer';
	import { running, config, stats, history } from '../stores/phaseStore';

	let canvas: HTMLCanvasElement;
	let simulation: PhaseSimulation;

	export function getSimulation(): PhaseSimulation {
		return simulation;
	}

	function publishStats() {
		const f = simulation.fractions;
		stats.set({
			kelvin: simulation.kelvin,
			solid: f.solid,
			liquid: f.liquid,
			gas: f.gas,
			heatPerParticle: simulation.history.length ? simulation.history[simulation.history.length - 1].heat : 0,
			escaped: simulation.escaped,
			lidHeight: simulation.lidY,
			particles: simulation.n,
			heaterLimited: simulation.heaterLimited,
			volatileInGas: simulation.substance === 'mixture' ? simulation.volatileShare.gas : null,
			volatileInCondensed: simulation.substance === 'mixture' ? simulation.volatileShare.condensed : null
		});
	}

	onMount(() => {
		simulation = new PhaseSimulation();
		const renderer = new PhaseRenderer(canvas);
		let speed = 4;
		let rafId = 0;

		const unsubConfig = config.subscribe((c) => {
			simulation.power = c.power;
			simulation.pressure = c.pressure;
			simulation.openTop = c.openTop;
			speed = c.speed;
		});
		const unsubRunning = running.subscribe((r) => (simulation.running = r));

		let frames = 0;
		function loop() {
			rafId = requestAnimationFrame(loop);
			if (simulation.running) for (let k = 0; k < speed; k++) simulation.tick();
			renderer.render(simulation);
			if (++frames % 10 === 0) publishStats();
		}
		rafId = requestAnimationFrame(loop);

		const chartInterval = setInterval(() => history.set([...simulation.history]), 500);

		function handleKey(e: KeyboardEvent) {
			if (isTypingInField(e)) return;
			if (e.key === ' ') {
				e.preventDefault();
				running.update((r) => !r);
			}
		}
		window.addEventListener('keydown', handleKey);
		publishStats();
		history.set([...simulation.history]);

		return () => {
			cancelAnimationFrame(rafId);
			clearInterval(chartInterval);
			window.removeEventListener('keydown', handleKey);
			unsubConfig();
			unsubRunning();
		};
	});
</script>

<canvas bind:this={canvas} width={1200} height={800}></canvas>

<style>
	canvas {
		width: 100%;
		height: 100%;
		display: block;
		object-fit: contain;
	}
</style>
