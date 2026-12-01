import { colorName, lampMix, subtractivePath, type Lamp, type SubtractiveSetup } from './light';

export interface QuizQuestion {
	text: string;
	/** Which side of the page the question sets up (its result stays hidden until answered). */
	side: 'additive' | 'subtractive' | 'none';
	additive?: Lamp['id'][];
	subtractive?: SubtractiveSetup;
	choices: string[];
	/** Fixed answer (for questions without a scene); otherwise computed from the model. */
	answer?: string;
	explanation: string;
}

const COLORS = ['Weiss', 'Schwarz', 'Rot', 'Grün', 'Blau', 'Gelb', 'Cyan', 'Magenta'];
const none = { c: false, m: false, y: false };

export const QUIZ: QuizQuestion[] = [
	{
		text: 'Ein Blatt wird mit weissem Licht beleuchtet. Welche Farbe sieht das Auge?',
		side: 'subtractive',
		subtractive: { source: 'white', dyes: none, object: 'leaf' },
		choices: COLORS,
		explanation: 'Weisses Licht enthält alle Farben. Das Blatt absorbiert Rot und Blau und reflektiert nur Grün.'
	},
	{
		text: 'Dasselbe Blatt wird nur mit rotem Licht beleuchtet. Welche Farbe sieht das Auge?',
		side: 'subtractive',
		subtractive: { source: 'red', dyes: none, object: 'leaf' },
		choices: COLORS,
		explanation:
			'Das Blatt absorbiert das rote Licht. Grünes Licht, das es reflektieren könnte, ist keines da: nichts gelangt ins Auge, das Blatt erscheint schwarz.'
	},
	{
		text: 'Eine rote und eine grüne Lampe beleuchten dieselbe Stelle einer weissen Wand. Welche Farbe entsteht?',
		side: 'additive',
		additive: ['r', 'g'],
		choices: COLORS,
		explanation: 'Additive Farbmischung: Rot + Grün = Gelb. So erzeugt ein Bildschirm Gelb, ohne gelbes Licht.'
	},
	{
		text: 'Grünes und blaues Licht fallen auf dieselbe Stelle. Welche Farbe entsteht?',
		side: 'additive',
		additive: ['g', 'b'],
		choices: COLORS,
		explanation: 'Grün + Blau = Cyan.'
	},
	{
		text: 'Alle drei Lampen (Rot, Grün, Blau) leuchten auf dieselbe Stelle. Welche Farbe entsteht?',
		side: 'additive',
		additive: ['r', 'g', 'b'],
		choices: COLORS,
		explanation: 'Rot + Grün + Blau = Weiss. Beim Addieren von Licht wird es heller.'
	},
	{
		text: 'Auf weisses Papier werden Cyan und Gelb übereinander gedruckt. Welche Farbe sieht man?',
		side: 'subtractive',
		subtractive: { source: 'white', dyes: { c: true, m: false, y: true }, object: 'paper' },
		choices: COLORS,
		explanation: 'Cyan absorbiert Rot, Gelb absorbiert Blau. Übrig bleibt nur Grün: C + Y = Grün.'
	},
	{
		text: 'Magenta und Gelb übereinander auf weissem Papier: welche Farbe?',
		side: 'subtractive',
		subtractive: { source: 'white', dyes: { c: false, m: true, y: true }, object: 'paper' },
		choices: COLORS,
		explanation: 'Magenta absorbiert Grün, Gelb absorbiert Blau. Übrig bleibt Rot: M + Y = Rot.'
	},
	{
		text: 'Cyan, Magenta und Gelb übereinander auf weissem Papier: welche Farbe?',
		side: 'subtractive',
		subtractive: { source: 'white', dyes: { c: true, m: true, y: true }, object: 'paper' },
		choices: COLORS,
		explanation: 'Jeder Farbstoff nimmt einen Teil weg, zusammen alles: C + M + Y = Schwarz. Beim Mischen von Farbstoffen wird es dunkler.'
	},
	{
		text: 'Eine Tomate wird mit grünem Licht beleuchtet. Welche Farbe sieht das Auge?',
		side: 'subtractive',
		subtractive: { source: 'green', dyes: none, object: 'tomato' },
		choices: COLORS,
		explanation: 'Die Tomate reflektiert nur Rot. Im grünen Licht gibt es kein Rot: sie erscheint schwarz.'
	},
	{
		text: 'Eine Banane (gelb) wird mit rotem Licht beleuchtet. Welche Farbe sieht das Auge?',
		side: 'subtractive',
		subtractive: { source: 'red', dyes: none, object: 'banana' },
		choices: COLORS,
		explanation: 'Gelb reflektiert Rot und Grün. Im roten Licht ist nur Rot vorhanden, also erscheint die Banane rot.'
	},
	{
		text: 'Welches Ende des sichtbaren Spektrums hat die höhere Energie?',
		side: 'none',
		choices: ['Rot', 'Violett'],
		answer: 'Violett',
		explanation: 'Violett hat die höchste Energie, Rot die niedrigste. Jenseits von Violett liegt UV-Licht (Sonnenbrand).'
	},
	{
		text: 'Was ist die Komplementärfarbe von Blau?',
		side: 'none',
		choices: COLORS.slice(2),
		answer: 'Gelb',
		explanation: 'Blau + Gelb (= Rot + Grün) ergibt zusammen Weiss. Ein gelber Farbstoff absorbiert genau das Blau.'
	}
];

/** The correct answer: fixed, or computed from the same model the page shows. */
export function answerOf(q: QuizQuestion): string {
	if (q.answer) return q.answer;
	if (q.side === 'additive') return colorName(lampMix({ r: 1, g: 1, b: 1 }, q.additive!));
	return colorName(subtractivePath(q.subtractive!).eye);
}
