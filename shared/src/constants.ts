// ============================================================
// Shared Constants for Fart Raft Game
// ============================================================

/** Maximum players per room */
export const MAX_PLAYERS = 4;

/** Room code length */
export const ROOM_CODE_LENGTH = 6;

/** Network tick rate (Hz) */
export const TICK_RATE = 20;

/** Physics step (seconds) */
export const PHYSICS_STEP = 1 / 60;

// --- Raft ---
/** Raft radius (meters) */
export const RAFT_RADIUS = 3.0;

/** Raft mass (kg) */
export const RAFT_MASS = 100;

/** Water drag coefficient */
export const WATER_DRAG = 0.4;

/** Angular drag */
export const ANGULAR_DRAG = 0.6;

// --- Fart Mechanics ---
/** Fart thrust force (Newtons) */
export const FART_FORCE = 180;

/** Heat gained per second of farting */
export const FART_HEAT_RATE = 35;

/** Heat lost per second when not farting */
export const FART_COOL_RATE = 25;

/** Max heat before overheat */
export const FART_MAX_HEAT = 100;

/** Overheat lockout duration (seconds) */
export const FART_OVERHEAT_DURATION = 2.0;

// --- Characters ---
/** Character offset from raft center (on the rim) */
export const CHARACTER_RAFT_OFFSET = 2.2;

/** Movement speed around the raft rim (radians/second) */
export const CHARACTER_MOVE_SPEED = 2.0;

/** Half-span of each player's locked quarter around their slot angle (radians, ~40 deg each side) */
export const QUARTER_HALF_SPAN = Math.PI * 0.22;

/**
 * Compute a player's starting baseAngle and locked halfSpan around the raft rim
 * based on total active player count:
 *  - 2 players: 180 deg apart (opposite), each locked to 180 deg (±90 deg)
 *  - 3 players: 120 deg apart, each locked to 120 deg (±60 deg)
 *  - 4 players:  90 deg apart, each locked to  90 deg (±45 deg)
 */
export function getPlayerSector(
  playerIndex: number,
  playerCount: number
): { baseAngle: number; halfSpan: number } {
  const count = Math.max(1, Math.min(MAX_PLAYERS, playerCount));
  if (count === 1) {
    return { baseAngle: 0, halfSpan: Math.PI };
  }
  const step = (Math.PI * 2) / count;
  return {
    baseAngle: playerIndex * step,
    halfSpan: step / 2,
  };
}

/** River centerline X offset at a given Z coordinate (winding curves) */
export function getRiverCenterX(z: number): number {
  if (z > -20) return 0;
  const d = Math.min(0, z + 20);
  return Math.sin(d * 0.025) * 9 + Math.sin(d * 0.011) * 5;
}

// --- River Course ---
/** River width (meters) */
export const RIVER_WIDTH = 16;

/** River bank height */
export const RIVER_BANK_HEIGHT = 3;

/** Starting Y position (above water) */
export const RAFT_START_Y = 0.3;

// --- Gameplay ---
/** Countdown seconds before game starts */
export const COUNTDOWN_SECONDS = 3;

/** Respawn delay after failure (seconds) */
export const RESPAWN_DELAY = 2.0;

/** Room idle timeout (minutes) */
export const ROOM_IDLE_TIMEOUT = 15;

/** Reconnection grace period (seconds) */
export const RECONNECT_GRACE_PERIOD = 30;

// --- Player Default Positions (angles around raft) ---
export const DEFAULT_SLOT_ANGLES: Record<number, number> = {
  0: 0,                    // Front
  1: Math.PI / 2,          // Right
  2: Math.PI,              // Back
  3: (3 * Math.PI) / 2,    // Left
};

// --- Animal assignments per slot ---
import { AnimalType } from './types';
export const SLOT_ANIMALS: Record<number, AnimalType> = {
  0: AnimalType.FROG,
  1: AnimalType.PIG,
  2: AnimalType.DUCK,
  3: AnimalType.CAT,
};
