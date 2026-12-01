<script lang="ts">
	import SpectrumStrip from '$lib/light/components/SpectrumStrip.svelte';
	import AdditivePanel from '$lib/light/components/AdditivePanel.svelte';
	import SubtractivePanel from '$lib/light/components/SubtractivePanel.svelte';
	import ComplementCards from '$lib/light/components/ComplementCards.svelte';
	import QuizPanel from '$lib/light/components/QuizPanel.svelte';
</script>

<svelte:head>
	<title>Farbe und Licht</title>
</svelte:head>

<main>
	<h1>Farbe und Licht</h1>
	<p class="intro">
		Weisses Licht ist ein <b>Gemisch</b> aus allen Spektralfarben: ein Prisma zerlegt es in Rot, Orange, Gelb, Grün, Blau
		und Violett. Farben entstehen auf zwei Arten: durch <b>Addieren</b> von Licht (Lampen, Bildschirm) oder durch
		<b>Wegnehmen</b> von Licht (Farbstoffe, Filter, farbige Gegenstände).
	</p>

	<QuizPanel />

	<SpectrumStrip />

	<div class="sides">
		<AdditivePanel />
		<SubtractivePanel />
	</div>

	<ComplementCards />

	<p class="model">
		Modell: Das Licht wird als durchgehendes Spektrum gezeichnet, gerechnet wird aber mit drei Bereichen (Rot, Grün, Blau),
		so wie das Auge mit seinen drei Zapfenarten. Echte Farbstoffe absorbieren nicht ganz so scharf getrennte Bereiche.
	</p>
</main>

<style>
	main {
		max-width: 1200px;
		margin: 0 auto;
		padding: 48px 20px 40px;
		display: flex;
		flex-direction: column;
		gap: 20px;
	}

	h1 {
		font-size: 1.8rem;
		font-weight: 300;
		color: #ddd;
		margin: 0;
	}

	.intro {
		color: #bbb;
		font-size: 0.95rem;
		line-height: 1.5;
		max-width: 850px;
		margin: 0;
	}

	.sides {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 28px;
	}

	.model {
		color: #888;
		font-size: 0.8rem;
		font-style: italic;
		margin: 0;
	}

	@media (max-width: 950px) {
		.sides {
			grid-template-columns: 1fr;
		}
	}
</style>
