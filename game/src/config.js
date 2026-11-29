// EMBERCLASH — shared constants for the arena, fighters and combat tuning.
// All numbers are in logical canvas units (1280 x 720) and seconds.

export const VIEW = { width: 1280, height: 720 };
export const FLOOR_Y = 620; // top edge of the arena floor
export const GRAVITY = 2600;
export const WALK_SPEED = 340;
export const JUMP_SPEED = 980;
export const ROUND_TIME = 99;
export const ROUNDS_TO_WIN = 2;

export const FIGHTER_DEFS = {
  ember: {
    id: 'ember',
    name: 'EMBER',
    title: 'The Ash Brawler',
    body: '#e2482a',
    dark: '#8f1d10',
    trim: '#ffb347',
    glow: '#ff7a3c',
    width: 64,
    height: 128,
    bulky: true,
  },
  frost: {
    id: 'frost',
    name: 'FROST',
    title: 'The Pale Duelist',
    body: '#3fa7e8',
    dark: '#144a7d',
    trim: '#cfeeff',
    glow: '#7fd4ff',
    width: 54,
    height: 132,
    bulky: false,
  },
};

// move: startup (s) / active (s) / recovery (s) / damage / reach (px) / knockback (px/s)
export const MOVES = {
  jab: { startup: 0.06, active: 0.08, recovery: 0.14, damage: 6, reach: 78, knock: 180, hitstop: 0.05 },
  kick: { startup: 0.11, active: 0.10, recovery: 0.22, damage: 10, reach: 108, knock: 320, hitstop: 0.07 },
  special: { startup: 0.22, active: 0.16, recovery: 0.38, damage: 18, reach: 190, knock: 560, hitstop: 0.11, cooldown: 3.0 },
};

export const BLOCK_CHIP = 1; // chip damage when a hit lands on a guard
export const MAX_HEALTH = 100;
