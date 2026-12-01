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
	/** Water only: the side it started on, so mixing can be followed. */
	origin?: 'left' | 'right';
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
	levelSoluteCount: number;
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
	/** Osmosis with liquid levels: heights above the floor, start height, membrane state. */
	levelLeft: number;
	levelRight: number;
	levelStart: number;
	membraneOpen: boolean;
	/** y coordinate of the top of the membrane; solid wall above. */
	membraneTop: number;
	/** Level difference (solution − pure water), averaged over about 10 s. */
	levelDiffAvg: number;
	/** Extra pressure of the solution side (P_right − P_left), averaged. */
	overpressure: number;
	/** Counter-pressure of the higher column, k·Δh (same units). */
	counterPressure: number;
	/** Water particles passing the membrane per second (at 60 Hz) in each direction, averaged. */
	rateLeftToRight: number;
	rateRightToLeft: number;
	/** Net water particles moved into the solution since the membrane was inserted. */
	netTransfer: number;
	/** Share (%) of the water on each side that started on the other side. */
	foreignWaterLeftPct: number;
	foreignWaterRightPct: number;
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
