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
    // Frost's last swing whiffed (input history below: his 3 presses all
    // miss) — the frozen frame still shows his rapier mid-slash, but the
    // swing connected with nothing, so no hit flag on his side.
    m.b.attackHit = false;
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
    // staged flawless: Frost landed NOTHING in round 1 (all 3 of his
    // presses whiff — see the input history below), so Ember's bar is
    // full. The scripted brawl leaves Ember at 68 (Frost's sim hits
    // landed), so the full bar is staged explicitly; without it the
    // round-1 story would contradict the FLAWLESS badge on the KO frame.
    m.a.health = MAX_HEALTH;
    // staged guard pressure: Ember's 5-hit combo has Frost's guard at
    // 4/5 — one more hit breaks it (drawHud renders the meter, fight
    // frames only; no mechanic reads this)
    m.guardB = 0.8;
    // staged special cooldown: the combo's last hit was the H SPECIAL
    // (the big 18 floater, last key in the input history), so Ember's
    // special is on its 3.0s cooldown (config.js) — the POWER meter
    // reads empty, not SUPER READY. A just-fired special cannot be
    // ready: the combo is still live, so the hit landed under 1.5s ago,
    // well inside the cooldown.
    m.a.specialCooldown = 3.0;
    // staged telemetry: 5 of 8 swings connected → ACC 63%. Every swing
    // so far is in the input history below (5 Ember hits, 3 Frost whiffs),
    // so the telemetry line and the history chips agree exactly — and
    // these ARE the round-1 finals too: nothing more lands after the
    // freeze except the KO blow, which is the combo's last special,
    // already counted. (Was 5 of 6 → 83%: the 6-swing count disagreed
    // with the 8 history chips and with the KO frame's 9 hits.)
    m.swings = 8;
    m.hitsLanded = 5;
    // clear the scripted brawl's leftover sparks / damage numbers so the
    // frozen frame shows only the two staged numbers, on the impact.
    // They are the combo's last two hits in order — KICK 10, then the
    // SPECIAL 18 (the big one at the impact point). Both are real move
    // damages: the old big floater '24' matched no move.
    m.floaters = [];
    m.sparks = [];
    m.floaters.push(
      { x: mid - 6, y: 372, text: '18', life: 0.9, color: '#ffd76a', big: true },
      { x: mid + 62, y: 492, text: '10', life: 0.7, color: '#fff', big: false },
    );
    // impact point: midway between Ember's extended fist and Frost's
    // rapier tip, at fist height — the clash burst lands exactly there
    m.stagingFx = { kind: 'clash', x: mid, y: 432 };
    // staged input history: every swing so far in round 1, in order —
    // Ember's 5 combo hits (F JAB 6, G KICK 10, H SPECIAL 18, G KICK 10,
    // H SPECIAL 18 = 62) interleaved with Frost's 3 whiffs (2, 1, 2).
    // 8 presses, 5 hits, 3 misses = the telemetry above (5/8, ACC 63%),
    // and Ember's keys in order are the round-1 hit sequence the winner
    // screen's sparkline shows. (Was 7 hits / 1 miss: it gave Ember only
    // 4 hits against a 5-hit combo and 87.5% against telemetry's 83%.)
    m.inputHistory = [
      { key: 'F', side: 'a', hit: true },
      { key: 'N2', side: 'b', hit: false },
      { key: 'G', side: 'a', hit: true },
      { key: 'N1', side: 'b', hit: false },
      { key: 'H', side: 'a', hit: true },
      { key: 'N2', side: 'b', hit: false },
      { key: 'G', side: 'a', hit: true },
      { key: 'H', side: 'a', hit: true },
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
      tip: 'FROST TIP: block 18·190 — punish with NUM1 JAB 6·78',
    };
    // round-1 finals, staged: 8 swings, 5 landed — all 5 Ember's combo
    // hits, Frost landed nothing (flawless round, Ember's bar is full).
    // ACC 5/8 = 63%. The KO filmstrip below reads the same numbers, and
    // the 5 hits are the winner screen's round-1 sparkline bars.
    // (Was 12 swings / 9 hits: 9 hits could not be round 1's — the
    // winner screen partitions the match's 9 hits as R1 4 + R2 5.)
    m.swings = 8;
    m.hitsLanded = 5;
    // staged FLAWLESS: the script has Frost never landing a hit, so
    // Ember's bar is still full at the KO — the round was won with no
    // damage taken (render.js draws the badge under his bar)
    m.flawless = true;
    // staged special cooldown: the KO blow was the H SPECIAL, just
    // fired — Ember's special is on its 3.0s cooldown (config.js), so
    // the POWER meter reads empty, not SUPER READY (same rule as shot 2:
    // a just-fired special cannot be ready).
    m.a.specialCooldown = 3.0;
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
  // staged damage ladder: SPECIAL 18×3=54 · KICK 10×2=20 · JAB 6×5=30
  // = 104, the match total below. Counts per round: R1 JAB 1 / KICK 2 /
  // SPECIAL 2, R2 JAB 4 / KICK 0 / SPECIAL 1.
  m.moveHits = { jab: 5, kick: 2, special: 3 };
  // staged damage per round: R1 62 + R2 42 = 104, the ladder total above.
  // R1 IS the 5-hit combo (62) — the combo can no longer exceed its
  // round total, and BEST COMBO 5/62 equals the round it came from.
  m.roundDmg = [62, 42];
  // staged hit-by-hit sparkline: the match's 10 hits in order — R1 62 =
  // the combo (JAB 6, KICK 10, SPECIAL 18, KICK 10, SPECIAL 18), R2 42
  // = 4 jabs + the match-ending special. Both rounds ended on the
  // special, so this agrees with the round-1 KO replay (shot 3,
  // H SPECIAL) and the match-ending replay above; the counts (3×18,
  // 2×10, 5×6) agree with the ladder total 104.
  m.hitSequence = [6, 10, 18, 10, 18, 6, 6, 6, 6, 18];
  // staged REMATCH comparison: Ember dealt 104 DMG / 10 hits (agrees with
  // the round total and the ladder's 5+2+3 hits); Frost dealt 34 / 5 —
  // all of it in round 2 (4 JAB 6 + 1 KICK 10), the round he still lost.
  m.rematch = { a: { dmg: 104, hits: 10 }, b: { dmg: 34, hits: 5 } };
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
