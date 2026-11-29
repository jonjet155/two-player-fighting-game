// EMBERCLASH — fighter state: position, velocity, facing, health, meter and
// the current attack. Pure data plus the small helpers the combat step needs;
// drawing lives in render.js, hit resolution in combat.js.
import { FIGHTER_DEFS, FLOOR_Y, MAX_HEALTH } from './config.js';

/** A fresh fighter standing on the floor at `x`, facing `facing` (1 = right, -1 = left). */
export function makeFighter(defId, x, facing) {
  const def = FIGHTER_DEFS[defId];
  return {
    def,
    x,
    y: FLOOR_Y - def.height,
    vx: 0,
    vy: 0,
    facing,
    health: MAX_HEALTH,
    roundsWon: 0,
    onGround: true,
    blocking: false,
    // attack: null or { name, t } where t counts seconds since the move started
    attack: null,
    attackHit: false,
    specialCooldown: 0,
    flash: 0, // seconds of white hit-flash left
    walkPhase: 0,
  };
}

/** Is this fighter in the middle of an attack that cannot be interrupted? */
export function isBusy(f) {
  return f.attack !== null;
}

/** Start `name` attack if the fighter is free and (for special) off cooldown. */
export function startAttack(f, name, moves) {
  if (f.attack !== null || !f.onGround) return false;
  if (name === 'special' && f.specialCooldown > 0) return false;
  f.attack = { name, t: 0 };
  f.attackHit = false;
  if (name === 'special') f.specialCooldown = moves.special.cooldown;
  return true;
}

/** Advance timers; called once per fixed step by combat. */
export function tickFighter(f, dt) {
  if (f.specialCooldown > 0) f.specialCooldown -= dt;
  if (f.flash > 0) f.flash -= dt;
  if (f.attack !== null) f.attack.t += dt;
}

/** The attack has run past its total length and is done. */
export function attackFinished(f, moves) {
  if (f.attack === null) return true;
  const m = moves[f.attack.name];
  return f.attack.t >= m.startup + m.active + m.recovery;
}
