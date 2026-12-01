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
export const DEFAULT_BROWN_BIG_COUNT = 1;
export const MAX_BROWN_BIG_COUNT = 5;
/** Trail length options (points per large particle); 0 = unlimited. */
export const TRAIL_LENGTH_OPTIONS = [1000, 5000, 20000, 0];
export const DEFAULT_TRAIL_LENGTH = 5000;
/** An unlimited trail is thinned out (every other point dropped) whenever it reaches this size. */
export const TRAIL_UNLIMITED_CAP = 20000;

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

// Osmosis with liquid levels: two containers whose lids are pistons.
// The lid force holds the liquid at a constant density (volume ∝ particle count);
// an optional term proportional to the lid height stands in for hydrostatic
// pressure ρ·g·h, so the level difference settles where ρ·g·Δh = osmotic pressure.
export const LEVEL_BOX_LEFT = 250;
export const LEVEL_BOX_RIGHT = 950;
export const LEVEL_WATER_RADIUS = 4;
export const LEVEL_SOLUTE_RADIUS = 9;
export const LEVEL_SOLUTE_MASS = 3;
export const DEFAULT_LEVEL_WATER_COUNT = 760;
export const DEFAULT_LEVEL_SOLUTE_COUNT = 60;
export const MAX_LEVEL_SOLUTE_COUNT = 80;
/** Smoothing for the displayed level difference: about 10 s at 60 Hz. */
export const LEVEL_DIFF_SMOOTHING = 1 / 600;
/** Target liquid density (particles per px²) held by the lids. */
export const LEVEL_DENSITY = 0.0025;
/** Extra lid pressure per px of height above the mean level of both sides (the ρ·g term). */
export const LEVEL_HYDROSTATIC = 5e-6;
export const LID_MASS = 50;
export const LID_DAMPING = 0.98;
/** The membrane covers the bottom part of the divider; above it is a solid wall. */
export const LEVEL_MEMBRANE_FRACTION = 0.5;
/** Ticks the liquid settles (membrane closed) before the experiment starts, per round. */
export const LEVEL_SETTLE_TICKS = 1200;
/** Rounds of settling and moving water between the sides until both start level. */
export const LEVEL_SETTLE_ROUNDS = 3;
/** Lowest possible liquid height in px. */
export const LID_MIN_HEIGHT = 20;
