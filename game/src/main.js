// EMBERCLASH — game loop and screen flow: title → intro → fight → KO → winner.
// Fixed 1/60 s steps keep the fight deterministic; the canvas scales to the
// window while the logical view stays 1280x720. ?shot=1..4 stages a screenshot
// scene instead of the title and sets window.__shotReady once painted.
import { VIEW } from './config.js';
import { makeMatch, PHASE_KO, PHASE_MATCH, startMatch, stepMatch } from './combat.js';
import { keyDown, keyUp, makeInputs, pressButton, readInputs } from './input.js';
import { draw, hitButton, noteButtonPress, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, spritesReady, stageReady } from './render.js';
import { setMuted, sfx } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shotParam = Number(params.get('shot') || 0);
const shotMode = shotParam >= 1 && shotParam <= 4;

let screen = SCREEN_TITLE;
let match = makeMatch();
let lastHealthA = match.a.health;
let lastHealthB = match.b.health;
let lastPhase = match.phase;
let lastBanner = match.banner;
let time = 0;
let muted = false;
const inputs = makeInputs();
// start the stage image loading now so live play gets the arena as soon as it arrives
stageReady();
// same for the photo sprites + HUD portraits: until they arrive drawFighter /
// drawPortrait fall back to the code-drawn fighter / dark plate
spritesReady();

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = Math.round(VIEW.width * scale * window.devicePixelRatio);
  canvas.height = Math.round(VIEW.height * scale * window.devicePixelRatio);
  canvas.style.width = `${Math.round(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.round(VIEW.height * scale)}px`;
  ctx.setTransform(canvas.width / VIEW.width, 0, 0, canvas.height / VIEW.height, 0, 0);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function announce(text) {
  if (status) status.textContent = text;
}

function startGame() {
  startMatch(match);
  screen = SCREEN_PLAY;
  lastHealthA = match.a.health;
  lastHealthB = match.b.health;
  lastPhase = match.phase;
  sfx.round();
  announce('Round 1. Ember versus Frost. Fight!');
}

if (shotMode) {
  const staged = stageShot(shotParam, match);
  screen = staged.screen;
  // sprites + stage load async; paint only once they are keyed (or failed), so the
  // screenshot frame shows the photo fighters on the arena, never a half-loaded frame
  Promise.all([spritesReady(), stageReady()]).then(() => {
    draw(ctx, screen, match, 0);
    window.__shotReady = true;
  });
} else {
  window.addEventListener('keydown', (event) => {
    if (event.code === 'Enter' && screen === SCREEN_TITLE) {
      startGame();
      return;
    }
    if ((event.code === 'KeyR' || event.code === 'Enter') && screen === SCREEN_OVER) {
      screen = SCREEN_TITLE;
      announce('Emberclash title screen.');
      return;
    }
    if (event.code === 'KeyR' && screen === SCREEN_PLAY) {
      startGame();
      return;
    }
    if (event.code === 'KeyM') {
      muted = !muted;
      setMuted(muted);
      return;
    }
    if (screen === SCREEN_PLAY) keyDown(inputs, event.code);
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => keyUp(inputs, event.code));

  // On-screen attack buttons (P1/Ember only, bottom-right): mouse + touch via
  // pointerdown, same edge-triggered attack as the keyboard keys. Keyboard
  // keeps working exactly as before.
  canvas.addEventListener('pointerdown', (event) => {
    if (screen !== SCREEN_PLAY) return;
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width * VIEW.width;
    const y = (event.clientY - rect.top) / rect.height * VIEW.height;
    const hit = hitButton(x, y);
    if (!hit) return;
    event.preventDefault();
    pressButton(inputs, hit.player, hit.action);
    noteButtonPress(hit.action, time);
  });

  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    time += dt;
    if (screen === SCREEN_PLAY) {
      acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        const beforeA = match.a.health;
        const beforeB = match.b.health;
        const beforePhase = match.phase;
        stepMatch(match, readInputs(inputs));
        if (match.a.health < beforeA || match.b.health < beforeB) {
          if (match.a.health < beforeA && match.b.health < beforeB) sfx.hit();
          else if (match.a.health < beforeA) sfx.hit();
          else sfx.hit();
        }
        if (match.phase === PHASE_KO && beforePhase !== PHASE_KO) sfx.ko();
        if (match.phase === PHASE_MATCH && beforePhase !== PHASE_MATCH) sfx.win();
        if (match.banner === 'FIGHT!' && match.bannerT > 0.6) sfx.round();
        if (match.a.attack !== null && match.a.attack.t < STEP * 2) {
          if (match.a.attack.name === 'special') sfx.special();
          else if (match.a.attack.name === 'kick') sfx.kick();
          else sfx.jab();
        }
        if (match.b.attack !== null && match.b.attack.t < STEP * 2) {
          if (match.b.attack.name === 'special') sfx.special();
          else if (match.b.attack.name === 'kick') sfx.kick();
          else sfx.jab();
        }
      }
      if (match.phase === PHASE_MATCH) {
        screen = SCREEN_OVER;
        announce(`${match.winner ? match.winner.def.name : 'Nobody'} wins the match.`);
      }
    }
    draw(ctx, screen, match, time);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
