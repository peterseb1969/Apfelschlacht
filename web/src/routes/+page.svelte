<script lang="ts">
	import { resolve } from '$app/paths';
</script>

<svelte:head>
	<title>Simulationen</title>
</svelte:head>

<div class="landing">
	<h1>Simulationen</h1>
	<div class="cards">
		<a class="card" href={resolve('/apfelschlacht')}>
			<div class="card-icon">🍎</div>
			<h2>Apfelschlacht</h2>
			<p>Zwei Nachbarn werfen Äpfel über den Zaun — wer hat zuerst einen sauberen Garten? Verschiedene Strategien im Vergleich.</p>
			<p class="en">Two neighbors throw apples over the fence — who clears their garden first? Comparing different strategies.</p>
		</a>
		<a class="card" href={resolve('/steady-state')}>
			<div class="card-icon">⚛</div>
			<h2>Steady State</h2>
			<p>Partikel-Simulation: Assoziation, Dissoziation und Gleichgewicht mit optionaler Schwerkraft.</p>
			<p class="en">Particle simulation: association, dissociation, and equilibrium with optional gravity.</p>
		</a>
		<a class="card" href={resolve('/chemistry')}>
			<div class="card-icon">🧪</div>
			<h2>Chemie</h2>
			<p>Echte chemische Reaktionen simulieren — Gleichgewicht, Le Chatelier und Druckeffekte.</p>
			<p class="en">Simulate real chemical reactions — equilibrium, Le Chatelier, and pressure effects.</p>
		</a>
		<a class="card" href={resolve('/teilchenbewegung')}>
			<div class="card-icon">🔬</div>
			<h2>Teilchenbewegung</h2>
			<p>Brownsche Bewegung, Diffusion und Osmose: das Teilchenmodell in Aktion.</p>
			<p class="en">Brownian motion, diffusion, and osmosis: the particle model in action.</p>
		</a>
		<a class="card" href={resolve('/stoffe')}>
			<div class="card-icon">🧱</div>
			<h2>Reinstoffe und Gemische</h2>
			<p>Reinstoff, Legierung, Lösung, Emulsion & Co.: mit blossem Auge und im Teilchenmodell.</p>
			<p class="en">Pure substances and mixtures: as seen by eye and in the particle model.</p>
		</a>
		<a class="card" href={resolve('/zustaende')}>
			<div class="card-icon">🌡️</div>
			<h2>Aggregatzustände</h2>
			<p>Schmelzen, Sieden, Sublimieren: das Temperatur-Energie-Diagramm im Teilchenmodell.</p>
			<p class="en">Melting, boiling, sublimation: the heating curve in the particle model.</p>
		</a>
		<a class="card" href={resolve('/farben')}>
			<div class="card-icon">🌈</div>
			<h2>Farbe und Licht</h2>
			<p>Spektrum, additive und subtraktive Farbmischung, Absorption und Reflexion, mit Quiz.</p>
			<p class="en">Spectrum, additive and subtractive colour mixing, absorption and reflection, with a quiz.</p>
		</a>
	</div>
	<footer class="credits">
		Player sprites by <a href="https://kenney.nl" target="_blank" rel="noopener">Kenney.nl</a> (CC0)
	</footer>
</div>

<style>
	.landing {
		min-height: 100vh;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		padding: 40px 20px;
	}

	h1 {
		font-size: 2rem;
		font-weight: 300;
		margin: 0 0 40px 0;
		color: #ccc;
	}

	.cards {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 24px;
		max-width: 1050px;
		width: 100%;
	}

	@media (max-width: 900px) {
		.cards {
			grid-template-columns: repeat(2, 1fr);
		}
	}

	@media (max-width: 600px) {
		.cards {
			grid-template-columns: 1fr;
		}
	}

	.card {
		background: #252525;
		border: 1px solid #3a3a3a;
		border-radius: 12px;
		padding: 32px 24px;
		text-decoration: none;
		color: inherit;
		transition: border-color 0.2s, transform 0.2s;
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
	}

	.card:hover {
		border-color: #666;
		transform: translateY(-2px);
	}

	.card-icon {
		font-size: 2.5rem;
		margin-bottom: 12px;
	}

	.card h2 {
		margin: 0 0 8px 0;
		font-size: 1.25rem;
		font-weight: 600;
	}

	.card p {
		margin: 0;
		font-size: 0.9rem;
		color: #999;
		line-height: 1.4;
	}

	.card p.en {
		margin-top: 6px;
		font-style: italic;
		color: #777;
		font-size: 0.82rem;
	}

	.credits {
		margin-top: 40px;
		font-size: 0.75rem;
		color: #666;
	}

	.credits a {
		color: #888;
		text-decoration: underline;
	}
</style>
