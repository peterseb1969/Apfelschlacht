<script lang="ts">
	import { DYES, LAMPS, colorName, complement, cssColor } from '../light';
	import { additive, subtractive } from '../lightStore';

	/** The three complementary pairs: a primary light colour and the dye that absorbs exactly it. */
	const PAIRS = LAMPS.map((l) => ({ lamp: l, dye: DYES.find((d) => colorName(complement(d.pass)) === l.label)! }));

	function show(pair: (typeof PAIRS)[number]) {
		// additive: the lamp colour plus its complement (the two other lamps) gives white
		additive.set({ on: { r: true, g: true, b: true }, level: { r: 1, g: 1, b: 1 } });
		// subtractive: white light through the complementary dye: exactly that colour is missing
		subtractive.set({ source: 'white', dyes: { c: false, m: false, y: false, [pair.dye.id]: true }, object: 'paper' });
	}
</script>

<section>
	<h2>Komplementärfarben</h2>
	<p class="lead">
		Zwei Farben sind komplementär, wenn sie als Licht zusammen <b>Weiss</b> ergeben. Ein Farbstoff absorbiert genau seine
		Komplementärfarbe.
	</p>
	<div class="cards">
		{#each PAIRS as pair (pair.lamp.id)}
			<div class="card">
				<div class="pair">
					<span class="swatch" style:background={cssColor(pair.lamp.color)}></span>
					<span class="arrow">↔</span>
					<span class="swatch" style:background={cssColor(pair.dye.pass)}></span>
				</div>
				<div class="names"><b>{pair.lamp.label}</b> ↔ <b>{pair.dye.label}</b></div>
				<div class="line">Licht: {pair.lamp.label} + {pair.dye.label} = Weiss</div>
				<div class="line">{pair.dye.label} absorbiert {pair.lamp.label}</div>
				<button onclick={() => show(pair)}>Zeigen</button>
			</div>
		{/each}
	</div>
</section>

<style>
	h2 {
		margin: 0 0 6px;
		font-size: 1.2rem;
		font-weight: 500;
	}

	.lead {
		margin: 0 0 10px;
		color: #bbb;
		font-size: 0.9rem;
	}

	.cards {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 12px;
	}

	.card {
		background: #222;
		border: 1px solid #3a3a3a;
		border-radius: 8px;
		padding: 12px;
		display: flex;
		flex-direction: column;
		gap: 6px;
		font-size: 0.88rem;
		color: #ccc;
	}

	.pair {
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.swatch {
		width: 36px;
		height: 36px;
		border-radius: 6px;
		border: 1px solid #555;
	}

	.arrow {
		font-size: 1.2rem;
		color: #aaa;
	}

	.names {
		color: #fff;
	}

	button {
		margin-top: 4px;
		width: fit-content;
		background: #333;
		color: #fff;
		border: 1px solid #666;
		border-radius: 5px;
		padding: 4px 10px;
		cursor: pointer;
		font-size: 0.82rem;
	}

	@media (max-width: 700px) {
		.cards {
			grid-template-columns: 1fr;
		}
	}
</style>
