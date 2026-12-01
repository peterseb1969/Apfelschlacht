<script lang="ts">
	import { onMount } from 'svelte';
	import { isTypingInField } from '$lib/utils/keyboard';
	import { MotionSimulation } from '../engine/MotionSimulation';
	import { MotionRenderer, type RenderOptions } from '../render/MotionRenderer';
	import { running, config, chartData, latestState } from '../stores/motionStore';
	import type { MotionChartPoint, MotionState } from '../engine/types';

	let canvas: HTMLCanvasElement;
	let simulation: MotionSimulation;
	let renderer: MotionRenderer;

	export function getSimulation(): MotionSimulation {
		return simulation;
	}

	/** Values plotted in the chart for the current mode. */
	function chartValues(state: MotionState): Record<string, number> {
		switch (state.mode) {
			case 'brown':
				return Object.fromEntries(state.brownDistances.map((d, i) => [`distance${i}`, d]));
			case 'diffusion':
				return { aLeft: state.diffAOnLeftPct, bRight: state.diffBOnRightPct };
			case 'osmosis':
				return {
					waterLeft: state.waterLeft,
					waterRight: state.waterRight,
					pressureLeft: state.pressureLeft,
					pressureRight: state.pressureRight,
					foreignLeft: state.foreignWaterLeftPct,
					foreignRight: state.foreignWaterRightPct
				};
			case 'osmosisLevel':
				return {
					levelLeft: state.levelLeft,
					levelRight: state.levelRight,
					overpressure: state.overpressure,
					counterPressure: state.counterPressure,
					rateLeftToRight: state.rateLeftToRight,
					rateRightToLeft: state.rateRightToLeft,
					netTransfer: state.netTransfer,
					foreignLeft: state.foreignWaterLeftPct,
					foreignRight: state.foreignWaterRightPct
				};
		}
	}

	onMount(() => {
		simulation = new MotionSimulation();
		renderer = new MotionRenderer(canvas);
		let renderOptions: RenderOptions = { showSmall: true, showTrail: true };
		let rafId = 0;
		let lastTime = 0;
		let accumulator = 0;

		const unsubConfig = config.subscribe(($config) => {
			simulation.hertz = $config.hertz;
			simulation.setTargetTemperature($config.temperatureK);
			simulation.settings.membraneStiffness = $config.membraneStiffness;
			simulation.settings.membraneFixed = $config.membraneFixed;
			if (simulation.settings.trailLength !== $config.trailLength) {
				simulation.settings.trailLength = $config.trailLength;
				simulation.limitTrails();
			}
			renderOptions = {
				showSmall: $config.showSmall,
				showTrail: $config.showTrail,
				colorByOrigin: $config.colorByOrigin,
				originColorLeft: $config.originColorLeft,
				originColorRight: $config.originColorRight
			};
		});

		const unsubRunning = running.subscribe(($running) => {
			simulation.running = $running;
		});

		function loop(time: number) {
			rafId = requestAnimationFrame(loop);
			if (lastTime === 0) {
				lastTime = time;
				return;
			}
			const dtMs = time - lastTime;
			lastTime = time;

			if (simulation.running) {
				const stepDt = 1 / simulation.hertz;
				accumulator = Math.min(0.5, accumulator + dtMs / 1000);
				while (accumulator >= stepDt) {
					simulation.tick(stepDt);
					accumulator -= stepDt;
				}
			}

			const state = simulation.getState();
			renderer.render(state, renderOptions);
			latestState.set(state);
		}
		rafId = requestAnimationFrame(loop);

		const chartInterval = setInterval(() => {
			if (!simulation.running) return;
			const state = simulation.getState();
			const point: MotionChartPoint = { time: Math.round(state.simTime), values: chartValues(state) };
			chartData.update((data) => [...data, point]);
		}, 1000);

		function handleKey(e: KeyboardEvent) {
			if (isTypingInField(e)) return;
			if (e.key === ' ') {
				e.preventDefault();
				running.update((r) => !r);
			}
		}
		window.addEventListener('keydown', handleKey);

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
