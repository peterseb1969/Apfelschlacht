export type MotionMode = 'brown' | 'diffusion' | 'osmosis' | 'osmosisLevel';

export type MotionSpecies = 'small' | 'big' | 'A' | 'B' | 'water' | 'solute';

export interface MotionParticle {
	id: number;
	species: MotionSpecies;
	x: number;
	y: number;
	vx: number;
	vy: number;
	r: number;
	m: number;
}

export interface MotionSettings {
	brownSmallCount: number;
	brownBigCount: number;
	/** Maximum trail points per large particle; 0 = unlimited (thinned out). */
	trailLength: number;
	diffCountA: number;
	diffCountB: number;
	waterCount: number;
	soluteCount: number;
	membraneStiffness: number;
	membraneFixed: boolean;
	levelWaterCount: number;
	levelSoluteCount: number;
	/** Lids feel extra pressure proportional to the liquid height (ρ·g·h). */
	hydrostatic: boolean;
}

export interface MotionState {
	mode: MotionMode;
	running: boolean;
	simTime: number;
	width: number;
	height: number;
	particles: MotionParticle[];
	temperatureK: number;
	/** x position of the dividing wall / membrane, or null if there is none */
	dividerX: number | null;
	wallPresent: boolean;
	/** Inner walls of the containers (whole box except in osmosisLevel mode). */
	boxLeft: number;
	boxRight: number;
	/** One path per large particle (Brownian motion). */
	trails: { x: number; y: number }[][];
	/** Distance of each large particle from its start. */
	brownDistances: number[];
	/** Liquid level per side in px above the floor (osmosisLevel). */
	levelLeft: number;
	levelRight: number;
	/** Liquid height at the start (both sides start equal). */
	levelStart: number;
	/** Level difference (solution − pure water), averaged over about 10 s. */
	levelDiffAvg: number;
	/** y coordinate of the top of the membrane (osmosisLevel); solid wall above. */
	membraneTop: number;
	diffAOnLeftPct: number;
	diffBOnRightPct: number;
	waterLeft: number;
	waterRight: number;
	rightVolumePct: number;
	pressureLeft: number;
	pressureRight: number;
}

export interface MotionChartPoint {
	time: number;
	values: Record<string, number>;
}
