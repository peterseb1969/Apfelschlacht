import { writable } from 'svelte/store';
import { DEFAULT_PRESSURE, type HistoryPoint, type Substance } from '../engine/PhaseSimulation';

export interface PhaseConfig {
	substance: Substance;
	/** −1 … +1: cooling … heating */
	power: number;
	pressure: number;
	openTop: boolean;
	/** Simulation frames per animation frame. */
	speed: number;
}

export const running = writable(false);

export const config = writable<PhaseConfig>({
	substance: 'liquid',
	power: 0.3,
	pressure: DEFAULT_PRESSURE,
	openTop: false,
	speed: 4
});

export interface PhaseStats {
	kelvin: number;
	solid: number;
	liquid: number;
	gas: number;
	heatPerParticle: number;
	escaped: number;
	lidHeight: number;
	particles: number;
	heaterLimited: boolean;
	/** Mixture: share of the volatile component in the gas and in the liquid/solid. */
	volatileInGas: number | null;
	volatileInCondensed: number | null;
}

export const stats = writable<PhaseStats | null>(null);
export const history = writable<HistoryPoint[]>([]);
