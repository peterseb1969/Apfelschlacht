<script lang="ts">
	import { onMount } from 'svelte';
	import { drawBeam, setupCanvas } from '../canvas';
	import { BAND_NAMES, DYES, OBJECTS, SOURCES, colorName, complement, cssColor, filterLight, subtractivePath, type Bands, type Dye } from '../light';
	import { hidden, showSpectrum, subtractive } from '../lightStore';
	import SpectrumBar from './SpectrumBar.svelte';

	const W = 560, H = 430;
	const LAMP = { x: 50, y: 110 };
	const FILTER_X: Record<Dye['id'], number> = { c: 165, m: 230, y: 295 };
	const OBJ = { x: 465, y: 110 };
	const EYE = { x: 250, y: 360 };

	let canvas: HTMLCanvasElement;
	let ctx: CanvasRenderingContext2D;

	let path = $derived(subtractivePath($subtractive));
	let object = $derived(OBJECTS.find((o) => o.id === $subtractive.object)!);

	/** Names of the bands a light has but a filter or surface takes away. */
	function absorbed(before: Bands, pass: Bands): string {
		const gone = BAND_NAMES.filter((_, b) => before[b] > 0.02 && pass[b] < 0.5);
		return gone.length ? gone.join(' und ') : 'nichts';
	}

	function drawObject(id: string, color: string, hide: boolean) {
		const { x, y } = OBJ;
		ctx.save();
		ctx.fillStyle = hide ? '#3a3a3a' : color;
		ctx.strokeStyle = '#777';
		ctx.lineWidth = 1.5;
		ctx.beginPath();
		switch (id) {
			case 'leaf':
				ctx.moveTo(x - 10, y - 70);
				ctx.quadraticCurveTo(x + 55, y - 20, x - 5, y + 70);
				ctx.quadraticCurveTo(x - 50, y, x - 10, y - 70);
				break;
			case 'tomato':
				ctx.arc(x + 10, y, 52, 0, Math.PI * 2);
				break;
			case 'banana':
				ctx.moveTo(x + 10, y - 75);
				ctx.quadraticCurveTo(x + 60, y, x + 5, y + 75);
				ctx.quadraticCurveTo(x + 30, y, x - 5, y - 70);
				ctx.closePath();
				break;
			case 'shirt':
				ctx.moveTo(x - 25, y - 60);
				ctx.lineTo(x + 25, y - 60);
				ctx.lineTo(x + 55, y - 35);
				ctx.lineTo(x + 40, y - 20);
				ctx.lineTo(x + 28, y - 30);
				ctx.lineTo(x + 28, y + 60);
				ctx.lineTo(x - 28, y + 60);
				ctx.lineTo(x - 28, y - 30);
				ctx.lineTo(x - 40, y - 20);
				ctx.lineTo(x - 55, y - 35);
				ctx.closePath();
				break;
			case 'coal':
				ctx.moveTo(x - 30, y - 35);
				ctx.lineTo(x + 25, y - 45);
				ctx.lineTo(x + 50, y + 5);
				ctx.lineTo(x + 20, y + 45);
				ctx.lineTo(x - 35, y + 30);
				ctx.closePath();
				break;
			default: // paper
				ctx.rect(x - 5, y - 80, 50, 160);
		}
		ctx.fill();
		ctx.stroke();
		if (hide) {
			ctx.fillStyle = '#ddd';
			ctx.font = 'bold 22px sans-serif';
			ctx.textAlign = 'center';
			ctx.fillText('?', x + 10, y + 8);
		}
		ctx.restore();
	}

	function drawEye() {
		const { x, y } = EYE;
		ctx.save();
		ctx.strokeStyle = '#ccc';
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.moveTo(x - 30, y);
		ctx.quadraticCurveTo(x, y - 24, x + 30, y);
		ctx.quadraticCurveTo(x, y + 24, x - 30, y);
		ctx.stroke();
		ctx.fillStyle = '#5d6d7e';
		ctx.beginPath();
		ctx.arc(x, y, 10, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = '#000';
		ctx.beginPath();
		ctx.arc(x, y, 4.5, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = '#aaa';
		ctx.font = '12px sans-serif';
		ctx.textAlign = 'center';
		ctx.fillText('Auge', x, y + 32);
		ctx.restore();
	}

	function draw() {
		if (!ctx) return;
		const s = $subtractive;
		const spectrum = $showSpectrum;
		const hide = $hidden.subtractive;
		ctx.clearRect(0, 0, W, H);
		ctx.fillStyle = '#101010';
		ctx.fillRect(0, 0, W, H);

		// beam from the lamp through the filters to the object
		let light = SOURCES.find((x) => x.id === s.source)!.light;
		let x = LAMP.x + 22;
		for (const d of DYES) {
			if (!s.dyes[d.id]) continue;
			drawBeam(ctx, x, LAMP.y, FILTER_X[d.id], LAMP.y, light, spectrum);
			x = FILTER_X[d.id];
			light = filterLight(light, d.pass);
		}
		drawBeam(ctx, x, LAMP.y, OBJ.x - 20, LAMP.y, light, spectrum);

		// reflected light to the eye
		const toEye = path.eye;
		if (hide) {
			ctx.save();
			ctx.setLineDash([4, 5]);
			ctx.strokeStyle = '#777';
			ctx.beginPath();
			ctx.moveTo(OBJ.x - 15, LAMP.y + 20);
			ctx.lineTo(EYE.x + 20, EYE.y - 15);
			ctx.stroke();
			ctx.restore();
			ctx.fillStyle = '#ddd';
			ctx.font = 'bold 18px sans-serif';
			ctx.textAlign = 'center';
			ctx.fillText('?', (OBJ.x + EYE.x) / 2 + 12, (LAMP.y + EYE.y) / 2);
		} else {
			drawBeam(ctx, OBJ.x - 15, LAMP.y + 20, EYE.x + 22, EYE.y - 14, toEye, spectrum, 12);
		}

		// lamp
		ctx.fillStyle = cssColor(path.lamp);
		ctx.beginPath();
		ctx.arc(LAMP.x, LAMP.y, 20, 0, Math.PI * 2);
		ctx.fill();
		ctx.strokeStyle = '#888';
		ctx.lineWidth = 1.5;
		ctx.stroke();
		ctx.fillStyle = '#aaa';
		ctx.font = '12px sans-serif';
		ctx.textAlign = 'center';
		ctx.fillText('Lampe', LAMP.x, LAMP.y + 38);

		// filters (dyes)
		light = path.lamp;
		for (const d of DYES) {
			const fx = FILTER_X[d.id];
			ctx.save();
			if (s.dyes[d.id]) {
				ctx.fillStyle = cssColor(d.pass, 0.75);
				ctx.fillRect(fx - 7, LAMP.y - 45, 14, 90);
				ctx.fillStyle = '#ccc';
				ctx.font = '11px sans-serif';
				ctx.fillText(d.label, fx, LAMP.y - 52);
				ctx.fillStyle = '#e8a0a0';
				ctx.fillText('absorbiert', fx, LAMP.y + 62);
				ctx.fillText(absorbed(light, d.pass), fx, LAMP.y + 76);
				light = filterLight(light, d.pass);
			} else {
				ctx.setLineDash([3, 4]);
				ctx.strokeStyle = '#444';
				ctx.strokeRect(fx - 7, LAMP.y - 45, 14, 90);
			}
			ctx.restore();
		}

		drawObject(s.object, cssColor(filterLight(path.afterDyes, object.reflect)), hide);
		ctx.fillStyle = '#aaa';
		ctx.font = '12px sans-serif';
		ctx.textAlign = 'center';
		ctx.fillText(object.label, OBJ.x + 10, LAMP.y + 104);
		if (!hide) {
			ctx.fillStyle = '#e8a0a0';
			ctx.font = '11px sans-serif';
			ctx.fillText(`absorbiert ${absorbed(path.afterDyes, object.reflect)}`, OBJ.x + 10, LAMP.y + 120);
		}
		drawEye();
	}

	function setDye(id: Dye['id'], value: boolean) {
		subtractive.update((s) => ({ ...s, dyes: { ...s.dyes, [id]: value } }));
	}

	onMount(() => {
		ctx = setupCanvas(canvas, W, H);
		const unsubs = [subtractive.subscribe(() => queueMicrotask(draw)), showSpectrum.subscribe(draw), hidden.subscribe(draw)];
		return () => unsubs.forEach((u) => u());
	});
</script>

<section>
	<h2>Subtraktiv: Licht wegnehmen</h2>
	<p class="lead">
		Farbstoffe, Filter und Gegenstände <b>absorbieren</b> einen Teil des Lichts und lassen den Rest durch oder
		<b>reflektieren</b> ihn. Ins Auge gelangt nur, was übrig bleibt: es wird <b>dunkler</b>.
	</p>
	<canvas bind:this={canvas} style:aspect-ratio="{W} / {H}" aria-label="Licht von einer Lampe geht durch Farbfilter, trifft einen Gegenstand und gelangt ins Auge"></canvas>

	<div class="readout">
		{#if $hidden.subtractive}
			<span class="swatch unknown">?</span> Was sieht das Auge? Beantworte zuerst die Frage oben.
		{:else}
			<span class="swatch" style:background={cssColor(path.eye)}></span>
			Das Auge sieht: <b>{colorName(path.eye)}</b>
			{#if Math.max(...path.eye) < 0.02}<span class="note">(kein Licht kommt an)</span>{/if}
		{/if}
	</div>
	<div class="bars">
		<SpectrumBar light={path.lamp} label="Licht der Lampe" />
		<SpectrumBar light={path.afterDyes} label="nach den Filtern" />
		<SpectrumBar light={path.eye} label="ins Auge (reflektiert)" hidden={$hidden.subtractive} />
	</div>

	<div class="controls">
		<div class="row">
			<span class="what">Lampe</span>
			<div class="segmented" role="group" aria-label="Lampe">
				{#each SOURCES as src (src.id)}
					<button class:active={$subtractive.source === src.id} onclick={() => subtractive.update((s) => ({ ...s, source: src.id }))}>
						<span class="dot" style:background={cssColor(src.light)}></span>{src.short}
					</button>
				{/each}
			</div>
		</div>
		<div class="row">
			<span class="what">Filter / Farbstoff</span>
			<div class="toggles">
				{#each DYES as d (d.id)}
					<label class="check">
						<input type="checkbox" checked={$subtractive.dyes[d.id]} onchange={(e) => setDye(d.id, (e.target as HTMLInputElement).checked)} />
						<span class="dot" style:background={cssColor(d.pass)}></span>{d.label}
					</label>
				{/each}
			</div>
		</div>
		<div class="row">
			<span class="what">Gegenstand</span>
			<div class="segmented wrap" role="group" aria-label="Gegenstand">
				{#each OBJECTS as o (o.id)}
					<button class:active={$subtractive.object === o.id} onclick={() => subtractive.update((s) => ({ ...s, object: o.id }))}>{o.label}</button>
				{/each}
			</div>
		</div>
		<label class="check">
			<input type="checkbox" bind:checked={$showSpectrum} /> Licht als Spektrum zeigen (welche Farben enthält der Strahl?)
		</label>
	</div>

	<p class="tip">
		Mit <b>weissem Papier</b> wirken die Filter wie Druckfarben: Cyan + Gelb = Grün, Magenta + Gelb = Rot, Cyan + Magenta =
		Blau, alle drei = Schwarz. So arbeiten <b>Drucker</b>, und so mischt man beim <b>Malen</b>.
		Jeder Farbstoff absorbiert seine Komplementärfarbe:
		{#each DYES as d, i (d.id)}{d.label} absorbiert {colorName(complement(d.pass))}{i < DYES.length - 1 ? ', ' : '.'}{/each}
	</p>
</section>

<style>
	section {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	h2 {
		margin: 0;
		font-size: 1.2rem;
		font-weight: 500;
		color: #eee;
	}

	.lead,
	.tip {
		margin: 0;
		color: #bbb;
		font-size: 0.9rem;
		line-height: 1.45;
	}

	.tip {
		color: #9fd3a8;
		font-size: 0.85rem;
	}

	canvas {
		width: 100%;
		display: block;
		border: 1px solid #333;
		border-radius: 6px;
	}

	.readout {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 1rem;
		min-height: 30px;
	}

	.note {
		color: #999;
		font-size: 0.85rem;
	}

	.swatch {
		width: 26px;
		height: 26px;
		border-radius: 4px;
		border: 1px solid #666;
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}

	.swatch.unknown {
		background: #333;
		color: #ddd;
		font-weight: bold;
	}

	.bars {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.controls {
		display: flex;
		flex-direction: column;
		gap: 8px;
		font-size: 0.9rem;
	}

	.row {
		display: grid;
		grid-template-columns: 120px 1fr;
		align-items: center;
		gap: 10px;
	}

	.what {
		color: #aaa;
		font-size: 0.85rem;
	}

	.segmented {
		display: flex;
		border: 1px solid #555;
		border-radius: 6px;
		overflow: hidden;
		width: fit-content;
	}

	.segmented.wrap {
		flex-wrap: wrap;
	}

	.segmented button {
		background: #2b2b2b;
		color: #ddd;
		border: none;
		padding: 5px 10px;
		cursor: pointer;
		font-size: 0.82rem;
		display: flex;
		align-items: center;
		gap: 5px;
	}

	.segmented button + button {
		border-left: 1px solid #555;
	}

	.segmented button.active {
		background: #2a7d2a;
		color: #fff;
	}

	.toggles {
		display: flex;
		gap: 16px;
	}

	.check {
		display: flex;
		align-items: center;
		gap: 6px;
		cursor: pointer;
	}

	.dot {
		width: 12px;
		height: 12px;
		border-radius: 50%;
		display: inline-block;
	}
</style>
