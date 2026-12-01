<script lang="ts">
	import { running, config, stats, type PhaseConfig } from '../stores/phaseStore';
	import { PHASE_COLORS } from '../render/PhaseRenderer';
	import type { Substance } from '../engine/PhaseSimulation';

	let { onreset }: { onreset: () => void } = $props();

	const SUBSTANCES: { value: Substance; label: string }[] = [
		{ value: 'liquid', label: 'Modellstoff (fest, flüssig, gasförmig)' },
		{ value: 'dryice', label: 'Stoff wie Trockeneis' },
		{ value: 'mixture', label: 'Gemisch aus zwei Stoffen' }
	];

	function set<K extends keyof PhaseConfig>(key: K, value: PhaseConfig[K], reset = false) {
		config.update((c) => ({ ...c, [key]: value }));
		if (reset) onreset();
	}

	function chooseSubstance(value: Substance) {
		// dry ice sublimates when its vapour can escape: start it in an open container
		config.update((c) => ({ ...c, substance: value, openTop: value === 'dryice' }));
		onreset();
	}

	function num(e: Event): number {
		return Number((e.target as HTMLInputElement).value);
	}

	let celsius = $derived($stats ? Math.round($stats.kelvin - 273) : 0);
	let powerLabel = $derived(
		$config.power > 0 ? `Heizen ${Math.round($config.power * 100)} %` : $config.power < 0 ? `Kühlen ${Math.round(-$config.power * 100)} %` : 'aus'
	);
</script>

<div class="panel">
	<div class="buttons">
		<button class="primary" onclick={() => running.update((r) => !r)}>{$running ? '⏸ Pause' : '▶ Start'}</button>
		<button onclick={onreset}>⟳ Reset</button>
	</div>

	<label>
		Stoff
		<select value={$config.substance} onchange={(e) => chooseSubstance((e.target as HTMLSelectElement).value as Substance)}>
			{#each SUBSTANCES as s (s.value)}
				<option value={s.value}>{s.label}</option>
			{/each}
		</select>
	</label>

	<div class="info">
		<p>
			Die Teilchen ziehen sich gegenseitig an. Die Heizplatte führt gleichmässig Energie zu (beim Kühlen entzieht sie
			Energie). Die <b>Temperatur</b> ist ein Mass für die mittlere Bewegungsenergie der Teilchen.
		</p>
		{#if $config.substance === 'liquid'}
			<p>
				Beobachte das Diagramm: Anstieg (fest) – <b>Schmelzen</b> – Anstieg (flüssig) – <b>Sieden</b> – Anstieg
				(gasförmig). Während des Siedens bleibt die Temperatur fast gleich, obwohl Energie zugeführt wird: sie wird
				gebraucht, um die Anziehungskräfte zu überwinden (<b>Verdampfungswärme</b>), nicht für schnellere Teilchen.
				Sieden braucht viel mehr Energie als Schmelzen.
			</p>
			<p class="tip">Kühle danach: beim Kondensieren und Erstarren wird dieselbe Energie wieder frei.</p>
			<p class="tip">
				Leichterer Deckel = kleinerer Druck: der Stoff siedet bei tieferer Temperatur, wie Wasser auf dem Jungfraujoch.
			</p>
			<p class="tip">
				Offener Behälter, Heizung aus: die schnellsten Teilchen entweichen, der Rest kühlt ab (<b>Verdunstungskälte</b>).
				Verdunsten geschieht unter der Siedetemperatur und nur an der Oberfläche.
			</p>
			<p class="model">
				Modell: In einer flachen (2D-)Welt schmilzt ein Kristall über einen Temperaturbereich; echtes Eis hat einen
				scharfen Schmelzpunkt. Die Temperaturen sind Modellwerte: der Siedepunkt liegt bei etwa 100 °C, das Schmelzen
				aber tiefer als bei Wasser.
			</p>
		{:else if $config.substance === 'dryice'}
			<p>
				Ein Stoff wie Trockeneis (festes Kohlenstoffdioxid): seine Teilchen ziehen sich nur auf sehr kurze Distanz an.
				Im offenen Behälter geht er beim Erwärmen direkt vom festen in den gasförmigen Zustand über: er
				<b>sublimiert</b>. Die Temperatur bleibt dabei fast gleich (Sublimationswärme), wie bei echtem Trockeneis bei
				etwa −78 °C.
			</p>
			<p class="tip">
				Mit Deckel bleibt das Gas im Behälter, der Druck steigt, und der Stoff schmilzt. Auch echtes Kohlenstoffdioxid
				wird erst unter einem Druck von über 5 bar flüssig.
			</p>
			<p class="tip">Der umgekehrte Vorgang, Gas wird direkt fest, heisst <b>Resublimieren</b> (z. B. Raureif).</p>
		{:else}
			<p>
				Zwei Stoffe gemischt: die Teilchen mit hellem Punkt ziehen sich schwächer an und verdampfen leichter (wie
				Alkohol im Wasser). Zu Beginn des Siedens besteht der Dampf fast nur aus diesem Stoff; die Flüssigkeit enthält
				immer mehr vom anderen und siedet deshalb erst bei höherer Temperatur.
			</p>
			<p>
				Ein <b>Gemisch</b> siedet darum nicht bei einer festen Temperatur, sondern über einen Temperaturbereich. Ein
				<b>Reinstoff</b> hat eine genaue Siedetemperatur. Auf diesem Unterschied beruht die Destillation.
			</p>
		{/if}
	</div>

	<details open>
		<summary>Steuerung</summary>
		<div class="controls">
			<label>
				Wärmezufuhr: {powerLabel}
				<input type="range" min={-1} max={1} step={0.05} value={$config.power} oninput={(e) => set('power', num(e))} />
			</label>
			<div class="quick">
				<button onclick={() => set('power', -0.3)}>Kühlen</button>
				<button onclick={() => set('power', 0)}>Aus</button>
				<button onclick={() => set('power', 0.3)}>Heizen</button>
			</div>
			<label>
				Tempo: {$config.speed}×
				<input type="range" min={1} max={10} step={1} value={$config.speed} oninput={(e) => set('speed', num(e))} />
			</label>
			<label class="checkbox-label">
				<input type="checkbox" checked={$config.openTop} onchange={(e) => set('openTop', (e.target as HTMLInputElement).checked)} />
				Offener Behälter (kein Deckel)
			</label>
			{#if !$config.openTop}
				<label>
					Gewicht des Deckels (Druck): {Math.round(($config.pressure / 0.08) * 1013)} mbar
					<input type="range" min={0.03} max={0.12} step={0.005} value={$config.pressure} oninput={(e) => set('pressure', num(e))} />
				</label>
			{/if}
		</div>
	</details>

	{#if $stats?.heaterLimited}
		<p class="limit">Höchsttemperatur erreicht: die Heizung pausiert. Kühle, um den Rückweg zu sehen.</p>
	{/if}
	{#if $stats}
		<table class="stats">
			<tbody>
				<tr><td>Temperatur</td><td>{Math.round($stats.kelvin)} K ({celsius} °C)</td></tr>
				<tr>
					<td>
						<span class="dot" style:background={PHASE_COLORS[0]}></span> fest
						<span class="dot" style:background={PHASE_COLORS[1]}></span> flüssig
						<span class="dot" style:background={PHASE_COLORS[2]}></span> gasförmig
					</td>
					<td>{Math.round($stats.solid * 100)} / {Math.round($stats.liquid * 100)} / {Math.round($stats.gas * 100)} %</td>
				</tr>
				<tr><td>Zugeführte Energie (pro Teilchen)</td><td>{$stats.heatPerParticle.toFixed(2)}</td></tr>
				{#if $config.openTop}
					<tr><td>Entwichene Teilchen</td><td>{$stats.escaped}</td></tr>
				{/if}
				{#if $stats.volatileInGas !== null || $stats.volatileInCondensed !== null}
					<tr>
						<td>Anteil des leichter flüchtigen Stoffs: im Gas / in Flüssigkeit und Feststoff</td>
						<td>
							{$stats.volatileInGas === null ? '–' : Math.round($stats.volatileInGas * 100) + ' %'} /
							{$stats.volatileInCondensed === null ? '–' : Math.round($stats.volatileInCondensed * 100) + ' %'}
						</td>
					</tr>
				{/if}
			</tbody>
		</table>
	{/if}
</div>

<style>
	.panel {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.info {
		font-size: 0.85rem;
		line-height: 1.45;
		color: #ccc;
		background: #2a2a2a;
		border-radius: 4px;
		padding: 2px 10px;
	}

	.info .tip {
		color: #9fd3a8;
	}

	.info .model {
		color: #999;
		font-size: 0.78rem;
		font-style: italic;
	}

	details {
		border: 1px solid #444;
		border-radius: 4px;
	}

	summary {
		cursor: pointer;
		padding: 6px 10px;
		font-size: 0.95rem;
		font-weight: 600;
		user-select: none;
	}

	.controls {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 0 10px 10px;
	}

	label {
		display: flex;
		flex-direction: column;
		font-size: 0.85rem;
		gap: 2px;
	}

	.checkbox-label {
		flex-direction: row;
		align-items: center;
		gap: 6px;
	}

	input[type='range'] {
		width: 100%;
	}

	select {
		background: #333;
		color: white;
		border: 1px solid #666;
		border-radius: 4px;
		padding: 4px 6px;
		font-size: 0.9rem;
	}

	.buttons,
	.quick {
		display: flex;
		gap: 8px;
	}

	.buttons button,
	.quick button {
		flex: 1;
		padding: 6px 12px;
		cursor: pointer;
		border: 1px solid #666;
		border-radius: 4px;
		font-size: 0.9rem;
		background: #333;
		color: white;
	}

	.quick button {
		padding: 4px 8px;
		font-size: 0.8rem;
	}

	.buttons button.primary {
		background: #2a7d2a;
	}

	.limit {
		margin: 0;
		font-size: 0.85rem;
		color: #f5b041;
	}

	.stats {
		font-size: 0.85rem;
		border-collapse: collapse;
		width: 100%;
	}

	.stats td {
		padding: 3px 4px;
		border-bottom: 1px solid #333;
	}

	.stats td:last-child {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}

	.dot {
		width: 9px;
		height: 9px;
		border-radius: 50%;
		display: inline-block;
		margin-left: 4px;
	}
</style>
