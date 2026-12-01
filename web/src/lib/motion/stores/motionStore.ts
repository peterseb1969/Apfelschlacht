import { writable } from 'svelte/store';
import type { MotionChartPoint, MotionMode, MotionState } from '../engine/types';
import {
	DEFAULT_HERTZ, DEFAULT_TEMPERATURE_K, DEFAULT_BROWN_SMALL_COUNT, DEFAULT_DIFF_COUNT,
	DEFAULT_WATER_COUNT, DEFAULT_SOLUTE_COUNT, DEFAULT_MEMBRANE_STIFFNESS,
	DEFAULT_BROWN_BIG_COUNT, DEFAULT_LEVEL_SOLUTE_COUNT, DEFAULT_TRAIL_LENGTH
} from '../engine/constants';

export interface MotionConfig {
	mode: MotionMode;
	hertz: number;
	temperatureK: number;
	// Brownian motion
	brownSmallCount: number;
	brownBigCount: number;
	trailLength: number;
	showSmall: boolean;
	showTrail: boolean;
	// Diffusion
	diffCountA: number;
	diffCountB: number;
	// Osmosis
	waterCount: number;
	soluteCount: number;
	membraneStiffness: number;
	membraneFixed: boolean;
	// Osmosis with liquid levels
	levelSoluteCount: number;
	// Both osmosis experiments: colour water by the side it started on
	colorByOrigin: boolean;
	originColorLeft: string;
	originColorRight: string;
}

export const running = writable(false);

export const config = writable<MotionConfig>({
	mode: 'brown',
	hertz: DEFAULT_HERTZ,
	temperatureK: DEFAULT_TEMPERATURE_K,
	brownSmallCount: DEFAULT_BROWN_SMALL_COUNT,
	brownBigCount: DEFAULT_BROWN_BIG_COUNT,
	trailLength: DEFAULT_TRAIL_LENGTH,
	showSmall: true,
	showTrail: true,
	diffCountA: DEFAULT_DIFF_COUNT,
	diffCountB: DEFAULT_DIFF_COUNT,
	waterCount: DEFAULT_WATER_COUNT,
	soluteCount: DEFAULT_SOLUTE_COUNT,
	membraneStiffness: DEFAULT_MEMBRANE_STIFFNESS,
	membraneFixed: false,
	levelSoluteCount: DEFAULT_LEVEL_SOLUTE_COUNT,
	colorByOrigin: false,
	originColorLeft: '#3498db',
	originColorRight: '#76d7c4'
});

export const chartData = writable<MotionChartPoint[]>([]);
export const latestState = writable<MotionState | null>(null);
