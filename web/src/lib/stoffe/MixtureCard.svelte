<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { alloy, brassColor, drawScene, stepScene, SCENE_W, SCENE_H, type Scene } from './scenes';
	import type { SubstanceCard } from './cards';

	let {
		card,
		view,
		showClassification,
		paused
	}: { card: SubstanceCard; view: 'both' | 'macro' | 'micro'; showClassification: boolean; paused: boolean } = $props();

	const SCALE = 2; // draw at 2× for sharp circles
	let canvas: HTMLCanvasElement | undefined = $state();
	// Each card always shows the same substance (the list is keyed by id), so build once.
	let scene: Scene = untrack(() => card.build());
	let zincPct = $state(35);

	let macro = $derived(card.id === 'legierung' ? brassColor(zincPct / 100) : card.macro);

	function setZinc(pct: number) {
		zincPct = pct;
		scene = alloy(pct / 100);
	}

	let classification = $derived(
		card.homogeneous === null ? 'Reinstoff' : card.homogeneous ? 'homogenes Gemisch' : 'heterogenes Gemisch'
	);

	onMount(() => {
		let raf = 0;
		const frame = () => {
			raf = requestAnimationFrame(frame);
			if (!canvas) return;
			const ctx = canvas.getContext('2d');
			if (!ctx) return;
			if (!paused) stepScene(scene);
			drawScene(ctx, scene, SCALE);
		};
		raf = requestAnimationFrame(frame);
		return () => cancelAnimationFrame(raf);
	});
</script>

<article class="card">
	<header>
		<h2>{card.example}</h2>
		{#if showClassification}
			<span class="badge" class:pure={card.homogeneous === null} class:homo={card.homogeneous === true} class:hetero={card.homogeneous === false}>
				{classification}
			</span>
		{:else}
			<span class="badge unknown">?</span>
		{/if}
	</header>

	{#if view !== 'micro'}
		<div class="macro" style:background={macro} title="mit blossem Auge"></div>
	{/if}
	{#if view !== 'macro'}
		<canvas bind:this={canvas} width={SCENE_W * SCALE} height={SCENE_H * SCALE} aria-label="Teilchenmodell: {card.example}"></canvas>
		<ul class="legend">
			{#each card.legend as entry (entry.label)}
				<li><span class="dot" style:background={entry.color}></span>{entry.label}</li>
			{/each}
		</ul>
	{/if}

	{#if card.id === 'legierung'}
		<label class="slider">
			Zinkanteil: {zincPct} %
			<input type="range" min={0} max={45} step={5} value={zincPct} oninput={(e) => setZinc(Number((e.target as HTMLInputElement).value))} />
		</label>
	{/if}

	{#if showClassification}
		<p class="type">
			<b>{card.typeName}</b>{#if card.homogeneous !== null}: {card.what}{/if}{#if card.dispersion}, eine Dispersion{/if}
		</p>
		<p class="note">{card.note}</p>
	{/if}
</article>

<style>
	.card {
		background: #252525;
		border: 1px solid #3a3a3a;
		border-radius: 10px;
		padding: 12px;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	h2 {
		margin: 0;
		font-size: 1.05rem;
		font-weight: 600;
	}

	.badge {
		font-size: 0.75rem;
		padding: 2px 8px;
		border-radius: 10px;
		white-space: nowrap;
	}

	.badge.pure {
		background: #5d4037;
		color: #ffe0c2;
	}

	.badge.homo {
		background: #1e5631;
		color: #c8f7d4;
	}

	.badge.hetero {
		background: #6e2c00;
		color: #fdebd0;
	}

	.badge.unknown {
		background: #444;
		color: #ccc;
	}

	.macro {
		height: 70px;
		border-radius: 6px;
		border: 1px solid #555;
	}

	canvas {
		width: 100%;
		aspect-ratio: 320 / 200;
		border-radius: 6px;
		display: block;
	}

	.legend {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 4px 12px;
		font-size: 0.75rem;
		color: #aaa;
	}

	.legend li {
		display: flex;
		align-items: center;
		gap: 4px;
	}

	.dot {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		display: inline-block;
	}

	.slider {
		display: flex;
		flex-direction: column;
		font-size: 0.85rem;
		gap: 2px;
	}

	.type {
		margin: 0;
		font-size: 0.85rem;
		color: #ddd;
	}

	.note {
		margin: 0;
		font-size: 0.8rem;
		color: #999;
		line-height: 1.4;
	}
</style>
