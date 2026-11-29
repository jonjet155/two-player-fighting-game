// EMBERCLASH — shared-keyboard input. P1: WASD + F/G/H. P2: arrows + Numpad1/2/3,
// with , . / as the numpad fallback (shown on the title screen).
// Each player reports held movement plus edge-triggered attack presses.

const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS',
  jab: 'KeyF', kick: 'KeyG', special: 'KeyH',
};
const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown',
  jab: ['Numpad1', 'Comma'], kick: ['Numpad2', 'Period'], special: ['Numpad3', 'Slash'],
};

/** Fresh per-player input state. */
export function makePlayerInput() {
  return {
    held: new Set(),
    pressed: new Set(), // edge-triggered, drained once per frame by readInputs
    move: 0, block: false, jump: false,
    jab: false, kick: false, special: false,
  };
}

export function makeInputs() {
  return { a: makePlayerInput(), b: makePlayerInput() };
}

function matches(code, spec) {
  return Array.isArray(spec) ? spec.includes(code) : spec === code;
}

/** Feed a keydown code into both players' held/pressed sets. */
export function keyDown(inputs, code) {
  for (const [player, map] of [[inputs.a, P1_KEYS], [inputs.b, P2_KEYS]]) {
    for (const action of ['left', 'right', 'up', 'down', 'jab', 'kick', 'special']) {
      if (matches(code, map[action])) {
        if (!player.held.has(code)) player.pressed.add(action);
        player.held.add(code);
      }
    }
  }
}

export function keyUp(inputs, code) {
  for (const player of [inputs.a, inputs.b]) player.held.delete(code);
}

/**
 * On-screen button press (mouse / touch): same edge-triggered attack as the
 * keyboard — the next readInputs() drains it into one attack. One discrete
 * tap = one press, so no held-state tracking is needed here.
 */
export function pressButton(inputs, player, action) {
  const p = player === 'b' ? inputs.b : inputs.a;
  p.pressed.add(action);
}

/** Read the current held state + drain the pressed edges into a plain frame object. */
export function readInputs(inputs) {
  const out = {};
  for (const [key, player, map] of [['a', inputs.a, P1_KEYS], ['b', inputs.b, P2_KEYS]]) {
    const held = (action) => {
      const spec = map[action];
      return Array.isArray(spec) ? spec.some((c) => player.held.has(c)) : player.held.has(spec);
    };
    const move = (held('right') ? 1 : 0) - (held('left') ? 1 : 0);
    out[key] = {
      move,
      block: held('down'),
      jump: held('up'),
      jab: player.pressed.has('jab'),
      kick: player.pressed.has('kick'),
      special: player.pressed.has('special'),
    };
    player.pressed.clear();
  }
  return out;
}

/** The human-readable control lines drawn on the title screen. */
export const CONTROL_LINES = [
  { player: 'PLAYER 1 — EMBER', keys: 'A / D move · W jump · S block · F jab · G kick · H special' },
  { player: 'PLAYER 2 — FROST', keys: '← / → move · ↑ jump · ↓ block · 1 jab · 2 kick · 3 special  (or , . /)' },
];
