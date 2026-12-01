<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { setupCanvas } from '../canvas';
	import { LAMPS, colorName, cssColor, lampMix, type Bands, type Lamp } from '../light';
	import { additive, hidden } from '../lightStore';
	import SpectrumBar from './SpectrumBar.svelte';

	const W = 560, H = 440;
	const R = 84;
	const LAMP_POS: Record<Lamp['id'], { x: number; y: number }> = { r: { x: 110, y: 40 }, g: { x: 280, y: 40 }, b: { x: 450, y: 40 } };
	const SPOT: Record<Lamp['id'], { x: number; y: number }> = { r: { x: 233, y: 262 }, g: { x: 327, y: 262 }, b: { x: 280, y: 340 } };
	const WALL_TOP = 150;

	let canvas: HTMLCanvasElement;
	let ctx: CanvasRenderingContext2D;
	/** The lamps that reach the selected spot of the wall. */
	let selected = $state<Lamp['id'][]>(['r', 'g', 'b']);

	function hits(x: number, y: number): Lamp['id'][] {
		return LAMPS.filter((l) => $additive.on[l.id] && Math.hypot(x - SPOT[l.id].x, y - SPOT[l.id].y) <= R).map((l) => l.id);
	}

	function lit(): Lamp['id'][] {
		return LAMPS.filter((l) => $additive.on[l.id]).map((l) => l.id);
	}

	let mix = $derived(lampMix($additive.level, selected.filter((id) => $additive.on[id])));
	let mixLabel = $derived(
		selected.filter((id) => $additive.on[id]).length === 0
			? 'kein Licht'
			: selected
					.filter((id) => $additive.on[id])
					.map((id) => LAMPS.find((l) => l.id === id)!.label)
					.join(' + ')
	);

	function draw() {
		if (!ctx) return;
		const { on, level } = $additive;
		const hide = $hidden.additive;
		ctx.clearRect(0, 0, W, H);
		ctx.fillStyle = '#101010';
		ctx.fillRect(0, 0, W, H);
		// wall (white, but dark where no light falls on it)
		ctx.fillStyle = '#1b1b1b';
		ctx.fillRect(20, WALL_TOP, W - 40, H - WALL_TOP - 12);
		ctx.strokeStyle = '#444';
		ctx.strokeRect(20.5, WALL_TOP + 0.5, W - 41, H - WALL_TOP - 13);
		ctx.font = '11px sans-serif';
		ctx.fillStyle = '#777';
		ctx.textAlign = 'left';
		ctx.fillText('weisse Wand im dunklen Raum', 28, H - 20);

		// lamps and faint beams
		ctx.globalCompositeOperation = 'lighter';
		for (const l of LAMPS) {
			if (!on[l.id]) continue;
			const p = LAMP_POS[l.id], s = SPOT[l.id];
			// (grey in the quiz: where coloured beams overlap they would give the answer away)
			ctx.fillStyle = hide ? 'rgba(120, 120, 120, 0.1)' : cssColor(l.color.map((v) => v * level[l.id]) as Bands, 0.13);
			ctx.beginPath();
			ctx.moveTo(p.x - 10, p.y + 14);
			ctx.lineTo(p.x + 10, p.y + 14);
			ctx.lineTo(s.x + R * 0.95, s.y);
			ctx.lineTo(s.x - R * 0.95, s.y);
			ctx.closePath();
			ctx.fill();
		}
		// light spots on the wall: light adds up
		for (const l of LAMPS) {
			if (!on[l.id]) continue;
			const s = SPOT[l.id];
			ctx.beginPath();
			ctx.arc(s.x, s.y, R, 0, Math.PI * 2);
			if (hide) {
				ctx.globalCompositeOperation = 'source-over';
				ctx.strokeStyle = cssColor(l.color);
				ctx.lineWidth = 2;
				ctx.stroke();
				ctx.globalCompositeOperation = 'lighter';
			} else {
				ctx.fillStyle = cssColor(l.color.map((v) => v * level[l.id]) as Bands);
				ctx.fill();
			}
		}
		ctx.globalCompositeOperation = 'source-over';
		for (const l of LAMPS) {
			const p = LAMP_POS[l.id];
			ctx.fillStyle = on[l.id] ? cssColor(l.color) : '#333';
			ctx.fillRect(p.x - 16, p.y - 14, 32, 28);
			ctx.strokeStyle = '#888';
			ctx.strokeRect(p.x - 16.5, p.y - 14.5, 33, 29);
			ctx.fillStyle = on[l.id] ? '#000' : '#999';
			ctx.textAlign = 'center';
			ctx.font = '11px sans-serif';
			ctx.fillText(l.label, p.x, p.y + 4);
		}

		// names of the mixed colours, or question marks in the quiz
		const regions: Record<string, { x: number; y: number; n: number }> = {};
		for (let y = WALL_TOP; y < H; y += 6) {
			for (let x = 20; x < W - 20; x += 6) {
				const h = hits(x, y);
				if (h.length === 0) continue;
				const key = h.join('');
				const r = (regions[key] ??= { x: 0, y: 0, n: 0 });
				r.x += x;
				r.y += y;
				r.n++;
			}
		}
		ctx.font = 'bold 13px sans-serif';
		ctx.textAlign = 'center';
		for (const [key, r] of Object.entries(regions)) {
			if (r.n < 8) continue;
			const ids = key.match(/[rgb]/g) as Lamp['id'][];
			if (hide && ids.length < 2) continue;
			const c = lampMix(level, ids);
			const bright = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 > 0.45;
			ctx.fillStyle = hide ? '#ddd' : bright ? '#000' : '#fff';
			ctx.fillText(hide ? '?' : colorName(c), r.x / r.n, r.y / r.n + 4);
		}
		if (lit().length === 0) {
			ctx.fillStyle = '#888';
			ctx.font = '13px sans-serif';
			ctx.fillText('Alle Lampen aus: die Wand ist dunkel', W / 2, 290);
		}
	}

	function onClick(e: MouseEvent) {
		const rect = canvas.getBoundingClientRect();
		const x = ((e.clientX - rect.left) / rect.width) * W;
		const y = ((e.clientY - rect.top) / rect.height) * H;
		selected = hits(x, y);
	}

	function toggle(id: Lamp['id'], value: boolean) {
		additive.update((a) => ({ ...a, on: { ...a.on, [id]: value } }));
	}

	function setLevel(id: Lamp['id'], value: number) {
		additive.update((a) => ({ ...a, level: { ...a.level, [id]: value } }));
	}

	onMount(() => {
		ctx = setupCanvas(canvas, W, H);
		const unsubs = [additive.subscribe(draw), hidden.subscribe(draw)];
		return () => unsubs.forEach((u) => u());
	});

	// switching lamps (or a quiz question) selects the spot where all lit lamps overlap
	let onKey = $derived(LAMPS.map((l) => ($additive.on[l.id] ? l.id : '')).join(''));
	$effect(() => {
		void onKey;
		selected = untrack(lit);
	});
</script>

<section>
	<h2>Additiv: Licht addieren</h2>
	<p class="lead">
		Drei farbige Lampen beleuchten eine weisse Wand. Wo sich die Lichtflecken überlagern, addiert sich das Licht: es
		wird <b>heller</b>. Klicke auf eine Stelle der Wand.
	</p>
	<canvas bind:this={canvas} style:aspect-ratio="{W} / {H}" onclick={onClick} aria-label="Drei Lampen in Rot, Grün und Blau beleuchten eine Wand"></canvas>

	<div class="readout">
		{#if $hidden.additive}
			<span class="swatch unknown">?</span> Welche Farbe entsteht? Beantworte zuerst die Frage oben.
		{:else}
			<span class="swatch" style:background={cssColor(mix)}></span>
			<b>{mixLabel}</b>&nbsp;=&nbsp;<b>{colorName(mix)}</b>
		{/if}
	</div>
	{#if !$hidden.additive}
		<div class="bar"><SpectrumBar light={mix} label="Licht an dieser Stelle" /></div>
	{/if}

	<div class="lamps">
		{#each LAMPS as l (l.id)}
			<div class="lamp">
				<label class="check">
					<input type="checkbox" checked={$additive.on[l.id]} onchange={(e) => toggle(l.id, (e.target as HTMLInputElement).checked)} />
					<span class="dot" style:background={cssColor(l.color)}></span>
					{l.label}
				</label>
				<input
					type="range"
					min="0"
					max="1"
					step="0.05"
					value={$additive.level[l.id]}
					disabled={!$additive.on[l.id]}
					aria-label="Helligkeit {l.label}"
					oninput={(e) => setLevel(l.id, Number((e.target as HTMLInputElement).value))}
				/>
				<span class="pct">{Math.round($additive.level[l.id] * 100)} %</span>
			</div>
		{/each}
	</div>

	<div class="screen">
		<div class="pixel" aria-hidden="true">
			{#each LAMPS as l (l.id)}
				<div
					class="sub"
					style:background={cssColor(l.color.map((v) => v * (selected.includes(l.id) && $additive.on[l.id] && !$hidden.additive ? $additive.level[l.id] : 0.08)) as Bands)}
				></div>
			{/each}
		</div>
		<p>
			<b>Bildschirm und Beamer</b> arbeiten so: jedes Pixel hat drei kleine Leuchtpunkte in Rot, Grün und Blau. Aus der
			Ferne mischt das Auge sie zu einer Farbe. Gelb auf dem Bildschirm enthält darum gar kein gelbes Licht, nur Rot und
			Grün. Mit den Helligkeitsreglern entstehen weitere Farben, z. B. Orange.
		</p>
	</div>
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

	.lead {
		margin: 0;
		color: #bbb;
		font-size: 0.9rem;
		line-height: 1.45;
	}

	canvas {
		width: 100%;
		display: block;
		border: 1px solid #333;
		border-radius: 6px;
		cursor: crosshair;
	}

	.readout {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 1rem;
		min-height: 30px;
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

	.lamps {
		display: flex;
		flex-direction: column;
		gap: 6px;
		font-size: 0.9rem;
	}

	.lamp {
		display: grid;
		grid-template-columns: 100px 1fr 48px;
		align-items: center;
		gap: 10px;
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

	.pct {
		text-align: right;
		color: #aaa;
		font-variant-numeric: tabular-nums;
	}

	.screen {
		display: flex;
		gap: 14px;
		align-items: center;
		background: #222;
		border-radius: 6px;
		padding: 10px 12px;
	}

	.screen p {
		margin: 0;
		font-size: 0.85rem;
		color: #bbb;
		line-height: 1.45;
	}

	.pixel {
		display: flex;
		gap: 3px;
		padding: 5px;
		background: #000;
		border-radius: 4px;
		flex-shrink: 0;
	}

	.sub {
		width: 12px;
		height: 42px;
		border-radius: 2px;
	}
</style>
