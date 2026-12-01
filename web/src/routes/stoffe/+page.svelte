<script lang="ts">
	import { onMount } from 'svelte';
	import MixtureCard from '$lib/stoffe/MixtureCard.svelte';
	import { CARDS } from '$lib/stoffe/cards';

	let view: 'both' | 'macro' | 'micro' = $state('both');
	let showClassification = $state(true);
	let paused = $state(false);

	onMount(() => {
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) paused = true;
	});

	const VIEWS: { value: 'both' | 'macro' | 'micro'; label: string }[] = [
		{ value: 'both', label: 'Beides' },
		{ value: 'macro', label: 'Mit blossem Auge' },
		{ value: 'micro', label: 'Teilchenmodell' }
	];
</script>

<svelte:head>
	<title>Reinstoffe und Gemische</title>
</svelte:head>

<main>
	<h1>Reinstoffe und Gemische</h1>
	<div class="intro">
		<p>
			Ein <b>Reinstoff</b> besteht aus einer einzigen Teilchensorte und hat feste Eigenschaften. Ein <b>Gemisch</b>
			enthält mehrere Teilchensorten; es lässt sich mit physikalischen Methoden trennen.
		</p>
		<p>
			<b>Homogen</b> heisst: auch unter dem Mikroskop einheitlich. <b>Heterogen</b> heisst: die Bestandteile sind (mit
			blossem Auge oder Mikroskop) unterscheidbar. Ist ein Stoff fein in einem anderen verteilt, spricht man von einer
			<b>Dispersion</b>.
		</p>
		<p class="hint">
			Vergleiche die Ansicht <i>mit blossem Auge</i> (makroskopisch) mit dem <i>Teilchenmodell</i> (mikroskopisch).
			Feste Teilchen schwingen an ihrem Platz, flüssige gleiten aneinander vorbei, gasförmige fliegen frei herum.
		</p>
	</div>

	<div class="controls">
		<div class="segmented" role="group" aria-label="Ansicht">
			{#each VIEWS as v (v.value)}
				<button class:active={view === v.value} onclick={() => (view = v.value)}>{v.label}</button>
			{/each}
		</div>
		<label><input type="checkbox" bind:checked={showClassification} /> Einordnung zeigen</label>
		<button class="pause" onclick={() => (paused = !paused)}>{paused ? '▶ Bewegung' : '⏸ Anhalten'}</button>
	</div>

	<div class="grid">
		{#each CARDS as card (card.id)}
			<MixtureCard {card} {view} {showClassification} {paused} />
		{/each}
	</div>
</main>

<style>
	main {
		max-width: 1150px;
		margin: 0 auto;
		padding: 48px 20px 40px;
	}

	h1 {
		font-size: 1.8rem;
		font-weight: 300;
		color: #ddd;
		margin: 0 0 16px;
	}

	.intro {
		color: #bbb;
		font-size: 0.95rem;
		line-height: 1.5;
		max-width: 800px;
	}

	.intro p {
		margin: 0 0 8px;
	}

	.hint {
		color: #9fd3a8;
	}

	.controls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 16px;
		margin: 16px 0 20px;
		font-size: 0.9rem;
	}

	.segmented {
		display: flex;
		border: 1px solid #555;
		border-radius: 6px;
		overflow: hidden;
	}

	.segmented button,
	.pause {
		background: #2b2b2b;
		color: #ddd;
		border: none;
		padding: 6px 12px;
		cursor: pointer;
		font-size: 0.85rem;
	}

	.segmented button + button {
		border-left: 1px solid #555;
	}

	.segmented button.active {
		background: #2a7d2a;
		color: #fff;
	}

	.pause {
		border: 1px solid #555;
		border-radius: 6px;
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 16px;
	}

	@media (max-width: 950px) {
		.grid {
			grid-template-columns: repeat(2, 1fr);
		}
	}

	@media (max-width: 620px) {
		.grid {
			grid-template-columns: 1fr;
		}
	}
</style>
