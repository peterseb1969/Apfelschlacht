/**
 * Light and colour, simplified to three bands of the visible spectrum.
 *
 * Light is drawn as a continuous spectrum, but every calculation works with three bands:
 * red (incl. orange, 595–700 nm), green (incl. yellow-green, 490–595 nm) and blue (incl. violet,
 * 400–490 nm). These are exactly the bands that the cones in the eye, screens (RGB) and printing
 * inks (CMY) work with, so additive and subtractive mixing come out as in the textbook.
 */

/** Intensities of the red, green and blue band, each 0 … 1. */
export type Bands = [number, number, number];

export const BAND_NAMES = ['Rot', 'Grün', 'Blau'] as const;
/** Wavelength ranges (nm) of the bands: red, green, blue. */
export const BAND_RANGES: [number, number][] = [
	[595, 700],
	[490, 595],
	[400, 490]
];

export const WHITE: Bands = [1, 1, 1];
export const BLACK: Bands = [0, 0, 0];

/** Which band a wavelength (nm) belongs to: 0 red, 1 green, 2 blue. */
export function bandOf(nm: number): 0 | 1 | 2 {
	return nm >= 595 ? 0 : nm >= 490 ? 1 : 2;
}

/** Additive mixing: light from several lamps on the same spot adds up (capped at full). */
export function addLight(...lights: Bands[]): Bands {
	const out: Bands = [0, 0, 0];
	for (const l of lights) for (let b = 0; b < 3; b++) out[b] = Math.min(1, out[b] + l[b]);
	return out;
}

/** Subtractive: a filter, ink or surface lets through (or reflects) only its share of each band. */
export function filterLight(light: Bands, ...filters: Bands[]): Bands {
	const out: Bands = [...light];
	for (const f of filters) for (let b = 0; b < 3; b++) out[b] *= f[b];
	return out;
}

/** Complementary colour: what is missing to white (additive), or what a dye absorbs. */
export function complement(c: Bands): Bands {
	return [1 - c[0], 1 - c[1], 1 - c[2]];
}

export function cssColor(c: Bands, alpha = 1): string {
	const v = c.map((x) => Math.round(Math.max(0, Math.min(1, x)) * 255));
	return alpha === 1 ? `rgb(${v[0]}, ${v[1]}, ${v[2]})` : `rgba(${v[0]}, ${v[1]}, ${v[2]}, ${alpha})`;
}

/** German colour name for a light (or a surface under white light). */
export function colorName(c: Bands): string {
	const m = Math.max(...c);
	if (m < 0.08) return 'Schwarz';
	const level = c.map((x) => (x / m > 0.75 ? 2 : x / m > 0.25 ? 1 : 0)).join('');
	const names: Record<string, string> = {
		'222': 'Weiss',
		'200': 'Rot',
		'020': 'Grün',
		'002': 'Blau',
		'220': 'Gelb',
		'022': 'Cyan',
		'202': 'Magenta',
		'210': 'Orange',
		'120': 'Gelbgrün',
		'021': 'Grün-Cyan',
		'012': 'Hellblau',
		'102': 'Violett',
		'201': 'Pink',
		'211': 'Rosa',
		'121': 'Hellgrün',
		'112': 'Hellblau',
		'221': 'Hellgelb',
		'122': 'Hellcyan',
		'212': 'Hellmagenta'
	};
	const name = names[level] ?? 'Mischfarbe';
	if (level === '222') return m > 0.75 ? 'Weiss' : 'Grau';
	return m < 0.5 ? `dunkles ${name}` : name;
}

/** Approximate colour of a wavelength (380–780 nm) for drawing the spectrum (after Dan Bruton). */
export function wavelengthColor(nm: number): Bands {
	let r = 0, g = 0, b = 0;
	if (nm < 440) { r = -(nm - 440) / 60; b = 1; }
	else if (nm < 490) { g = (nm - 440) / 50; b = 1; }
	else if (nm < 510) { g = 1; b = -(nm - 510) / 20; }
	else if (nm < 580) { r = (nm - 510) / 70; g = 1; }
	else if (nm < 645) { r = 1; g = -(nm - 645) / 65; }
	else { r = 1; }
	// dimmer towards the ends of the visible range
	const f = nm < 420 ? 0.3 + (0.7 * (nm - 380)) / 40 : nm > 700 ? 0.3 + (0.7 * (780 - nm)) / 80 : 1;
	return [r * f, g * f, b * f];
}

// ------------------------------------------------------------------ scenes

export interface Lamp {
	id: 'r' | 'g' | 'b';
	label: string;
	color: Bands;
}

export const LAMPS: Lamp[] = [
	{ id: 'r', label: 'Rot', color: [1, 0, 0] },
	{ id: 'g', label: 'Grün', color: [0, 1, 0] },
	{ id: 'b', label: 'Blau', color: [0, 0, 1] }
];

export interface LightSource {
	id: 'white' | 'red' | 'green' | 'blue';
	label: string;
	short: string;
	light: Bands;
}

export const SOURCES: LightSource[] = [
	{ id: 'white', label: 'Weisses Licht', short: 'Weiss', light: WHITE },
	{ id: 'red', label: 'Rotes Licht', short: 'Rot', light: [1, 0, 0] },
	{ id: 'green', label: 'Grünes Licht', short: 'Grün', light: [0, 1, 0] },
	{ id: 'blue', label: 'Blaues Licht', short: 'Blau', light: [0, 0, 1] }
];

export interface Dye {
	id: 'c' | 'm' | 'y';
	label: string;
	/** Share of each band the dye lets through. */
	pass: Bands;
}

/** The subtractive primaries: each removes (absorbs) exactly one band. */
export const DYES: Dye[] = [
	{ id: 'c', label: 'Cyan', pass: [0, 1, 1] },
	{ id: 'm', label: 'Magenta', pass: [1, 0, 1] },
	{ id: 'y', label: 'Gelb', pass: [1, 1, 0] }
];

export interface SceneObject {
	id: string;
	label: string;
	/** Share of each band the surface reflects (the rest it absorbs). */
	reflect: Bands;
}

export const OBJECTS: SceneObject[] = [
	{ id: 'paper', label: 'Weisses Papier', reflect: [1, 1, 1] },
	{ id: 'leaf', label: 'Blatt', reflect: [0, 1, 0] },
	{ id: 'tomato', label: 'Tomate', reflect: [1, 0, 0] },
	{ id: 'banana', label: 'Banane', reflect: [1, 1, 0] },
	{ id: 'shirt', label: 'Blaues T-Shirt', reflect: [0, 0, 1] },
	{ id: 'coal', label: 'Kohle', reflect: [0, 0, 0] }
];

export interface SubtractiveSetup {
	source: LightSource['id'];
	dyes: Record<Dye['id'], boolean>;
	object: string;
}

/** The light at each stage of the subtractive path: lamp → dyes/filters → object → eye. */
export function subtractivePath(s: SubtractiveSetup): { lamp: Bands; afterDyes: Bands; eye: Bands } {
	const lamp = SOURCES.find((x) => x.id === s.source)!.light;
	const afterDyes = filterLight(lamp, ...DYES.filter((d) => s.dyes[d.id]).map((d) => d.pass));
	const object = OBJECTS.find((o) => o.id === s.object) ?? OBJECTS[0];
	return { lamp, afterDyes, eye: filterLight(afterDyes, object.reflect) };
}

/** Additive: the light where the given lamps (with brightness 0 … 1) overlap. */
export function lampMix(levels: Record<Lamp['id'], number>, which: Lamp['id'][]): Bands {
	return addLight(...LAMPS.filter((l) => which.includes(l.id)).map((l) => l.color.map((x) => x * levels[l.id]) as Bands));
}
