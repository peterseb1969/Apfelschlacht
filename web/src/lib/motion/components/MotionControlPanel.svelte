<script lang="ts">
	import {
		MIN_HERTZ, MAX_HERTZ, MIN_TEMPERATURE_K, MAX_TEMPERATURE_K, MAX_BROWN_BIG_COUNT, TRAIL_LENGTH_OPTIONS,
		MAX_LEVEL_SOLUTE_COUNT
	} from '../engine/constants';
	import { running, config, latestState, type MotionConfig } from '../stores/motionStore';
	import type { MotionMode } from '../engine/types';

	let { onreset, onremovewall }: { onreset: () => void; onremovewall: () => void } = $props();

	const MODES: { value: MotionMode; label: string }[] = [
		{ value: 'brown', label: 'Brownsche Bewegung' },
		{ value: 'diffusion', label: 'Diffusion' },
		{ value: 'osmosis', label: 'Osmose (bewegliche Membran)' },
		{ value: 'osmosisLevel', label: 'Osmose (Flüssigkeitsspiegel)' }
	];

	/** The level experiment models liquid water; very low temperatures would freeze the model. */
	const LEVEL_MIN_TEMPERATURE_K = 150;

	function set<K extends keyof MotionConfig>(key: K, value: MotionConfig[K], reset = false) {
		config.update((c) => {
			const next = { ...c, [key]: value };
			if (next.mode === 'osmosisLevel') next.temperatureK = Math.max(LEVEL_MIN_TEMPERATURE_K, next.temperatureK);
			return next;
		});
		if (reset) onreset();
	}

	let minTemperature = $derived($config.mode === 'osmosisLevel' ? LEVEL_MIN_TEMPERATURE_K : MIN_TEMPERATURE_K);
	let meanBrownDistance = $derived(
		$latestState && $latestState.brownDistances.length
			? $latestState.brownDistances.reduce((a, b) => a + b, 0) / $latestState.brownDistances.length
			: 0
	);

	function num(e: Event): number {
		return Number((e.target as HTMLInputElement).value);
	}

	let celsius = $derived(Math.round($config.temperatureK - 273));
	let measuredK = $derived($latestState ? Math.round($latestState.temperatureK) : 0);
</script>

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
				Zwei Behälter, unten durch eine halbdurchlässige Membran verbunden. Zu Beginn stehen reines Wasser und
				Lösung gleich hoch. Wasser strömt in die Lösung: ihr Spiegel steigt, der Spiegel des reinen Wassers sinkt.
			</p>
			<p>
				Die höhere Flüssigkeitssäule drückt mit ihrem Gewicht zurück (<b>hydrostatischer Druck</b>). Sobald dieser
				Gegendruck so gross ist wie der <b>osmotische Druck</b>, bleibt der Höhenunterschied Δh stehen.
			</p>
			<p class="tip">
				Mehr gelöste Teilchen oder höhere Temperatur → grösseres Δh. Schalte den hydrostatischen Druck aus: dann hört
				das Einströmen nicht auf, bis der Behälter voll ist.
			</p>
			<p class="model">
				Die Spiegel zittern, weil hier nur wenige hundert Teilchen im Spiel sind; in echtem Wasser sind es so viele,
				dass sich das Zittern ausmittelt. Achte deshalb auf den Mittelwert von Δh.
			</p>
			<p class="model">
				Modell: Die Oberfläche wirkt wie ein Deckel, der die Flüssigkeit zusammenhält. Die höhere Seite drückt
				stärker, so wie eine höhere Wassersäule.
			</p>
		{:else}
			<p>
				Links reines Wasser, rechts eine Lösung (z. B. Zucker in Wasser). Die Membran ist
				<b>halbdurchlässig</b>: Wasserteilchen passen durch, die grösseren gelösten Teilchen nicht.
			</p>
			<p>
				Wasser strömt auf die Seite mit der höheren Konzentration an gelösten Teilchen: die Lösung nimmt zu und drückt die Membran nach
				links (Kirschen platzen im Regen, gesalzener Salat welkt). Die Federkraft steht für die Zellwand, die dagegenhält.
			</p>
			<p class="tip">
				Fixierte Membran: das Wasser kann nicht nachströmen. Dafür entsteht auf der Lösungsseite ein Überdruck, der
				<b>osmotische Druck</b>.
			</p>
		{/if}
	</div>

	<details open>
		<summary>Steuerung</summary>
		<div class="controls">
			<label>
				Temperatur: {$config.temperatureK} K ({celsius} °C)
				<input type="range" min={minTemperature} max={MAX_TEMPERATURE_K} step={10} value={$config.temperatureK} oninput={(e) => set('temperatureK', num(e))} />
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
				<label>
					Anzahl Wasserteilchen: {$config.levelWaterCount}
					<input type="range" min={300} max={1000} step={50} value={$config.levelWaterCount} onchange={(e) => set('levelWaterCount', num(e), true)} />
				</label>
				<label>
					Anzahl gelöste Teilchen: {$config.levelSoluteCount}
					<input type="range" min={0} max={MAX_LEVEL_SOLUTE_COUNT} step={5} value={$config.levelSoluteCount} onchange={(e) => set('levelSoluteCount', num(e), true)} />
				</label>
				<label class="checkbox-label">
					<input type="checkbox" checked={$config.hydrostatic} onchange={(e) => set('hydrostatic', (e.target as HTMLInputElement).checked)} />
					Hydrostatischer Druck (Gewicht der Säule)
				</label>
			{:else}
				<label>
					Anzahl Wasserteilchen: {$config.waterCount}
					<input type="range" min={100} max={1000} step={50} value={$config.waterCount} onchange={(e) => set('waterCount', num(e), true)} />
				</label>
				<label>
					Anzahl gelöste Teilchen: {$config.soluteCount}
					<input type="range" min={0} max={120} step={5} value={$config.soluteCount} onchange={(e) => set('soluteCount', num(e), true)} />
				</label>
				<label>
					Federkraft der Membran: {($config.membraneStiffness * 1000).toFixed(1)}
					<input type="range" min={0.0005} max={0.006} step={0.0005} value={$config.membraneStiffness} oninput={(e) => set('membraneStiffness', num(e))} disabled={$config.membraneFixed} />
				</label>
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
					<tr><td>Füllhöhe reines Wasser</td><td>{$latestState.levelLeft.toFixed(0)} px</td></tr>
					<tr><td>Füllhöhe Lösung</td><td>{$latestState.levelRight.toFixed(0)} px</td></tr>
					<tr><td>Höhenunterschied Δh (Mittel ~10 s)</td><td>{$latestState.levelDiffAvg.toFixed(0)} px</td></tr>
					<tr><td>Wasserteilchen links / rechts</td><td>{$latestState.waterLeft} / {$latestState.waterRight}</td></tr>
				{:else}
					<tr><td>Wasserteilchen links</td><td>{$latestState.waterLeft}</td></tr>
					<tr><td>Wasserteilchen rechts</td><td>{$latestState.waterRight}</td></tr>
					<tr><td>Volumen der Lösung</td><td>{$latestState.rightVolumePct.toFixed(0)} %</td></tr>
					<tr><td>Druck links / rechts</td><td>{$latestState.pressureLeft.toFixed(2)} / {$latestState.pressureRight.toFixed(2)}</td></tr>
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
