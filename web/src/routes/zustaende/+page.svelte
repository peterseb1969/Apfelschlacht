<script lang="ts">
	import { get } from 'svelte/store';
	import PhaseCanvas from '$lib/phases/components/PhaseCanvas.svelte';
	import PhaseControlPanel from '$lib/phases/components/PhaseControlPanel.svelte';
	import PhaseChart from '$lib/phases/components/PhaseChart.svelte';
	import { config, running, history } from '$lib/phases/stores/phaseStore';

	let phaseCanvas: PhaseCanvas;

	function handleReset() {
		const sim = phaseCanvas?.getSimulation();
		if (!sim) return;
		const cfg = get(config);
		sim.openTop = cfg.openTop;
		sim.pressure = cfg.pressure;
		sim.setup(cfg.substance);
		running.set(false);
		history.set([...sim.history]);
	}
</script>

<svelte:head>
	<title>Aggregatzustände</title>
</svelte:head>

<div class="layout">
	<div class="canvas-area">
		<PhaseCanvas bind:this={phaseCanvas} />
	</div>
	<aside class="side-panel">
		<PhaseControlPanel onreset={handleReset} />
		<PhaseChart kind="curve" />
		<PhaseChart kind="fractions" />
	</aside>
</div>

<style>
	:global(body) {
		overflow: hidden;
	}

	.layout {
		display: grid;
		grid-template-columns: 1fr 380px;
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
