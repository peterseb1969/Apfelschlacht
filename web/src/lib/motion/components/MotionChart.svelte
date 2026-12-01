<script lang="ts">
	import { onMount } from 'svelte';
	import { Chart, registerables, type ChartDataset } from 'chart.js';
	import { chartData, config } from '../stores/motionStore';
	import { SPECIES_COLORS } from '../render/MotionRenderer';
	import type { MotionChartPoint } from '../engine/types';

	Chart.register(...registerables);

	const WINDOW = 180;

	interface Series {
		key: string;
		label: string;
		color: string;
	}

	interface ChartSpec {
		title: string;
		series: Series[];
		yMin?: number;
		yMax?: number;
	}

	function specFor(mode: string, membraneFixed: boolean): ChartSpec {
		if (mode === 'brown') {
			return { title: 'Abstand des grossen Teilchens vom Start (px)', series: [{ key: 'distance', label: 'Abstand', color: SPECIES_COLORS.big }], yMin: 0 };
		}
		if (mode === 'diffusion') {
			return {
				title: 'Anteil auf der Startseite (%)',
				series: [
					{ key: 'aLeft', label: 'Rot links', color: SPECIES_COLORS.A },
					{ key: 'bRight', label: 'Blau rechts', color: SPECIES_COLORS.B }
				],
				yMin: 0,
				yMax: 100
			};
		}
		if (membraneFixed) {
			return {
				title: 'Druck auf die Aussenwände',
				series: [
					{ key: 'pressureLeft', label: 'Druck links (Wasser)', color: SPECIES_COLORS.water },
					{ key: 'pressureRight', label: 'Druck rechts (Lösung)', color: SPECIES_COLORS.solute }
				]
			};
		}
		return {
			title: 'Anzahl Wasserteilchen',
			series: [
				{ key: 'waterLeft', label: 'Wasser links', color: SPECIES_COLORS.water },
				{ key: 'waterRight', label: 'Wasser rechts (Lösung)', color: SPECIES_COLORS.solute }
			],
			yMin: 0
		};
	}

	let canvas: HTMLCanvasElement;
	let chart: Chart | null = null;
	let currentKey = '';
	let spec: ChartSpec = specFor('brown', false);

	function build(newSpec: ChartSpec) {
		chart?.destroy();
		spec = newSpec;
		const datasets: ChartDataset<'line'>[] = spec.series.map((s) => ({
			label: s.label,
			data: [] as number[],
			borderColor: s.color,
			backgroundColor: s.color,
			borderWidth: 2,
			pointRadius: 0,
			tension: 0.2
		}));
		chart = new Chart(canvas, {
			type: 'line',
			data: { labels: [], datasets },
			options: {
				animation: false,
				responsive: true,
				maintainAspectRatio: false,
				plugins: {
					title: { display: true, text: spec.title, color: '#ccc' },
					legend: { labels: { color: '#ccc', boxWidth: 12 } }
				},
				scales: {
					x: { ticks: { color: '#888', maxTicksLimit: 8 }, grid: { color: '#333' }, title: { display: true, text: 'Zeit (s)', color: '#888' } },
					y: { min: spec.yMin, max: spec.yMax, ticks: { color: '#888' }, grid: { color: '#333' } }
				}
			}
		});
	}

	function update(data: MotionChartPoint[]) {
		if (!chart) return;
		const view = data.slice(-WINDOW);
		chart.data.labels = view.map((d) => d.time);
		spec.series.forEach((s, i) => {
			chart!.data.datasets[i].data = view.map((d) => d.values[s.key] ?? 0);
		});
		chart.update('none');
	}

	onMount(() => {
		const unsubConfig = config.subscribe((c) => {
			const key = `${c.mode}|${c.mode === 'osmosis' && c.membraneFixed}`;
			if (key === currentKey) return;
			currentKey = key;
			build(specFor(c.mode, c.membraneFixed));
			update($chartData);
		});
		const unsubData = chartData.subscribe(update);
		return () => {
			unsubConfig();
			unsubData();
			chart?.destroy();
		};
	});
</script>

<div class="chart-box">
	<canvas bind:this={canvas}></canvas>
</div>

<style>
	.chart-box {
		position: relative;
		height: 220px;
		background: #1c1c1c;
		border: 1px solid #444;
		border-radius: 4px;
		padding: 6px;
	}
</style>
