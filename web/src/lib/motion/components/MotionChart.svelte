<script lang="ts">
	import { onMount } from 'svelte';
	import { get } from 'svelte/store';
	import { Chart, registerables, type ChartDataset } from 'chart.js';
	import { chartData, config } from '../stores/motionStore';
	import { SPECIES_COLORS, BIG_COLORS } from '../render/MotionRenderer';
	import type { MotionChartPoint } from '../engine/types';
	import type { MotionConfig } from '../stores/motionStore';

	Chart.register(...registerables);

	/** Some experiments show several charts; `variant` picks which one this is. */
	let { variant = 0 }: { variant?: number } = $props();

	const WINDOW = 180;

	interface Series {
		key: string;
		label: string;
		color: string;
		dashed?: boolean;
		/** Plot against the right-hand axis. */
		right?: boolean;
	}

	interface ChartSpec {
		title: string;
		series: Series[];
		yMin?: number;
		yMax?: number;
		rightTitle?: string;
	}

	function specFor(c: MotionConfig, variant: number): ChartSpec {
		const { mode, membraneFixed } = c;
		if (mode === 'brown') {
			const n = c.brownBigCount;
			return {
				title: n === 1 ? 'Abstand des grossen Teilchens vom Start (px)' : 'Abstand der grossen Teilchen vom Start (px)',
				series: Array.from({ length: n }, (_, i) => ({
					key: `distance${i}`,
					label: n === 1 ? 'Abstand' : `Teilchen ${i + 1}`,
					color: BIG_COLORS[i % BIG_COLORS.length]
				})),
				yMin: 0
			};
		}
		if (variant === 3) {
			return {
				title: `Durchmischung: ${mode === 'osmosis' ? 'Helium' : 'Wasser'} von der anderen Seite (%)`,
				series: [
					{ key: 'foreignLeft', label: 'links, von rechts', color: c.originColorRight },
					{ key: 'foreignRight', label: 'rechts, von links', color: c.originColorLeft }
				],
				yMin: 0,
				yMax: 60
			};
		}
		if (mode === 'osmosisLevel' && variant === 1) {
			return {
				title: 'Druck: Überdruck der Lösung und Gegendruck der Säule',
				series: [
					{ key: 'overpressure', label: 'Überdruck der Lösung', color: SPECIES_COLORS.solute },
					{ key: 'counterPressure', label: 'Gegendruck der Säule', color: '#ecf0f1', dashed: true }
				]
			};
		}
		if (mode === 'osmosisLevel' && variant === 2) {
			return {
				title: 'Wasser durch die Membran',
				series: [
					{ key: 'rateLeftToRight', label: '→ pro s', color: SPECIES_COLORS.water },
					{ key: 'rateRightToLeft', label: '← pro s', color: '#aed6f1', dashed: true },
					{ key: 'netTransfer', label: 'netto in die Lösung', color: '#2ecc71', right: true }
				],
				yMin: 0,
				rightTitle: 'netto (Teilchen)'
			};
		}
		if (mode === 'osmosisLevel') {
			return {
				title: 'Füllhöhe (px)',
				series: [
					{ key: 'levelLeft', label: 'reines Wasser', color: SPECIES_COLORS.water },
					{ key: 'levelRight', label: 'Lösung', color: SPECIES_COLORS.solute }
				],
				yMin: 300,
				yMax: 700
			};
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
					{ key: 'pressureLeft', label: 'Druck links (nur Helium)', color: SPECIES_COLORS.water },
					{ key: 'pressureRight', label: 'Druck rechts (Helium + Luft)', color: SPECIES_COLORS.solute }
				]
			};
		}
		return {
			title: 'Anzahl Heliumteilchen',
			series: [
				{ key: 'waterLeft', label: 'Helium links', color: SPECIES_COLORS.water },
				{ key: 'waterRight', label: 'Helium rechts (im Gemisch)', color: SPECIES_COLORS.solute }
			],
			yMin: 0
		};
	}

	let canvas: HTMLCanvasElement;
	let chart: Chart | null = null;
	let currentKey = '';
	let spec: ChartSpec = { title: '', series: [] };

	function build(newSpec: ChartSpec) {
		chart?.destroy();
		spec = newSpec;
		const datasets: ChartDataset<'line'>[] = spec.series.map((s) => ({
			label: s.label,
			data: [] as number[],
			borderColor: s.color,
			backgroundColor: s.color,
			borderWidth: 2,
			borderDash: s.dashed ? [6, 4] : [],
			pointRadius: 0,
			tension: 0.2,
			yAxisID: s.right ? 'y1' : 'y'
		}));
		const scales: Record<string, object> = {
			x: { ticks: { color: '#888', maxTicksLimit: 8 }, grid: { color: '#333' }, title: { display: true, text: 'Zeit (s)', color: '#888' } },
			y: { min: spec.yMin, max: spec.yMax, ticks: { color: '#888' }, grid: { color: '#333' } }
		};
		if (spec.series.some((s) => s.right)) {
			scales.y1 = {
				position: 'right',
				ticks: { color: '#2ecc71' },
				grid: { drawOnChartArea: false },
				title: { display: true, text: spec.rightTitle ?? '', color: '#2ecc71' }
			};
		}
		chart = new Chart(canvas, {
			type: 'line',
			data: { labels: [], datasets },
			options: {
				animation: false,
				responsive: true,
				maintainAspectRatio: false,
				plugins: {
					title: { display: true, text: spec.title, color: '#ccc' },
					legend: { labels: { color: '#ccc', boxWidth: 10, padding: 6, font: { size: 11 } } }
				},
				scales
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
			const key = `${c.mode}|${c.mode === 'osmosis' && c.membraneFixed}|${c.mode === 'brown' && c.brownBigCount}|${variant === 3 && c.originColorLeft + c.originColorRight}`;
			if (key === currentKey) return;
			currentKey = key;
			build(specFor(c, variant));
			update(get(chartData));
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
		height: 260px;
		background: #1c1c1c;
		border: 1px solid #444;
		border-radius: 4px;
		padding: 6px;
	}
</style>
