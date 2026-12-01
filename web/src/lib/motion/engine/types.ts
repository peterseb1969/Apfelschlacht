export type MotionMode = 'brown' | 'diffusion' | 'osmosis';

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
	diffCountA: number;
	diffCountB: number;
	waterCount: number;
	soluteCount: number;
	membraneStiffness: number;
	membraneFixed: boolean;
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
	trail: { x: number; y: number }[];
	brownDistance: number;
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
