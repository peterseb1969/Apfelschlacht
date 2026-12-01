<script lang="ts">
	import { onMount } from 'svelte';
	import { Chart, registerables } from 'chart.js';
	import { history } from '../stores/phaseStore';
	import { PHASE_COLORS, PHASE_LABELS } from '../render/PhaseRenderer';
	import { MAX_KELVIN, type HistoryPoint } from '../engine/PhaseSimulation';

	Chart.register(...registerables);

	/** 'curve': temperature against added energy; 'fractions': share of solid/liquid/gas (separate
	 *  lines, which stay readable when cooling runs back along the energy axis). */
	let { kind }: { kind: 'curve' | 'fractions' } = $props();

	const MAX_POINTS = 600;
	let canvas: HTMLCanvasElement;
	let chart: Chart | null = null;

	function thin(points: HistoryPoint[]): HistoryPoint[] {
		if (points.length <= MAX_POINTS) return points;
		const step = points.length / MAX_POINTS;
		return Array.from({ length: MAX_POINTS }, (_, i) => points[Math.floor(i * step)]);
	}

	const xAxis = {
		type: 'linear' as const,
		ticks: { color: '#888', maxTicksLimit: 7 },
		grid: { color: '#333' },
		title: { display: true, text: 'zugeführte Energie (pro Teilchen)', color: '#888' }
	};

	onMount(() => {
		// Note: no `parsing: false` here. Chart.js then assumes data sorted by x and takes the axis
		// range from the first and last point, but heating then cooling runs back along the x axis.
		const common = {
			animation: false as const,
			responsive: true,
			maintainAspectRatio: false
		};
		if (kind === 'curve') {
			chart = new Chart(canvas, {
				type: 'scatter',
				data: {
					datasets: [{ label: 'Temperatur', data: [], showLine: true, borderColor: '#e74c3c', backgroundColor: '#e74c3c', borderWidth: 2, pointRadius: 0 }]
				},
				options: {
					...common,
					plugins: {
						title: { display: true, text: 'Temperatur-Energie-Diagramm', color: '#ccc' },
						legend: { display: false }
					},
					scales: {
						x: xAxis,
						y: { min: 0, max: MAX_KELVIN + 50, ticks: { color: '#888' }, grid: { color: '#333' }, title: { display: true, text: 'Temperatur (K)', color: '#888' } }
					}
				}
			});
		} else {
			chart = new Chart(canvas, {
				type: 'line',
				data: {
					datasets: PHASE_LABELS.map((label, i) => ({
						label,
						data: [],
						borderColor: PHASE_COLORS[i],
						backgroundColor: PHASE_COLORS[i],
						borderWidth: 2,
						pointRadius: 0,
						fill: false
					}))
				},
				options: {
					...common,
					plugins: {
						title: { display: true, text: 'Anteil der Teilchen (%)', color: '#ccc' },
						legend: { labels: { color: '#ccc', boxWidth: 10, font: { size: 11 } } }
					},
					scales: {
						x: xAxis,
						y: { min: 0, max: 100, ticks: { color: '#888' }, grid: { color: '#333' } }
					}
				}
			});
		}

		const unsub = history.subscribe((points) => {
			if (!chart) return;
			const view = thin(points);
			if (kind === 'curve') {
				chart.data.datasets[0].data = view.map((p) => ({ x: p.heat, y: p.kelvin }));
			} else {
				const keys = ['solid', 'liquid', 'gas'] as const;
				keys.forEach((k, i) => {
					chart!.data.datasets[i].data = view.map((p) => ({ x: p.heat, y: p[k] * 100 }));
				});
			}
			chart.update('none');
		});
		return () => {
			unsub();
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
		height: 240px;
		background: #1c1c1c;
		border: 1px solid #444;
		border-radius: 4px;
		padding: 6px;
	}
</style>
