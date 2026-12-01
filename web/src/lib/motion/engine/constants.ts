export const SCREEN_WIDTH = 1200;
export const SCREEN_HEIGHT = 800;

export const DEFAULT_HERTZ = 60;
export const MIN_HERTZ = 10;
export const MAX_HERTZ = 200;

/** Room temperature used as the default target. */
export const DEFAULT_TEMPERATURE_K = 293;
export const MIN_TEMPERATURE_K = 0;
export const MAX_TEMPERATURE_K = 600;

/**
 * Mean kinetic energy per particle (in px²/tick² · mass units) per kelvin.
 * Chosen so that a mass-1 particle has v_rms ≈ 2.5 px/tick at 293 K.
 * In 2D the mean kinetic energy per particle equals kT.
 */
export const KE_PER_KELVIN = 3.125 / 293;

/** Fraction of the temperature error the thermostat corrects per tick. */
export const THERMOSTAT_COUPLING = 0.05;

/** Collision grid cell size; must be ≥ the largest diameter of grid particles. */
export const GRID_CELL = 24;

// Brownian motion
export const BROWN_SMALL_RADIUS = 4;
export const BROWN_SMALL_MASS = 1;
export const BROWN_BIG_RADIUS = 24;
export const BROWN_BIG_MASS = 6;
export const DEFAULT_BROWN_SMALL_COUNT = 1500;
export const TRAIL_MAX_POINTS = 4000;

// Diffusion
export const DIFF_RADIUS = 5;
export const DIFF_MASS = 1;
export const DEFAULT_DIFF_COUNT = 250;

// Osmosis
export const WATER_RADIUS = 4;
export const WATER_MASS = 1;
export const SOLUTE_RADIUS = 11;
export const SOLUTE_MASS = 4;
export const DEFAULT_WATER_COUNT = 500;
export const DEFAULT_SOLUTE_COUNT = 40;
export const MEMBRANE_MASS = 20;
export const MEMBRANE_DAMPING = 0.99;
export const DEFAULT_MEMBRANE_STIFFNESS = 0.0015;
/** Membrane cannot get closer than this to either outer wall. */
export const MEMBRANE_MARGIN = 120;

/** Smoothing factor for the per-tick pressure estimate (exponential moving average). */
export const PRESSURE_SMOOTHING = 0.002;
