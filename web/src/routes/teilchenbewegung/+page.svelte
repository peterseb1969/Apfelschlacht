<script lang="ts">
	import { get } from 'svelte/store';
	import MotionCanvas from '$lib/motion/components/MotionCanvas.svelte';
	import MotionControlPanel from '$lib/motion/components/MotionControlPanel.svelte';
	import MotionChart from '$lib/motion/components/MotionChart.svelte';
	import { config, chartData, running } from '$lib/motion/stores/motionStore';

	let motionCanvas: MotionCanvas;

	function handleReset() {
		const sim = motionCanvas?.getSimulation();
		if (!sim) return;
		const cfg = get(config);
		sim.settings = {
			brownSmallCount: cfg.brownSmallCount,
			brownBigCount: cfg.brownBigCount,
			trailLength: cfg.trailLength,
			diffCountA: cfg.diffCountA,
			diffCountB: cfg.diffCountB,
			waterCount: cfg.waterCount,
			soluteCount: cfg.soluteCount,
			membraneStiffness: cfg.membraneStiffness,
			membraneFixed: cfg.membraneFixed,
			levelSoluteCount: cfg.levelSoluteCount
		};
		sim.setTargetTemperature(cfg.temperatureK);
		sim.setMode(cfg.mode);
		running.set(false);
		chartData.set([]);
	}

	function handleRemoveWall() {
		motionCanvas?.getSimulation()?.removeWall();
	}

	function handleOpenMembrane() {
		motionCanvas?.getSimulation()?.openMembrane();
	}
</script>

<svelte:head>
	<title>Teilchenbewegung</title>
</svelte:head>

<div class="layout">
	<div class="canvas-area">
		<MotionCanvas bind:this={motionCanvas} />
	</div>
	<aside class="side-panel">
		<MotionControlPanel onreset={handleReset} onremovewall={handleRemoveWall} onopenmembrane={handleOpenMembrane} />
		<MotionChart />
		{#if $config.mode === 'osmosisLevel'}
			<MotionChart variant={1} />
			<MotionChart variant={2} />
		{/if}
		{#if $config.colorByOrigin && ($config.mode === 'osmosis' || $config.mode === 'osmosisLevel')}
			<MotionChart variant={3} />
		{/if}
	</aside>
</div>

<style>
	:global(body) {
		overflow: hidden;
	}

	.layout {
		display: grid;
		grid-template-columns: 1fr 350px;
		height: 100vh;
	}

	.canvas-area {
		overflow: hidden;
		background: #111;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.side-panel {
		overflow-y: auto;
		padding: 12px;
		padding-top: 40px;
		background: #222;
		display: flex;
		flex-direction: column;
		gap: 16px;
		border-left: 1px solid #444;
	}

	@media (max-width: 900px) {
		:global(body) {
			overflow: auto;
		}

		.layout {
			grid-template-columns: 1fr;
			grid-template-rows: 60vh auto;
			height: auto;
		}

		.side-panel {
			border-left: none;
			border-top: 1px solid #444;
			padding-top: 12px;
		}
	}
</style>
