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

// Osmosis with liquid levels: two containers of a DENSE liquid (discs covering ~65 % of
// the area, like molecules in a liquid). The two surfaces are coupled like a U-tube, so the
// total volume is exactly constant; the higher column presses back with ρ·g·Δh.
export const LEVEL_BOX_LEFT = 350;
export const LEVEL_BOX_RIGHT = 850;
export const LEVEL_WATER_RADIUS = 6;
export const LEVEL_SOLUTE_RADIUS = 9;
/** Same density as water: mass ∝ area. */
export const LEVEL_SOLUTE_MASS = (LEVEL_SOLUTE_RADIUS / LEVEL_WATER_RADIUS) ** 2;
/** Fraction of the area covered by particles (2D discs crystallise above ~0.70). */
export const LEVEL_AREA_FRACTION = 0.65;
export const LEVEL_START_HEIGHT = 500;
export const DEFAULT_LEVEL_SOLUTE_COUNT = 60;
export const MAX_LEVEL_SOLUTE_COUNT = 80;
/**
 * Extra water on the solution side so both closed containers start at equal pressure
 * (measured: the disc mixture needs about 0.25 extra water particles per dissolved particle).
 */
export const LEVEL_BALANCE_PER_SOLUTE = 0.25;
/** Sub-steps per tick: particles nearly touch, so they may only move a little at a time. */
export const LEVEL_SUBSTEPS = 8;
/** Hydrostatic counter-pressure per px of level difference (the ρ·g term). */
export const LEVEL_HYDROSTATIC = 1.5e-5;
/** Inertia and damping of the coupled surfaces. */
export const LEVEL_SURFACE_MASS = 100;
export const LEVEL_SURFACE_DAMPING = 0.98;
/** The membrane covers this bottom part of the divider; above it is a solid wall. */
export const LEVEL_MEMBRANE_FRACTION = 0.35;
/** Ticks the closed containers settle before the user can start. */
export const LEVEL_SETTLE_TICKS = 400;
/** The experiment models liquid water. */
export const LEVEL_MIN_TEMPERATURE_K = 280;
export const LEVEL_MAX_TEMPERATURE_K = 370;
/** Smoothing for displayed rates, pressures and Δh: about 10 s at 60 Hz. */
export const LEVEL_SMOOTHING = 1 / 600;
