// EMBERCLASH — the fight itself: movement, jumping, blocking, attacks landing,
// hit-stop, knockback, round timer, KO and best-of-3 round flow. No drawing here.
import {
  BLOCK_CHIP, FLOOR_Y, GRAVITY, JUMP_SPEED, MAX_HEALTH, MOVES,
  ROUND_TIME, ROUNDS_TO_WIN, VIEW, WALK_SPEED,
} from './config.js';
import { attackFinished, isBusy, makeFighter, startAttack, tickFighter } from './fighters.js';

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_KO = 'ko';
export const PHASE_MATCH = 'match';

const STEP = 1 / 60;

/** Fresh match state: Ember left, Frost right, round 1, intro banner counting down. */
export function makeMatch() {
  return {
    a: makeFighter('ember', 380, 1),
    b: makeFighter('frost', 900, -1),
    phase: PHASE_INTRO,
    phaseT: 0,
    round: 1,
    timer: ROUND_TIME,
    hitstop: 0,
    shake: 0,
    koSlowmo: 0,
    winner: null,
    sparks: [], // {x, y, vx, vy, life, color, size}
    projectiles: [], // special fireballs / ice shards {x, y, vx, owner, life, color}
    banner: 'ROUND 1',
    bannerT: 0,
    // display-only, never read by any mechanic: per-side combo
    // {hits, dmg, idle} (idle = seconds since that side last landed a hit;
    // the counter resets past ~1.5 s) and floating damage numbers
    // {x, y, text, life, color, big}.
    combo: { a: { hits: 0, dmg: 0, idle: 0 }, b: { hits: 0, dmg: 0, idle: 0 } },
    floaters: [],
    // display-only telemetry + damage ladder: swings = attacks thrown,
    // hitsLanded = attacks that connected, moveHits = landed hits per move.
    swings: 0,
    hitsLanded: 0,
    moveHits: { jab: 0, kick: 0, special: 0 },
    lastHit: null, // { name, side } of the most recent landed hit
    // display-only input history: last 8 attack keys pressed, each marked
    // hit once its attack connects (render.js draws the strip; a whiffed
    // press stays unmarked). Keyed F/G/H for Ember, N1/N2/N3 for Frost.
    inputHistory: [], // {key, side, hit}
  };
}

function resetRound(m) {
  m.a = makeFighter('ember', 380, 1);
  m.b = makeFighter('frost', 900, -1);
  m.a.roundsWon = m.b.roundsWon = 0;
  // rounds won survive a reset: restore them from the match record kept on the fighters
  m.a.roundsWon = m.roundsA;
  m.b.roundsWon = m.roundsB;
  m.phase = PHASE_INTRO;
  m.phaseT = 0;
  m.timer = ROUND_TIME;
  m.hitstop = 0;
  m.shake = 0;
  m.koSlowmo = 0;
  m.winner = null;
  m.sparks = [];
  m.projectiles = [];
  m.banner = `ROUND ${m.round}`;
  m.bannerT = 0;
  m.combo = { a: { hits: 0, dmg: 0, idle: 0 }, b: { hits: 0, dmg: 0, idle: 0 } };
  m.floaters = [];
  // telemetry + damage ladder are MATCH totals: they survive a round reset
  // and are cleared only by startMatch, so the winner screen shows the
  // whole match.
}

/** Start a brand-new match (rounds won back to zero). */
export function startMatch(m) {
  m.roundsA = 0;
  m.roundsB = 0;
  m.round = 1;
  m.swings = 0;
  m.hitsLanded = 0;
  m.moveHits = { jab: 0, kick: 0, special: 0 };
  m.inputHistory = [];
  resetRound(m);
}

function addSparks(m, x, y, color, count, big) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = (big ? 420 : 260) * (0.4 + Math.random() * 0.8);
    m.sparks.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 120,
      life: 0.25 + Math.random() * 0.25,
      color,
      size: big ? 5 + Math.random() * 5 : 3 + Math.random() * 3,
    });
  }
}

/** Resolve one attack's active window against the opponent. */
function resolveAttack(m, atk, def) {
  if (atk.attack === null || atk.attackHit) return;
  const move = MOVES[atk.attack.name];
  const t = atk.attack.t;
  if (t < move.startup || t > move.startup + move.active) return;
  const gap = Math.abs((def.x + def.def.width / 2) - (atk.x + atk.def.width / 2))
    - (atk.def.width + def.def.width) / 2;
  if (gap > move.reach) return;
  atk.attackHit = true;
  // display-only: mark this attack's input-history entry as connected —
  // the latest still-unmarked press from this side (a blocked hit counts:
  // it landed on guard and chipped).
  const atkSide = atk === m.a ? 'a' : 'b';
  for (let i = m.inputHistory.length - 1; i >= 0; i -= 1) {
    const e = m.inputHistory[i];
    if (e.side === atkSide && !e.hit) { e.hit = true; break; }
  }
  const midX = (atk.x + atk.def.width / 2 + def.x + def.def.width / 2) / 2;
  const midY = atk.y + atk.def.height * 0.45;
  const blocked = def.blocking && def.onGround && def.facing === -atk.facing;
  if (blocked) {
    def.health = Math.max(0, def.health - BLOCK_CHIP);
    // guard spark burst (visual only): ice-blue + white guard flash
    addSparks(m, midX, midY, '#9fd8ff', 14, false);
    addSparks(m, midX, midY, '#ffffff', 5, false);
    m.hitstop = Math.max(m.hitstop, 0.03);
    m.shake = Math.max(m.shake, 3);
    // chip damage floats, but a blocked hit never extends a combo
    m.floaters.push({ x: midX, y: midY - 24, text: `${BLOCK_CHIP}`, life: 0.7, color: '#9fd8ff', big: false });
  } else {
    def.health = Math.max(0, def.health - move.damage);
    def.vx = atk.facing * move.knock;
    def.vy = -120;
    def.onGround = false;
    // white hit flash on impact (visual only): longer + a white spark
    // burst on a special, the standard flash on anything else
    def.flash = atk.attack.name === 'special' ? 0.3 : 0.18;
    addSparks(m, midX, midY, atk.def.glow, 16, atk.attack.name === 'special');
    if (atk.attack.name === 'special') addSparks(m, midX, midY, '#ffffff', 12, true);
    m.hitstop = Math.max(m.hitstop, move.hitstop);
    m.shake = Math.max(m.shake, atk.attack.name === 'special' ? 9 : 5);
    // display-only combo + floating damage number (mechanics untouched)
    const side = atk === m.a ? 'a' : 'b';
    const c = m.combo[side];
    c.hits += 1;
    c.dmg += move.damage;
    c.idle = 0;
    m.hitsLanded += 1;
    m.moveHits[atk.attack.name] += 1;
    m.lastHit = { name: atk.attack.name, side };
    m.floaters.push({ x: midX, y: midY - 24, text: `${move.damage}`, life: 0.9, color: atk.attack.name === 'special' ? '#ffd76a' : '#fff', big: atk.attack.name === 'special' });
  }
  if (atk.attack.name === 'special') {
    m.projectiles.push({
      x: atk.x + atk.def.width / 2 + atk.facing * 40,
      y: atk.y + atk.def.height * 0.4,
      vx: atk.facing * 900,
      owner: atk,
      life: 0.5,
      color: atk.def.glow,
    });
  }
}

/** Move one fighter from held input for one fixed step. */
function moveFighter(f, other, input, dt) {
  const busy = isBusy(f);
  f.blocking = !busy && input.block && f.onGround;
  if (!busy && !f.blocking) {
    f.vx = (input.move || 0) * WALK_SPEED;
    if (input.move !== 0) f.walkPhase += dt * 10;
  } else if (!busy) {
    f.vx = 0;
  }
  if (!busy && input.jump && f.onGround) {
    f.vy = -JUMP_SPEED;
    f.onGround = false;
  }
  f.vy += GRAVITY * dt;
  f.x += f.vx * dt;
  f.y += f.vy * dt;
  if (f.y + f.def.height >= FLOOR_Y) {
    f.y = FLOOR_Y - f.def.height;
    f.vy = 0;
    f.onGround = true;
  }
  // keep inside the arena and out of the opponent's body
  f.x = Math.max(24, Math.min(VIEW.width - 24 - f.def.width, f.x));
  const overlap = f.x < other.x + other.def.width && f.x + f.def.width > other.x
    && f.y + f.def.height > other.y && f.y < other.y + other.def.height;
  if (overlap) {
    const push = f.x + f.def.width / 2 < other.x + other.def.width / 2 ? -1 : 1;
    f.x = other.x + (push < 0 ? -f.def.width : other.def.width);
    f.x = Math.max(24, Math.min(VIEW.width - 24 - f.def.width, f.x));
  }
  // face the opponent while standing free
  if (!busy) f.facing = other.x + other.def.width / 2 > f.x + f.def.width / 2 ? 1 : -1;
}

/** One fixed 1/60 s step of the match. `inputs` is {a, b} of held/pressed input. */
export function stepMatch(m, inputs, dt = STEP) {
  m.phaseT += dt;
  if (m.bannerT > 0) m.bannerT -= dt;
  if (m.shake > 0) m.shake = Math.max(0, m.shake - dt * 30);
  // display-only timers: combo idle windows and floater rise/fade
  for (const side of ['a', 'b']) {
    const c = m.combo[side];
    if (c.hits > 0) {
      c.idle += dt;
      if (c.idle > 1.5) { c.hits = 0; c.dmg = 0; c.idle = 0; }
    }
  }
  for (const f of m.floaters) {
    f.y -= 46 * dt;
    f.life -= dt;
  }
  m.floaters = m.floaters.filter((f) => f.life > 0);
  for (const s of m.sparks) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 900 * dt;
    s.life -= dt;
  }
  m.sparks = m.sparks.filter((s) => s.life > 0);
  for (const p of m.projectiles) {
    p.x += p.vx * dt;
    p.life -= dt;
  }
  m.projectiles = m.projectiles.filter((p) => p.life > 0 && p.x > -40 && p.x < VIEW.width + 40);

  if (m.phase === PHASE_INTRO) {
    if (m.phaseT >= 1.1) {
      m.phase = PHASE_FIGHT;
      m.phaseT = 0;
      m.banner = 'FIGHT!';
      m.bannerT = 0.7;
    }
    return;
  }
  if (m.phase === PHASE_KO) {
    if (m.koSlowmo > 0) m.koSlowmo -= dt;
    if (m.phaseT >= 2.2) {
      if (m.winner.roundsWon >= ROUNDS_TO_WIN) {
        m.phase = PHASE_MATCH;
        m.phaseT = 0;
      } else {
        m.round += 1;
        resetRound(m);
      }
    }
    return;
  }
  if (m.phase !== PHASE_FIGHT) return;

  if (m.hitstop > 0) {
    m.hitstop -= dt;
    return;
  }
  m.timer -= dt;
  if (m.timer <= 0) {
    m.timer = 0;
    endRound(m, m.a.health === m.b.health ? null : (m.a.health > m.b.health ? m.a : m.b));
    return;
  }

  // pressed attacks (display-only: count swings for the telemetry line
  // and log the key into the input history)
  const logInput = (side, name) => {
    const keys = { a: { jab: 'F', kick: 'G', special: 'H' }, b: { jab: 'N1', kick: 'N2', special: 'N3' } };
    m.inputHistory.push({ key: keys[side][name], side, hit: false });
    if (m.inputHistory.length > 8) m.inputHistory.shift();
  };
  if (inputs.a.jab) { startAttack(m.a, 'jab', MOVES); m.swings += 1; logInput('a', 'jab'); }
  if (inputs.a.kick) { startAttack(m.a, 'kick', MOVES); m.swings += 1; logInput('a', 'kick'); }
  if (inputs.a.special) { startAttack(m.a, 'special', MOVES); m.swings += 1; logInput('a', 'special'); }
  if (inputs.b.jab) { startAttack(m.b, 'jab', MOVES); m.swings += 1; logInput('b', 'jab'); }
  if (inputs.b.kick) { startAttack(m.b, 'kick', MOVES); m.swings += 1; logInput('b', 'kick'); }
  if (inputs.b.special) { startAttack(m.b, 'special', MOVES); m.swings += 1; logInput('b', 'special'); }

  moveFighter(m.a, m.b, inputs.a, dt);
  moveFighter(m.b, m.a, inputs.b, dt);
  tickFighter(m.a, dt);
  tickFighter(m.b, dt);
  if (attackFinished(m.a, MOVES)) m.a.attack = null;
  if (attackFinished(m.b, MOVES)) m.b.attack = null;
  resolveAttack(m, m.a, m.b);
  resolveAttack(m, m.b, m.a);

  if (m.a.health <= 0 || m.b.health <= 0) {
    endRound(m, m.a.health > 0 ? m.a : m.b);
  }
}

function endRound(m, winner) {
  m.phase = PHASE_KO;
  m.phaseT = 0;
  m.koSlowmo = 0.9;
  if (winner !== null) {
    winner.roundsWon += 1;
    if (winner === m.a) m.roundsA = winner.roundsWon;
    else m.roundsB = winner.roundsWon;
  }
  m.winner = winner;
  m.banner = winner === null ? 'DRAW' : 'K.O.';
  m.bannerT = 2.0;
  m.shake = 12;
  // KO replay inset (display only): the round-ending blow + a fix tip for
  // the loser, drawn by render.js from m.koReplay
  if (winner !== null && m.lastHit) {
    const mv = MOVES[m.lastHit.name];
    const keys = m.lastHit.side === 'a'
      ? { jab: 'F', kick: 'G', special: 'H' }
      : { jab: 'N1', kick: 'N2', special: 'N3' };
    const loserIsFrost = winner === m.a;
    m.koReplay = {
      key: keys[m.lastHit.name],
      label: m.lastHit.name.toUpperCase(),
      dmg: mv.damage,
      reach: mv.reach,
      tip: loserIsFrost
        ? 'FROST TIP: block 18·190 — punish with NUM1 JAB 6·78'
        : 'EMBER TIP: block 18·190 — punish with F JAB 6·78',
    };
  }
  // the round is over: the combo display clears with it
  m.combo = { a: { hits: 0, dmg: 0, idle: 0 }, b: { hits: 0, dmg: 0, idle: 0 } };
}
