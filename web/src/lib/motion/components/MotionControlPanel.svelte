<script lang="ts">
	import {
		MIN_HERTZ, MAX_HERTZ, MIN_TEMPERATURE_K, MAX_TEMPERATURE_K, MAX_BROWN_BIG_COUNT, TRAIL_LENGTH_OPTIONS,
		MAX_LEVEL_SOLUTE_COUNT, LEVEL_MIN_TEMPERATURE_K, LEVEL_MAX_TEMPERATURE_K
	} from '../engine/constants';
	import { running, config, latestState, type MotionConfig } from '../stores/motionStore';
	import type { MotionMode } from '../engine/types';

	let {
		onreset,
		onremovewall,
		onopenmembrane
	}: { onreset: () => void; onremovewall: () => void; onopenmembrane: () => void } = $props();

	const MODES: { value: MotionMode; label: string }[] = [
		{ value: 'brown', label: 'Brownsche Bewegung' },
		{ value: 'diffusion', label: 'Diffusion' },
		{ value: 'osmosis', label: 'Osmose bei Gasen (bewegliche Membran)' },
		{ value: 'osmosisLevel', label: 'Osmose in Flüssigkeiten (Flüssigkeitsspiegel)' }
	];

	function set<K extends keyof MotionConfig>(key: K, value: MotionConfig[K], reset = false) {
		config.update((c) => {
			const next = { ...c, [key]: value };
			if (next.mode === 'osmosisLevel') {
				next.temperatureK = Math.min(LEVEL_MAX_TEMPERATURE_K, Math.max(LEVEL_MIN_TEMPERATURE_K, next.temperatureK));
			}
			return next;
		});
		if (reset) onreset();
	}

	let level = $derived($config.mode === 'osmosisLevel');
	let minTemperature = $derived(level ? LEVEL_MIN_TEMPERATURE_K : MIN_TEMPERATURE_K);
	let maxTemperature = $derived(level ? LEVEL_MAX_TEMPERATURE_K : MAX_TEMPERATURE_K);
	let meanBrownDistance = $derived(
		$latestState && $latestState.brownDistances.length
			? $latestState.brownDistances.reduce((a, b) => a + b, 0) / $latestState.brownDistances.length
			: 0
	);

	function num(e: Event): number {
		return Number((e.target as HTMLInputElement).value);
	}

	/** The permeating particles: helium in the gas experiment, water in the liquid one. */
	let permeating = $derived($config.mode === 'osmosis' ? 'Helium' : 'Wasser');
	let celsius = $derived(Math.round($config.temperatureK - 273));
	let measuredK = $derived($latestState ? Math.round($latestState.temperatureK) : 0);
</script>

{#snippet originControls()}
	<label class="checkbox-label">
		<input type="checkbox" checked={$config.colorByOrigin} onchange={(e) => set('colorByOrigin', (e.target as HTMLInputElement).checked)} />
		{permeating} nach Herkunft färben
	</label>
	{#if $config.colorByOrigin}
		<div class="color-row">
			<label class="color-label">
				<input type="color" value={$config.originColorLeft} oninput={(e) => set('originColorLeft', (e.target as HTMLInputElement).value)} />
				von links
			</label>
			<label class="color-label">
				<input type="color" value={$config.originColorRight} oninput={(e) => set('originColorRight', (e.target as HTMLInputElement).value)} />
				von rechts
			</label>
		</div>
	{/if}
{/snippet}

{#snippet originStats()}
	{#if $config.colorByOrigin && $latestState}
		<tr><td>Links: {permeating} von rechts</td><td>{$latestState.foreignWaterLeftPct.toFixed(1)} %</td></tr>
		<tr><td>Rechts: {permeating} von links</td><td>{$latestState.foreignWaterRightPct.toFixed(1)} %</td></tr>
	{/if}
{/snippet}

<div class="panel">
	<div class="buttons">
		<button class="primary" onclick={() => running.update((r) => !r)}>
			{$running ? '⏸ Pause' : '▶ Start'}
		</button>
		<button onclick={onreset}>⟳ Reset</button>
	</div>

	<label>
		Versuch
		<select value={$config.mode} onchange={(e) => set('mode', (e.target as HTMLSelectElement).value as MotionMode, true)}>
			{#each MODES as m (m.value)}
				<option value={m.value}>{m.label}</option>
			{/each}
		</select>
	</label>

	<div class="info">
		{#if $config.mode === 'brown'}
			<p>
				Unter dem Mikroskop sieht man nur das grosse Teilchen (z. B. ein Fetttröpfchen in Milch). Es zittert
				unregelmässig hin und her, weil es ständig von den unsichtbaren Wasserteilchen angestossen wird, mal mehr
				von der einen, mal mehr von der anderen Seite.
			</p>
			<p class="tip">
				Blende die kleinen Teilchen aus: so sieht es im Mikroskop aus (<b>makroskopisch</b>, Beobachtung). Blende sie
				ein: die Erklärung auf Teilchenebene (<b>mikroskopisch</b>).
			</p>
		{:else if $config.mode === 'diffusion'}
			<p>
				Zwei Stoffe sind durch eine Wand getrennt. Entferne die Wand: die Teilchen vermischen sich von selbst, nur
				durch ihre Bewegung. Am Ende ist überall gleich viel von beiden, ein <b>homogenes Gemisch</b>. Die Teilchen
				bewegen sich aber weiter.
			</p>
			<p class="tip">Vergleiche bei 100 K und bei 500 K: wärmer = schneller.</p>
		{:else if $config.mode === 'osmosisLevel'}
			<p>
				Zwei Behälter: links reines Wasser, rechts eine Lösung (z. B. Zucker in Wasser), beide gleich hoch gefüllt
				und unter gleichem Druck. Setze die <b>halbdurchlässige Membran</b> ein: Wasserteilchen passen durch, die
				grösseren gelösten Teilchen nicht.
			</p>
			<p>
				Auf der Lösungsseite sind einige Plätze an der Membran von gelösten Teilchen besetzt. Darum gelangt anfangs
				mehr Wasser nach rechts als zurück: der Spiegel der Lösung steigt.
			</p>
			<p>
				Die höhere Säule drückt stärker (<b>hydrostatischer Druck</b>). Druck heisst auf Teilchenebene: wie oft und
				wie heftig die Teilchen gegeneinander und gegen die Wände stossen. In der Flüssigkeit sitzen die Teilchen
				dicht an dicht; schon ein unmerkliches Zusammendrücken lässt sie viel häufiger anstossen, auch an der
				Membran. Sobald gleich viel Wasser in beide Richtungen durchgeht, bleibt Δh stehen: der Überdruck der
				Lösung ist dann so gross wie der <b>osmotische Druck</b>.
			</p>
			<p class="tip">Mehr gelöste Teilchen oder höhere Temperatur → grösseres Δh.</p>
			<p class="tip">
				Osmose im Alltag: Kirschen platzen im Regen (Wasser dringt in die zuckerreichen Früchte), gesalzener Salat
				welkt (Wasser verlässt die Blätter).
			</p>
			<p class="model">
				Pro Sekunde gehen in beide Richtungen rund 65 Wasserteilchen durch die Membran; der Netto-Fluss ist viel
				kleiner. Die Spiegel zittern, weil nur gut tausend Teilchen im Spiel sind; achte auf die Mittelwerte.
			</p>
		{:else}
			<p>
				Osmose gibt es auch bei Gasen. Links nur Helium, rechts ein Gemisch aus Helium und Luft. Die Membran ist
				<b>halbdurchlässig</b>: die kleinen Heliumteilchen passen durch, die grösseren Luftteilchen (Stickstoff,
				Sauerstoff) nicht.
			</p>
			<p>
				Helium verteilt sich, bis es auf beiden Seiten gleich dicht ist. Die Luftteilchen stossen zusätzlich gegen die
				Membran und drücken sie nach links: das Gemisch dehnt sich aus, und Helium strömt nach. Die Federkraft steht für
				eine elastische Haut, die dagegenhält.
			</p>
			<p class="tip">
				Beispiel: Ein mit Luft gefüllter Ballon, der in Helium liegt, wird grösser. Helium dringt viel schneller durch die
				Gummihaut ein, als Luft hinausgelangt.
			</p>
			<p class="tip">
				Fixierte Membran: es kann kein Helium nachströmen. Dafür ist der Druck auf der Gemischseite höher, und zwar
				genau um den Druck der Luftteilchen allein. Das ist der <b>osmotische Druck</b>. Van 't Hoff erkannte, dass
				gelöste Teilchen in einer Flüssigkeit denselben Druck erzeugen, als wären sie ein Gas im gleichen Volumen.
			</p>
		{/if}
	</div>

	<details open>
		<summary>Steuerung</summary>
		<div class="controls">
			<label>
				Temperatur: {$config.temperatureK} K ({celsius} °C)
				<input type="range" min={minTemperature} max={maxTemperature} step={level ? 5 : 10} value={$config.temperatureK} oninput={(e) => set('temperatureK', num(e))} />
			</label>
			<label>
				Hertz: {$config.hertz}
				<input type="range" min={MIN_HERTZ} max={MAX_HERTZ} step={10} value={$config.hertz} oninput={(e) => set('hertz', num(e))} />
			</label>

			{#if $config.mode === 'brown'}
				<label>
					Anzahl grosse Teilchen: {$config.brownBigCount}
					<input type="range" min={1} max={MAX_BROWN_BIG_COUNT} step={1} value={$config.brownBigCount} onchange={(e) => set('brownBigCount', num(e), true)} />
				</label>
				<label>
					Anzahl kleine Teilchen: {$config.brownSmallCount}
					<input type="range" min={200} max={2500} step={100} value={$config.brownSmallCount} onchange={(e) => set('brownSmallCount', num(e), true)} />
				</label>
				<label class="checkbox-label">
					<input type="checkbox" checked={$config.showSmall} onchange={(e) => set('showSmall', (e.target as HTMLInputElement).checked)} />
					Kleine Teilchen zeigen
				</label>
				<label>
					Spurlänge
					<select value={$config.trailLength} onchange={(e) => set('trailLength', Number((e.target as HTMLSelectElement).value))}>
						{#each TRAIL_LENGTH_OPTIONS as n (n)}
							<option value={n}>{n === 0 ? 'unbegrenzt' : `${n.toLocaleString('de-CH')} Punkte`}</option>
						{/each}
					</select>
				</label>
				<label class="checkbox-label">
					<input type="checkbox" checked={$config.showTrail} onchange={(e) => set('showTrail', (e.target as HTMLInputElement).checked)} />
					Spur zeigen
				</label>
			{:else if $config.mode === 'diffusion'}
				<label>
					Anzahl rot (links): {$config.diffCountA}
					<input type="range" min={20} max={500} step={10} value={$config.diffCountA} onchange={(e) => set('diffCountA', num(e), true)} />
				</label>
				<label>
					Anzahl blau (rechts): {$config.diffCountB}
					<input type="range" min={20} max={500} step={10} value={$config.diffCountB} onchange={(e) => set('diffCountB', num(e), true)} />
				</label>
				<button class="action" onclick={onremovewall} disabled={!$latestState?.wallPresent}>
					{$latestState?.wallPresent ? 'Trennwand entfernen' : 'Trennwand entfernt'}
				</button>
			{:else if $config.mode === 'osmosisLevel'}
				<button class="action" onclick={onopenmembrane} disabled={$latestState?.membraneOpen}>
					{$latestState?.membraneOpen ? 'Membran eingesetzt' : 'Membran einsetzen'}
				</button>
				{@render originControls()}
				<label>
					Anzahl gelöste Teilchen: {$config.levelSoluteCount}
					<input type="range" min={0} max={MAX_LEVEL_SOLUTE_COUNT} step={5} value={$config.levelSoluteCount} onchange={(e) => set('levelSoluteCount', num(e), true)} />
				</label>
			{:else}
				<label>
					Anzahl Heliumteilchen: {$config.waterCount}
					<input type="range" min={100} max={1000} step={50} value={$config.waterCount} onchange={(e) => set('waterCount', num(e), true)} />
				</label>
				<label>
					Anzahl Luftteilchen (rechts): {$config.soluteCount}
					<input type="range" min={0} max={120} step={5} value={$config.soluteCount} onchange={(e) => set('soluteCount', num(e), true)} />
				</label>
				<label>
					Federkraft der Membran: {($config.membraneStiffness * 1000).toFixed(1)}
					<input type="range" min={0.0005} max={0.006} step={0.0005} value={$config.membraneStiffness} oninput={(e) => set('membraneStiffness', num(e))} disabled={$config.membraneFixed} />
				</label>
				{@render originControls()}
				<label class="checkbox-label">
					<input type="checkbox" checked={$config.membraneFixed} onchange={(e) => set('membraneFixed', (e.target as HTMLInputElement).checked, true)} />
					Membran fixiert
				</label>
			{/if}
		</div>
	</details>

	{#if $latestState}
		<table class="stats">
			<tbody>
				<tr><td>Gemessene Temperatur</td><td>{measuredK} K ({measuredK - 273} °C)</td></tr>
				{#if $latestState.mode === 'brown'}
					<tr>
						<td>{$latestState.brownDistances.length > 1 ? 'Mittlerer Abstand vom Start' : 'Abstand vom Start'}</td>
						<td>{meanBrownDistance.toFixed(0)} px</td>
					</tr>
				{:else if $latestState.mode === 'diffusion'}
					<tr><td>Rot auf der linken Seite</td><td>{$latestState.diffAOnLeftPct.toFixed(0)} %</td></tr>
					<tr><td>Blau auf der rechten Seite</td><td>{$latestState.diffBOnRightPct.toFixed(0)} %</td></tr>
				{:else if $latestState.mode === 'osmosisLevel'}
					<tr><td>Füllhöhe reines Wasser / Lösung</td><td>{$latestState.levelLeft.toFixed(0)} / {$latestState.levelRight.toFixed(0)} px</td></tr>
					<tr><td>Höhenunterschied Δh (Mittel ~10 s)</td><td>{$latestState.levelDiffAvg.toFixed(0)} px</td></tr>
					<tr><td>Druck reines Wasser / Lösung</td><td>{$latestState.pressureLeft.toFixed(1)} / {$latestState.pressureRight.toFixed(1)}</td></tr>
					<tr><td>Überdruck der Lösung</td><td>{$latestState.overpressure.toFixed(2)}</td></tr>
					<tr><td>Gegendruck der Säule (ρ·g·Δh)</td><td>{$latestState.counterPressure.toFixed(2)}</td></tr>
					<tr><td>Wasser durch Membran → / ← pro s</td><td>{$latestState.rateLeftToRight.toFixed(1)} / {$latestState.rateRightToLeft.toFixed(1)}</td></tr>
					<tr><td>Netto in die Lösung geflossen</td><td>{$latestState.netTransfer} Teilchen</td></tr>
					{@render originStats()}
				{:else}
					<tr><td>Heliumteilchen links</td><td>{$latestState.waterLeft}</td></tr>
					<tr><td>Heliumteilchen rechts</td><td>{$latestState.waterRight}</td></tr>
					<tr><td>Volumen des Gemischs</td><td>{$latestState.rightVolumePct.toFixed(0)} %</td></tr>
					<tr><td>Druck links / rechts</td><td>{$latestState.pressureLeft.toFixed(2)} / {$latestState.pressureRight.toFixed(2)}</td></tr>
					{@render originStats()}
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

	.color-row {
		display: flex;
		gap: 16px;
	}

	.color-label {
		flex-direction: row;
		align-items: center;
		gap: 6px;
	}

	.color-label input[type='color'] {
		width: 32px;
		height: 22px;
		padding: 0;
		border: 1px solid #666;
		border-radius: 3px;
		background: none;
		cursor: pointer;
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

	.buttons {
		display: flex;
		gap: 8px;
	}

	.buttons button,
	.action {
		flex: 1;
		padding: 6px 12px;
		cursor: pointer;
		border: 1px solid #666;
		border-radius: 4px;
		font-size: 0.9rem;
		background: #333;
		color: white;
	}

	.buttons button.primary {
		background: #2a7d2a;
	}

	.action:disabled {
		opacity: 0.5;
		cursor: default;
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
</style>
