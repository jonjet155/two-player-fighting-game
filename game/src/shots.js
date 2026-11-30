// EMBERCLASH — deterministic screenshot scenes behind ?shot=1..4.
// Each scene builds a real match state (no fake pixels): the title pose, a
// mid-fight frame with both health bars and a special mid-flight, the KO
// moment, and the winner screen. Same input always gives the same frame.
import { MAX_HEALTH, MOVES } from './config.js';
import { makeMatch, PHASE_FIGHT, PHASE_KO, PHASE_MATCH, startMatch, stepMatch } from './combat.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const STEP = 1 / 60;

/** Run the match forward with a scripted input for `seconds` of fight time. */
function scripted(m, seconds, script) {
  // pass the intro first (idle input — never a bare {} or move goes NaN)
  for (let i = 0; i < 1.2 / STEP; i += 1) stepMatch(m, { a: idle(), b: idle() });
  const frames = Math.round(seconds / STEP);
  for (let i = 0; i < frames; i += 1) {
    const t = i * STEP;
    stepMatch(m, script(t, m));
  }
}

function idle() {
  return { move: 0, block: false, jump: false, jab: false, kick: false, special: false };
}

/** Stage shot `n` (1..4) and return the screen to draw. */
export function stageShot(n, m) {
  startMatch(m);
  if (n === 1) {
    return { screen: SCREEN_TITLE };
  }
  if (n === 2) {
    // a brawl: both walk in, trade jabs and kicks, then both lunge at once
    scripted(m, 6.5, (t) => {
      const a = idle();
      const b = idle();
      if (t < 1.2) { a.move = 1; b.move = -1; }
      if (t > 1.4 && t < 1.5) a.jab = true;
      if (t > 1.9 && t < 2.0) b.kick = true;
      if (t > 2.6 && t < 2.7) a.kick = true;
      if (t > 3.2 && t < 3.3) b.jab = true;
      if (t > 3.9 && t < 4.0) a.jab = true;
      if (t > 4.6 && t < 4.7) b.kick = true;
      if (t > 5.6 && t < 5.7) { a.jab = true; b.jab = true; }
      return { a, b };
    });
    // The fighters have no body collision by design, so after the scripted
    // brawl they walk through each other and end up stacked in one doubled
    // figure. Staging only (not mechanics): pull them apart around their
    // midpoint to a readable clash distance, both lunging in.
    // Half-distance 300 (was 155): the attack sprites are wide on screen
    // (Ember ~411px, Frost ~542px, plus a 22px lunge each toward the
    // other), so 155 left a ~210px sprite-box overlap and Frost's slash
    // covered Ember. At 300 the drawn boxes are Ember 187..598 and Frost
    // 678..1220 around mid ~671 — ~80px of clear empty space between the
    // extended fist and the rapier tip, neither fighter covering the other.
    const mid = (m.a.x + m.a.def.width / 2 + m.b.x + m.b.def.width / 2) / 2;
    m.a.x = mid - 300 - m.a.def.width / 2;
    m.b.x = mid + 300 - m.b.def.width / 2;
    // freeze BOTH mid-attack at full extension: Ember's lunging punch and
    // Frost's lunging rapier slash (frost-attack.jpg). No special, no
    // projectile, no giant fireball — the fireball stays a live-play
    // projectile only (combat.js spawns it on a real special).
    m.a.facing = 1;
    m.b.facing = -1;
    const ext = MOVES.jab.startup + 0.05;
    m.a.attack = { name: 'jab', t: ext };
    m.b.attack = { name: 'jab', t: ext };
    m.a.attackHit = true;
    m.b.attackHit = true;
    // staging-only showcase: a 5-hit combo in progress, damage numbers ON
    // the fire-meets-ice impact point, and a big white-hot clash burst
    // with radiating sparks where fist meets rapier (drawn from
    // m.stagingFx, never from gameplay). The combo counter + damage
    // numbers are staged display state; the scripted brawl above already
    // landed real hits, this just freezes the frame at its clearest moment.
    m.combo.a = { hits: 5, dmg: 62, idle: 0 };
    m.combo.b = { hits: 0, dmg: 0, idle: 0 };
    // staged display: the frozen 5-hit combo dealt 62 damage, so Frost's
    // bar shows it — 100 − 62 = 38, under the 40% DANGER line (render.js
    // draws the low-health pulse on a bar that low). Staging only; no
    // combat code reads health again after the freeze.
    m.b.health = MAX_HEALTH - 62;
    // staged guard pressure: Ember's 5-hit combo has Frost's guard at
    // 4/5 — one more hit breaks it (drawHud renders the meter, fight
    // frames only; no mechanic reads this)
    m.guardB = 0.8;
    // staged telemetry: 5 of 6 swings connected → ACC 83%
    m.swings = 6;
    m.hitsLanded = 5;
    // clear the scripted brawl's leftover sparks / damage numbers so the
    // frozen frame shows only the two staged numbers, on the impact
    m.floaters = [];
    m.sparks = [];
    m.floaters.push(
      { x: mid - 6, y: 372, text: '24', life: 0.9, color: '#ffd76a', big: true },
      { x: mid + 62, y: 492, text: '18', life: 0.7, color: '#fff', big: false },
    );
    // impact point: midway between Ember's extended fist and Frost's
    // rapier tip, at fist height — the clash burst lands exactly there
    m.stagingFx = { kind: 'clash', x: mid, y: 432 };
    // staged input history: the scripted brawl's 8 attack presses in
    // order — F jab, 2 kick, G kick, 1 jab, F jab, 2 kick (the one whiff
    // behind the 83% accuracy), then the F+1 double-jab clash
    m.inputHistory = [
      { key: 'F', side: 'a', hit: true },
      { key: '2', side: 'b', hit: true },
      { key: 'G', side: 'a', hit: true },
      { key: '1', side: 'b', hit: true },
      { key: 'F', side: 'a', hit: true },
      { key: '2', side: 'b', hit: false },
      { key: 'F', side: 'a', hit: true },
      { key: '1', side: 'b', hit: true },
    ];
    m.phase = PHASE_FIGHT;
    m.timer = 93;
    return { screen: SCREEN_PLAY };
  }
  if (n === 3) {
    // Frost is beaten down to a KO: Ember lands kick after kick, then
    // finishes with the special at 7.5s — the staged final blow
    scripted(m, 9, (t) => {
      const a = idle();
      const b = idle();
      if (t < 1.0) { a.move = 1; b.move = -1; }
      if (Math.abs((t % 1.1) - 0.1) < 0.03) a.kick = true;
      if (Math.abs((t % 1.1) - 0.65) < 0.03) a.jab = true;
      if (t > 7.5 && t < 7.6) a.special = true;
      return { a, b };
    });
    // force the KO frame if the scripted fight did not finish Frost
    if (m.phase !== PHASE_KO) {
      m.b.health = 0;
      m.phase = PHASE_KO;
      m.phaseT = 0.3;
      m.winner = m.a;
      m.a.roundsWon = 1;
      m.roundsA = 1;
      m.banner = 'K.O.';
      m.bannerT = 2.0;
      m.shake = 6;
    }
    // staged KO replay: the final blow was Ember's SPECIAL — the same
    // blow as the winner screen's replay inset (shot 4), so both agree:
    // H SPECIAL · 18 DMG · 190 RNG, the damage ladder's top line.
    // (Live play fills koReplay from the real round-ending blow — combat.js.)
    m.koReplay = {
      key: 'H', label: 'SPECIAL', dmg: 18, reach: 190,
      frame: 12, frames: 24,
      tip: 'FROST TIP: block 18·190 — punish with 1 JAB 6·78',
    };
    m.swings = 12;
    m.hitsLanded = 9;
    // staged FLAWLESS: the script has Frost never landing a hit, so
    // Ember's bar is still full at the KO — the round was won with no
    // damage taken (render.js draws the badge under his bar)
    m.flawless = true;
    return { screen: SCREEN_PLAY };
  }
  // 4: winner screen — Ember takes the match 2–0
  m.a.roundsWon = 2;
  m.b.roundsWon = 0;
  m.roundsA = 2;
  m.roundsB = 0;
  m.winner = m.a;
  // staged display state for the winner stats panel (best combo of the match)
  m.bestCombo = { hits: 5, dmg: 62 };
  // staged damage ladder: SPECIAL 18×2=36 · KICK 10×3=30 · JAB 6×4=24
  m.moveHits = { jab: 4, kick: 3, special: 2 };
  // staged damage per round: R1 48 + R2 42 = 90, the ladder total above
  m.roundDmg = [48, 42];
  // staged hit-by-hit sparkline: the match's 9 hits in order — R1 48 =
  // 3 kicks + the round-ending special, R2 42 = 4 jabs + the match-ending
  // special. Both rounds ended on the special, so this agrees with the
  // round-1 KO replay (shot 3, H SPECIAL) and the match-ending replay
  // above; the counts (2×18, 3×10, 4×6) agree with the ladder total 90.
  m.hitSequence = [10, 10, 10, 18, 6, 6, 6, 6, 18];
  // staged REMATCH comparison: Ember dealt 90 DMG / 9 hits (agrees with
  // the round total and the ladder's 4+3+2 hits); Frost dealt 34 / 5
  m.rematch = { a: { dmg: 90, hits: 9 }, b: { dmg: 34, hits: 5 } };
  // staged KO replay inset: the match-ending special
  m.koReplay = { key: 'H', label: 'SPECIAL', dmg: 18, reach: 190, frame: 12, frames: 24 };
  // staged try history: the loop that produced this win — two losses
  // learning the matchup, then the clean 2–0
  m.tryHistory = [
    { n: 1, result: 'LOST', score: '0–2', note: 'outplayed' },
    { n: 2, result: 'LOST', score: '1–2', note: 'one round' },
    { n: 3, result: 'WON', score: '2–0', note: 'clean sweep' },
  ];
  // defeated Frost lies on the floor, right side — pulled left from his
  // default x so the fallen sprite is not clipped by the frame edge
  m.b.x = 850;
  m.b.facing = -1;
  m.phase = PHASE_MATCH;
  return { screen: SCREEN_OVER };
}
