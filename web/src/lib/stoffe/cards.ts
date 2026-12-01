import {
	COLORS, pureSubstance, alloy, solution, emulsion, suspension, foam, fog, smoke, mixtureOfSolids,
	type Scene
} from './scenes';

export interface LegendEntry {
	color: string;
	label: string;
}

export interface SubstanceCard {
	id: string;
	/** Everyday example, always visible (e.g. "Milch"). */
	example: string;
	/** Classification, hidden until "Einordnung zeigen" is on. */
	typeName: string;
	what: string;
	/** null = pure substance (neither homogeneous nor heterogeneous mixture) */
	homogeneous: boolean | null;
	dispersion: boolean;
	note: string;
	legend: LegendEntry[];
	/** CSS background for the view "mit blossem Auge". */
	macro: string;
	build: () => Scene;
}

const water: LegendEntry = { color: COLORS.water, label: 'Wasser' };
const air: LegendEntry = { color: COLORS.air, label: 'Luft' };

export const CARDS: SubstanceCard[] = [
	{
		id: 'reinstoff',
		example: 'Kupfer',
		typeName: 'Reinstoff',
		what: 'eine einzige Teilchensorte',
		homogeneous: null,
		dispersion: false,
		note: 'Feste Eigenschaften, z. B. eine genaue Schmelztemperatur.',
		legend: [{ color: COLORS.copper, label: 'Kupfer' }],
		macro: 'linear-gradient(135deg, #a0522d, #e0a070 45%, #b87333 55%, #8b4513)',
		build: pureSubstance
	},
	{
		id: 'legierung',
		example: 'Messing',
		typeName: 'Legierung',
		what: 'Metall in Metall',
		homogeneous: true,
		dispersion: false,
		note: 'Zinkteilchen nehmen zufällige Plätze im Kupfergitter ein. Mehr Zink: die Farbe wird goldgelb.',
		legend: [{ color: COLORS.copper, label: 'Kupfer' }, { color: COLORS.zinc, label: 'Zink' }],
		macro: '', // set from the zinc slider
		build: () => alloy(0.35)
	},
	{
		id: 'loesung',
		example: 'Salzwasser',
		typeName: 'Lösung',
		what: 'fest gelöst in flüssig',
		homogeneous: true,
		dispersion: false,
		note: 'Die Ionen des Salzes verteilen sich einzeln zwischen den Wasserteilchen; auch unter dem Mikroskop einheitlich.',
		legend: [water, { color: COLORS.sodium, label: 'Natrium-Ion' }, { color: COLORS.chloride, label: 'Chlorid-Ion' }],
		macro: 'linear-gradient(#d6ecf8, #a9d4ef)',
		build: () => solution()
	},
	{
		id: 'emulsion',
		example: 'Milch',
		typeName: 'Emulsion',
		what: 'flüssig in flüssig',
		homogeneous: false,
		dispersion: true,
		note: 'Fetttröpfchen schwimmen im Wasser; unter dem Mikroskop sichtbar.',
		legend: [water, { color: COLORS.fat, label: 'Fett' }],
		macro: 'linear-gradient(#fbfaf5, #efece2)',
		build: () => emulsion()
	},
	{
		id: 'suspension',
		example: 'Schlammwasser',
		typeName: 'Suspension',
		what: 'fest in flüssig',
		homogeneous: false,
		dispersion: true,
		note: 'Feste Körnchen schweben im Wasser und setzen sich mit der Zeit ab.',
		legend: [water, { color: COLORS.clay, label: 'Lehm' }],
		macro: 'linear-gradient(#9c7b5c, #6d5038)',
		build: () => suspension()
	},
	{
		id: 'schaum',
		example: 'Rasierschaum',
		typeName: 'Schaum',
		what: 'gasförmig in flüssig',
		homogeneous: false,
		dispersion: true,
		note: 'Gasblasen, getrennt durch dünne Flüssigkeitswände.',
		legend: [{ color: '#ecf0f1', label: 'Flüssigkeit' }, air],
		macro:
			'radial-gradient(circle at 20% 30%, #fff 0 9px, transparent 10px), radial-gradient(circle at 60% 55%, #fff 0 12px, transparent 13px), radial-gradient(circle at 82% 25%, #fff 0 8px, transparent 9px), radial-gradient(circle at 38% 75%, #fff 0 10px, transparent 11px), #e4e9ee',
		build: () => foam()
	},
	{
		id: 'nebel',
		example: 'Nebel',
		typeName: 'Nebel',
		what: 'flüssig in gasförmig',
		homogeneous: false,
		dispersion: true,
		note: 'Winzige Wassertröpfchen schweben in der Luft.',
		legend: [air, { color: COLORS.water, label: 'Wassertröpfchen' }],
		macro: 'linear-gradient(#dfe3e5, #b2bcc4)',
		build: () => fog()
	},
	{
		id: 'rauch',
		example: 'Rauch',
		typeName: 'Rauch',
		what: 'fest in gasförmig',
		homogeneous: false,
		dispersion: true,
		note: 'Feste Russkörnchen schweben in der Luft.',
		legend: [air, { color: COLORS.soot, label: 'Russ' }],
		macro: 'linear-gradient(#8a9496, #4b5354)',
		build: () => smoke()
	},
	{
		id: 'gemenge',
		example: 'Granit',
		typeName: 'Gemenge',
		what: 'fest in fest',
		homogeneous: false,
		dispersion: false,
		note: 'Körner aus verschiedenen Mineralien, schon von blossem Auge unterscheidbar.',
		legend: [
			{ color: COLORS.quartz, label: 'Quarz' },
			{ color: COLORS.feldspar, label: 'Feldspat' },
			{ color: COLORS.mica, label: 'Glimmer' }
		],
		macro:
			'radial-gradient(circle at 15% 20%, #2c3e50 0 4px, transparent 5px), radial-gradient(circle at 70% 35%, #2c3e50 0 3px, transparent 4px), radial-gradient(circle at 40% 70%, #2c3e50 0 5px, transparent 6px), radial-gradient(circle at 85% 80%, #2c3e50 0 3px, transparent 4px), radial-gradient(circle at 55% 15%, #e8a0a0 0 8px, transparent 9px), radial-gradient(circle at 25% 60%, #e8a0a0 0 10px, transparent 11px), radial-gradient(circle at 78% 60%, #e8a0a0 0 7px, transparent 8px), #cfd2d6',
		build: () => mixtureOfSolids()
	}
];
