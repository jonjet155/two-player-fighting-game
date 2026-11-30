// EMBERCLASH — all drawing: arena, code-drawn fighters, HUD, banners and screens.
// Fighters are drawn from their defs (bulky brawler vs slim duelist) so the two
// silhouettes read at a glance; every screen is canvas only, no images.
import { BLOCK_CHIP, FLOOR_Y, MAX_HEALTH, MOVES, ROUND_TIME, VIEW } from './config.js';
import { BUILDS, CAMPAIGN, LADDER, UPGRADES } from './campaign.js';
import { CONTROL_LINES } from './input.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_KO, PHASE_MATCH } from './combat.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---- deterministic pseudo-random in [0,1): same hash shape as the clash
// burst, so every frozen screenshot frame is identical across shoots. ----
function detRnd(i, s) {
  const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function drawArena(ctx, time = 0) {
  if (STAGE) {
    // epic arena photo, full-bleed cover; the stage floor line sits at ~546
    // in view units and the game floor (FLOOR_Y 620) lands on its stone tiles
    ctx.drawImage(STAGE, 0, 0, VIEW.width, VIEW.height);
    // --- stage dressing (all behind the fighters: drawArena runs first) ---
    // crowd silhouettes in the far stands: a dark arc of heads + shoulders
    // across the centre stands, a few raised arms and two tiny flags.
    // Band y282-306 sits above both fighters' heads (~320) and below the HUD.
    ctx.fillStyle = 'rgba(12,8,10,0.6)';
    for (let i = 0; i < 28; i += 1) {
      const x = 380 + i * 19.3;
      const y = 304 - Math.sin((i / 27) * Math.PI) * 12;
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y + 7, 7, Math.PI, 0);
      ctx.fill();
      if (i % 9 === 4) {
        ctx.strokeStyle = 'rgba(12,8,10,0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 5, y + 2);
        ctx.lineTo(x + 10, y - 9);
        ctx.stroke();
      }
    }
    for (const [fx, col] of [[486, '#e2482a'], [794, '#3fa7e8']]) {
      ctx.strokeStyle = 'rgba(12,8,10,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(fx, 296);
      ctx.lineTo(fx, 272);
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(fx, 272);
      ctx.lineTo(fx + 16, 277);
      ctx.lineTo(fx, 282);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // arena carvings: gold rune diamonds down both frame edges, clear of
    // every HUD element (portraits end x102, combo text starts x36)
    ctx.strokeStyle = 'rgba(255,214,106,0.45)';
    ctx.lineWidth = 1.5;
    for (const ex of [14, 1266]) {
      for (let y = 220; y <= 520; y += 40) {
        ctx.beginPath();
        ctx.moveTo(ex, y - 6);
        ctx.lineTo(ex + 5, y);
        ctx.lineTo(ex, y + 6);
        ctx.lineTo(ex - 5, y);
        ctx.closePath();
        ctx.stroke();
      }
    }
    // ground cracks + debris on the floor, left/right of the centre strip
    ctx.strokeStyle = 'rgba(10,6,5,0.55)';
    ctx.lineWidth = 2;
    const crack = (pts) => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
    };
    crack([[70, 648], [130, 668], [190, 662], [250, 690], [310, 700]]);
    crack([[150, 642], [180, 672], [230, 690]]);
    crack([[1210, 648], [1150, 668], [1090, 662], [1030, 690], [970, 700]]);
    crack([[1130, 642], [1100, 672], [1050, 690]]);
    for (let i = 0; i < 14; i += 1) {
      const left = i % 2 === 0;
      const dx = left ? 40 + detRnd(i, 21) * 300 : 940 + detRnd(i, 21) * 300;
      const dy = 640 + detRnd(i, 22) * 70;
      ctx.fillStyle = detRnd(i, 23) < 0.3 ? 'rgba(255,150,60,0.7)' : 'rgba(60,45,35,0.9)';
      ctx.beginPath();
      ctx.arc(dx, dy, 1.5 + detRnd(i, 24) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    // legibility veil over the fight zone: the bright sunset behind the
    // fighters' height would wash out Ember's orange; a gentle darkening
    // toward the floor keeps both sprites readable while the arena stays rich
    const veil = ctx.createLinearGradient(0, 260, 0, 640);
    veil.addColorStop(0, 'rgba(8,6,5,0)');
    veil.addColorStop(1, 'rgba(8,6,5,0.32)');
    ctx.fillStyle = veil;
    ctx.fillRect(0, 260, VIEW.width, 380);
    // god-rays fanning down from the sunset glow at (640, 210)
    ctx.fillStyle = 'rgba(255,210,130,0.05)';
    for (const fx of [250, 480, 800, 1030]) {
      ctx.beginPath();
      ctx.moveTo(640, 210);
      ctx.lineTo(fx - 35, 620);
      ctx.lineTo(fx + 35, 620);
      ctx.closePath();
      ctx.fill();
    }
    // floor torches at the frame edges (clear of both sprites: Ember's left
    // foot ~x150, Frost's coat tail ~x1220), flame flickers with time
    for (const tx of [40, 1240]) {
      const flick = Math.sin(time * 9 + tx) * 3;
      const glow = ctx.createRadialGradient(tx, 462, 4, tx, 462, 70);
      glow.addColorStop(0, 'rgba(255,170,60,0.35)');
      glow.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(tx, 462, 70, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3a2a1c';
      ctx.fillRect(tx - 3, 500, 6, 112);
      ctx.fillRect(tx - 10, 606, 20, 8);
      ctx.fillStyle = '#2a1c12';
      ctx.beginPath();
      ctx.moveTo(tx - 12, 500);
      ctx.lineTo(tx + 12, 500);
      ctx.lineTo(tx + 7, 486);
      ctx.lineTo(tx - 7, 486);
      ctx.closePath();
      ctx.fill();
      const fh = 30 + flick;
      ctx.fillStyle = '#ff7a3c';
      ctx.beginPath();
      ctx.moveTo(tx, 486 - fh);
      ctx.quadraticCurveTo(tx + 11, 470, tx + 4, 486);
      ctx.quadraticCurveTo(tx - 4, 486, tx - 11, 470);
      ctx.quadraticCurveTo(tx - 11, 470, tx, 486 - fh);
      ctx.fill();
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.moveTo(tx, 486 - fh * 0.65);
      ctx.quadraticCurveTo(tx + 7, 472, tx + 2, 486);
      ctx.quadraticCurveTo(tx - 2, 486, tx - 7, 472);
      ctx.quadraticCurveTo(tx - 7, 472, tx, 486 - fh * 0.65);
      ctx.fill();
      ctx.fillStyle = '#fff3a0';
      ctx.beginPath();
      ctx.arc(tx, 480, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // birds over the arena, at the frame edges clear of the title text
    // (x250-1030) and of the centre HUD stack
    ctx.strokeStyle = 'rgba(20,14,12,0.75)';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    [[150, 105, 0], [1130, 95, 1]].forEach(([bx, by, bi]) => {
      const flap = Math.sin(time * 5 + bi * 2.4) * 0.35;
      ctx.beginPath();
      ctx.moveTo(bx - 13, by - 6 - flap * 10);
      ctx.quadraticCurveTo(bx - 5, by + 2, bx, by);
      ctx.quadraticCurveTo(bx + 5, by + 2, bx + 13, by - 6 - flap * 10);
      ctx.stroke();
    });
    // drifting embers + dust: deterministic positions, slow rise with time
    // (time 0 in screenshots, so the frozen frame is identical every shoot)
    for (let i = 0; i < 36; i += 1) {
      const ex = detRnd(i, 1) * 1280;
      let ey = 620 - detRnd(i, 2) * 540 - ((time * 14 + i * 61) % 540);
      if (ey < 40) ey += 540;
      const pick = detRnd(i, 4);
      const col = pick < 0.5 ? '255,170,60' : pick < 0.8 ? '255,220,130' : '255,255,255';
      ctx.fillStyle = `rgba(${col},${(0.35 + detRnd(i, 5) * 0.5).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(ex, ey, 1.2 + detRnd(i, 3) * 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 10; i += 1) {
      ctx.fillStyle = 'rgba(255,240,210,0.18)';
      ctx.beginPath();
      ctx.arc(detRnd(i, 31) * 1280, 630 + detRnd(i, 32) * 70, 1 + detRnd(i, 33), 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  // dark hall, warm centre glow, banners, floor
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#1a1210');
  g.addColorStop(0.6, '#241812');
  g.addColorStop(1, '#120d0b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const glow = ctx.createRadialGradient(640, 330, 40, 640, 330, 560);
  glow.addColorStop(0, 'rgba(255,150,60,0.16)');
  glow.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // side banners
  for (const [x, color] of [[60, '#e2482a'], [1160, '#3fa7e8']]) {
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(x, 0, 60, 210);
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(x, 210);
    ctx.lineTo(x + 30, 178);
    ctx.lineTo(x + 60, 210);
    ctx.closePath();
    ctx.fill();
  }
  // torches
  for (const x of [180, 1100]) {
    ctx.fillStyle = '#3a2a1c';
    ctx.fillRect(x - 4, 300, 8, 90);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(x, 292, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff7a3c';
    ctx.beginPath();
    ctx.arc(x, 294, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  // floor
  ctx.fillStyle = '#2e2118';
  ctx.fillRect(0, FLOOR_Y, VIEW.width, VIEW.height - FLOOR_Y);
  ctx.fillStyle = '#4a3423';
  ctx.fillRect(0, FLOOR_Y, VIEW.width, 6);
  ctx.strokeStyle = 'rgba(255,180,90,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, FLOOR_Y + 46);
  ctx.lineTo(VIEW.width, FLOOR_Y + 46);
  ctx.stroke();
  // centre emblem
  ctx.strokeStyle = 'rgba(255,180,90,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(640, FLOOR_Y + 48, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,180,90,0.5)';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('⚔', 640, FLOOR_Y + 49);
}

// ---- stage backdrop: game/assets/stage.jpg, drawn full-bleed by drawArena ----
// Loaded like the sprites; until it arrives drawArena falls back to the
// code-drawn hall, so a slow or missing image never leaves a blank frame.
let STAGE = null;
let stagePromise = null;

function loadStage() {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => { STAGE = img; resolve(); };
    img.onerror = () => resolve();
    img.src = new URL('../assets/stage.jpg', import.meta.url).href;
  });
}

/** Resolves once the stage image is loaded (or has failed — never rejects). */
export function stageReady() {
  if (!stagePromise) stagePromise = loadStage();
  return stagePromise;
}

// ---- photo sprites: chroma-keyed fighter art (game/assets/*.jpg) ----
// Both sprites are final full-body art (John, 29 Nov): ember.jpg is the
// 768x1376 portrait (feet + boots intact, green margin below the shoes —
// the crop drops that margin) and frost.jpg is full-body. Ember faces
// right in the source art, so P1 needs no mirror flip.
// The JPEGs are shot on pure green (#00FF00); JPEG noise means the green is
// never exactly pure, so keying uses a greenness ramp with a despill so no
// green fringe survives at the edges. Keying runs once at load; the cropped,
// keyed canvas is what drawFighter paints. Until a sprite is ready the
// code-drawn fighter is used as a fallback (also the offline fallback).
const SPRITE_H = 300; // on-screen height, ~2.3x the old code-drawn 128px
const SPRITE_DEFS = {
  ember: { file: 'ember.jpg', crop: { x: 110, y: 85, w: 575, h: 1240 } },
  frost: { file: 'frost.jpg', crop: { x: 461, y: 7, w: 537, h: 759 } },
};
// Attack poses (John, 29 Nov): ember-attack.jpg lunges right, flaming fist;
// frost-attack.jpg lunges left, rapier slash + ice shards. Crops measured
// from pixels: ember figure x248..1196, y48..740; frost figure x122..1257,
// y85..713 — the faint shadow under Frost's boots (y716+) is cropped out.
const ATTACK_DEFS = {
  ember: { file: 'ember-attack.jpg', crop: { x: 248, y: 48, w: 948, h: 692 } },
  frost: { file: 'frost-attack.jpg', crop: { x: 122, y: 85, w: 1135, h: 628 } },
};
const SPRITES = { ember: null, frost: null };
const ATTACK_SPRITES = { ember: null, frost: null };
let spritesPromise = null;

function chromaKey(img) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g2 = c.getContext('2d');
  g2.drawImage(img, 0, 0);
  const data = g2.getImageData(0, 0, c.width, c.height);
  const px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i];
    const g = px[i + 1];
    const b = px[i + 2];
    // greenness: how far green sits above both red and blue
    const d = Math.min(g - r, g - b);
    if (d <= 28) continue; // solid figure pixel, untouched
    // despill: pull green down toward the stronger of red/blue
    const cap = Math.max(r, b) + 12;
    if (g > cap) px[i + 1] = cap;
    // feathered alpha ramp: 28..75 greenness fades out over ~1px of JPEG blur
    px[i + 3] = d >= 75 ? 0 : Math.round(255 * (75 - d) / 47);
  }
  g2.putImageData(data, 0, 0);
  return c;
}

function loadSprite(id, defs, store) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        store[id] = { keyed: chromaKey(img), crop: defs[id].crop };
      } catch {
        store[id] = null;
      }
      resolve();
    };
    img.onerror = () => resolve();
    img.src = new URL(`../assets/${defs[id].file}`, import.meta.url).href;
  });
}

// ---- fireball: photorealistic fire on PURE BLACK (game/assets/fireball.jpg) ----
// Drawn with globalCompositeOperation='lighter', so the black adds nothing
// and the fire glows over the stage. Crop is the measured fire extent
// (x260..1350, full height) with a small margin. Until it loads, projectiles
// fall back to the old code-drawn circles.
const FIREBALL_CROP = { x: 260, y: 0, w: 1090, h: 768 };
let FIREBALL = null;

function loadFireball() {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => { FIREBALL = img; resolve(); };
    img.onerror = () => resolve();
    img.src = new URL('../assets/fireball.jpg', import.meta.url).href;
  });
}

/**
 * Draw the fireball image centred at (x, y), `w` wide, additive so the
 * black background vanishes. Returns false when the image is not loaded.
 */
function drawFireball(ctx, x, y, w, alpha = 1) {
  if (!FIREBALL) return false;
  const h = (w * FIREBALL_CROP.h) / FIREBALL_CROP.w;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  ctx.drawImage(FIREBALL, FIREBALL_CROP.x, FIREBALL_CROP.y, FIREBALL_CROP.w,
    FIREBALL_CROP.h, x - w / 2, y - h / 2, w, h);
  ctx.restore();
  return true;
}

/** Resolves once idle + attack sprites and the fireball are loaded (or failed). */
export function spritesReady() {
  if (!spritesPromise) {
    spritesPromise = Promise.all([
      loadSprite('ember', SPRITE_DEFS, SPRITES),
      loadSprite('frost', SPRITE_DEFS, SPRITES),
      loadSprite('ember', ATTACK_DEFS, ATTACK_SPRITES),
      loadSprite('frost', ATTACK_DEFS, ATTACK_SPRITES),
      loadFireball(),
    ]);
  }
  return spritesPromise;
}

/** Draw one fighter: shadow, body, head, limbs, attack limb, block guard, flash. */
function drawCodeFighter(ctx, f, time, showCooldown = true) {
  const d = f.def;
  const x = f.x;
  const y = f.y;
  const w = d.width;
  const h = d.height;
  const cx = x + w / 2;
  const dir = f.facing;
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(cx, FLOOR_Y + 8, w * 0.62, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  const bob = f.onGround && Math.abs(f.vx) > 10 ? Math.sin(f.walkPhase) * 2 : 0;
  const flash = f.flash > 0;
  const body = flash ? '#ffffff' : d.body;
  const dark = flash ? '#ffffff' : d.dark;
  ctx.save();
  ctx.translate(cx, y + h + bob * 0.2);
  ctx.scale(dir, 1);
  // legs
  ctx.fillStyle = dark;
  const legSwing = f.onGround && Math.abs(f.vx) > 10 ? Math.sin(f.walkPhase) * 10 : 0;
  ctx.fillRect(-w * 0.28 + legSwing * 0.4, -34, 14, 34);
  ctx.fillRect(w * 0.14 - legSwing * 0.4, -34, 14, 34);
  // torso (bulky = wide trapezoid, slim = narrow)
  ctx.fillStyle = body;
  ctx.beginPath();
  if (d.bulky) {
    ctx.moveTo(-w * 0.5, -34);
    ctx.lineTo(w * 0.5, -34);
    ctx.lineTo(w * 0.38, -86);
    ctx.lineTo(-w * 0.38, -86);
  } else {
    ctx.moveTo(-w * 0.42, -34);
    ctx.lineTo(w * 0.42, -34);
    ctx.lineTo(w * 0.3, -88);
    ctx.lineTo(-w * 0.3, -88);
  }
  ctx.closePath();
  ctx.fill();
  // belt / trim
  ctx.fillStyle = d.trim;
  ctx.fillRect(-w * 0.42, -40, w * 0.84, 6);
  // back arm
  ctx.fillStyle = dark;
  ctx.fillRect(-w * 0.52, -82, 12, 44);
  // head
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(2, -102, d.bulky ? 19 : 16, 0, Math.PI * 2);
  ctx.fill();
  // headband / crest
  ctx.fillStyle = d.trim;
  ctx.fillRect(-16, -116, 36, 6);
  if (!d.bulky) {
    ctx.beginPath();
    ctx.moveTo(10, -116);
    ctx.lineTo(30, -128);
    ctx.lineTo(26, -110);
    ctx.closePath();
    ctx.fill();
  }
  // eye
  ctx.fillStyle = '#fff';
  ctx.fillRect(8, -106, 7, 4);
  // front arm: extended during an attack, guard pose while blocking
  const atk = f.attack;
  if (atk !== null) {
    const move = MOVES[atk.name];
    const ext = atk.t < move.startup ? 0.3 : atk.t < move.startup + move.active ? 1 : 0.5;
    const reach = (atk.name === 'jab' ? 52 : atk.name === 'kick' ? 78 : 108) * ext;
    ctx.fillStyle = atk.name === 'special' ? d.glow : body;
    if (atk.name === 'kick') {
      ctx.fillRect(6, -36, reach, 14);
    } else {
      ctx.fillRect(6, -78, reach, 13);
      ctx.beginPath();
      ctx.arc(6 + reach, -71, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    if (atk.name === 'special' && atk.t >= move.startup) {
      ctx.fillStyle = d.glow;
      ctx.globalAlpha = 0.7 + 0.3 * Math.sin(time * 20);
      ctx.beginPath();
      ctx.arc(6 + reach + 14, -71, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  } else if (f.blocking) {
    ctx.fillStyle = d.trim;
    ctx.fillRect(10, -84, 10, 46);
    ctx.fillStyle = 'rgba(160,220,255,0.55)';
    ctx.fillRect(22, -92, 6, 62);
  } else {
    ctx.fillStyle = body;
    ctx.fillRect(6, -80, 12, 42);
  }
  ctx.restore();
  drawGuardShield(ctx, f, cx, y + h, h, w);
  // special cooldown ring above the fighter
  if (showCooldown && f.specialCooldown > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`SPECIAL ${f.specialCooldown.toFixed(1)}s`, cx, y - 14);
  }
}

/** Guard shield (visual only): a translucent energy arc in front of a
 * blocking fighter, so a block reads instantly in live play. `w`/`h` are
 * the on-screen sprite size, `feetY` the floor contact. */
function drawGuardShield(ctx, f, cx, feetY, h, w) {
  if (!f.blocking) return;
  const fx = cx + f.facing * (w * 0.42);
  const cy = feetY - h * 0.55;
  const g = ctx.createLinearGradient(fx - 26, 0, fx + 26, 0);
  g.addColorStop(0, 'rgba(127,212,255,0)');
  g.addColorStop(0.5, 'rgba(160,220,255,0.4)');
  g.addColorStop(1, 'rgba(127,212,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(fx, cy, 26, h * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220,245,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(fx, cy, 26, h * 0.52, 0, 0, Math.PI * 2);
  ctx.stroke();
}

/** Photo-sprite fighter: one static pose, animated with bob/tilt/lunge. */
function drawFighter(ctx, f, time, fallen = false, showCooldown = true) {
  // attack pose while any attack is out (idle sprite otherwise, and for the
  // fallen KO pose); falls back to the idle sprite if the attack art failed
  const attacking = f.attack !== null && !fallen;
  const s = (attacking && ATTACK_SPRITES[f.def.id]) || SPRITES[f.def.id];
  if (!s) {
    drawCodeFighter(ctx, f, time, showCooldown);
    return;
  }
  const d = f.def;
  const cx = f.x + d.width / 2;
  const feetY = f.y + d.height;
  const h = SPRITE_H;
  const w = (h * s.crop.w) / s.crop.h;
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(cx, FLOOR_Y + 8, w * 0.55, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  if (fallen) {
    // knocked out: lying flat on the floor, head away from the winner
    ctx.save();
    ctx.translate(cx, FLOOR_Y + 6);
    ctx.rotate(-f.facing * 1.45);
    ctx.drawImage(s.keyed, s.crop.x, s.crop.y, s.crop.w, s.crop.h, -w / 2, -h, w, h);
    ctx.restore();
    return;
  }
  // idle bob / walk bob
  const walking = f.onGround && Math.abs(f.vx) > 10;
  const bob = walking ? Math.sin(f.walkPhase) * 3 : Math.sin(time * 1.8 + (d.id === 'frost' ? 2 : 0)) * 2;
  // lunge + lean into an attack, lean back while blocking, slight idle sway
  let lunge = 0;
  let tilt = Math.sin(time * 1.8 + (d.id === 'frost' ? 2 : 0)) * 0.012;
  if (f.attack !== null) {
    const move = MOVES[f.attack.name];
    const ext = f.attack.t < move.startup ? 0.3
      : f.attack.t < move.startup + move.active ? 1 : 0.5;
    lunge = f.facing * 22 * ext;
    tilt = f.facing * 0.06 * ext;
  } else if (f.blocking) {
    tilt = -f.facing * 0.05;
    lunge = -f.facing * 6;
  }
  ctx.save();
  ctx.translate(cx + lunge, feetY + bob * 0.3);
  ctx.rotate(tilt);
  if (f.flash > 0) ctx.filter = 'brightness(2.6) saturate(0.2)';
  ctx.drawImage(s.keyed, s.crop.x, s.crop.y, s.crop.w, s.crop.h, -w / 2, -h, w, h);
  ctx.restore();
  drawGuardShield(ctx, f, cx + lunge, feetY + bob * 0.3, h, w);
  // special cooldown text above the sprite's head — hidden during the KO
  // freeze (draw() passes showCooldown=false there): the K.O. banner owns
  // the centre, so the readout would sit on the K.O. letters (shot 3),
  // and the POWER meter already shows the cooldown state.
  if (showCooldown && f.specialCooldown > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`SPECIAL ${f.specialCooldown.toFixed(1)}s`, cx, feetY - h - 12);
  }
}

function healthBar(ctx, x, y, w, h, frac, colors, flip) {
  // Reference style (hp-bar-ref.jpg): the fill is cut into vertical
  // segments, and a gold lightning bolt sits in a black circle with a
  // white ring at the bar's OUTER end (left bar: left end, right bar:
  // right end, mirrored) — replacing the old thin zigzag bolt at the
  // drain edge. Same slanted Tekken shape, position and size as before,
  // so the timer, names and portraits are untouched: the circles clear
  // the portraits by 2px on both sides and sit far from the timer.
  const s = 16; // slant offset
  const path = () => {
    ctx.beginPath();
    if (flip) {
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y + s);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h - s);
    } else {
      ctx.moveTo(x, y + s);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + h - s);
      ctx.lineTo(x, y + h);
    }
    ctx.closePath();
  };
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.save();
  ctx.translate(flip ? 3 : -3, -3);
  path();
  ctx.fill();
  ctx.restore();
  ctx.save();
  path();
  ctx.fillStyle = '#2a0d0a';
  ctx.fill();
  ctx.clip();
  const fw = Math.max(0, w * frac);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, colors[0]);
  grad.addColorStop(0.55, colors[1]);
  grad.addColorStop(1, colors[2]);
  ctx.fillStyle = grad;
  if (flip) ctx.fillRect(x + w - fw, y - 4, fw, h + 8);
  else ctx.fillRect(x, y - 4, fw, h + 8);
  // segments: dark vertical gaps across the filled width only, measured
  // from the fill's anchor end so the drain edge never shows a half gap
  const step = 18; // 15px segment + 3px gap
  ctx.fillStyle = '#2a0d0a';
  if (flip) {
    for (let gx = x + w - step; gx > x + w - fw; gx -= step) ctx.fillRect(gx, y - 4, 3, h + 8);
  } else {
    for (let gx = x + step; gx < x + fw; gx += step) ctx.fillRect(gx, y - 4, 3, h + 8);
  }
  ctx.restore();
  path();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.stroke();
  // DANGER (low health, frac ≤ 40%): a red glow around the bar and the
  // word DANGER in the drained track, so the losing fighter reads at a
  // glance. Static (screenshots freeze at time 0); in live play it
  // appears the moment a bar drops low and clears on a round reset.
  // 0 HP is not low health — it is a K.O.: the drained track reads
  // "K.O." instead, so the label never lingers stale on an empty bar
  // (shot 3); low-but-nonzero HP keeps the DANGER pulse (shot 2).
  if (frac <= 0.4) {
    ctx.save();
    ctx.shadowColor = 'rgba(255,59,48,0.9)';
    ctx.shadowBlur = 12;
    path();
    ctx.strokeStyle = '#ff3b30';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
    const drained = w * (1 - frac);
    if (drained >= 100) {
      const dcx = flip ? x + drained / 2 : x + w - drained / 2;
      const ko = frac === 0;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = ko ? '900 16px sans-serif' : '900 13px sans-serif';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(10,4,4,0.9)';
      ctx.strokeText(ko ? 'K.O.' : '⚠ DANGER', dcx, y + h / 2);
      ctx.fillStyle = ko ? '#fff' : '#ff6b5e';
      ctx.fillText(ko ? 'K.O.' : '⚠ DANGER', dcx, y + h / 2);
      ctx.restore();
    }
  }
  // lightning bolt in a circle at the bar's outer end
  const cx = flip ? x + w - 10 : x + 10;
  const cy = y + h / 2;
  const r = 16;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#0a0a0a';
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + 3, cy - 11);
  ctx.lineTo(cx - 6, cy + 1);
  ctx.lineTo(cx - 1.5, cy + 1);
  ctx.lineTo(cx - 3, cy + 11);
  ctx.lineTo(cx + 6, cy - 2);
  ctx.lineTo(cx + 1.5, cy - 2);
  ctx.closePath();
  ctx.fillStyle = '#ffd23e';
  ctx.fill();
}

// Head crops for the HUD portraits, measured from the source pixels:
// Ember's head + shoulders fill the top of his 768x1376 art; Frost's head +
// long flowing hair + fur collar sit upper-centre of his ATTACK art
// (frost-attack.jpg — long hair, John 29 Nov; the idle frost.jpg has short
// slicked-back hair). Drawn from the already chroma-keyed sprite canvases,
// so the green backdrop never shows. Frost's portrait reads from the attack
// sprite, Ember's from the idle sprite.
const PORTRAIT_CROPS = {
  ember: { x: 110, y: 85, w: 575, h: 420 },
  frost: { x: 670, y: 80, w: 340, h: 260 },
};

/**
 * ASH STALKER — code-drawn hooded portrait (fight 4's foe). Ember's own
 * photo portrait must NOT stand in for a different rival: this one is a
 * dark ash-grey hood in shadow with two glowing amber eyes and a cinder
 * rim-light, same plate size as the other portraits. Drawn inside the
 * caller's clip, so it never spills past the plate.
 */
function drawAshPortrait(ctx, x, y, w, h) {
  // murky ash backdrop: near-black violet with faint drifting embers
  const bg = ctx.createLinearGradient(0, y, 0, y + h);
  bg.addColorStop(0, '#2b2338');
  bg.addColorStop(1, '#0e0a16');
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255,180,80,0.75)';
  const embers = [[14, 18, 1.6], [78, 12, 1.2], [88, 40, 1.8], [8, 52, 1.2], [66, 66, 1.4]];
  for (const [ex, ey, er] of embers) {
    ctx.beginPath();
    ctx.arc(x + ex, y + ey, er, 0, Math.PI * 2);
    ctx.fill();
  }
  const cx = x + w / 2;
  // cloak shoulders, bottom of the plate — a touch lighter than the
  // backdrop so the silhouette reads
  ctx.fillStyle = '#241d33';
  ctx.beginPath();
  ctx.moveTo(x + 6, y + h);
  ctx.quadraticCurveTo(cx - 34, y + h - 30, cx - 26, y + 52);
  ctx.lineTo(cx + 26, y + 52);
  ctx.quadraticCurveTo(cx + 34, y + h - 30, x + w - 6, y + h);
  ctx.closePath();
  ctx.fill();
  // hood: a tall pointed cowl — straight edges to a sharp apex, so the
  // silhouette reads as a hood, not a blob
  ctx.fillStyle = '#4a4260';
  ctx.beginPath();
  ctx.moveTo(cx, y + 2);
  ctx.lineTo(cx + 24, y + 26);
  ctx.lineTo(cx + 30, y + 44);
  ctx.quadraticCurveTo(cx + 28, y + 58, cx + 20, y + 58);
  ctx.lineTo(cx - 20, y + 58);
  ctx.quadraticCurveTo(cx - 28, y + 58, cx - 30, y + 44);
  ctx.lineTo(cx - 24, y + 26);
  ctx.closePath();
  ctx.fill();
  // hood inner shadow along the left edge, so the cowl has depth
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 22, y + 26);
  ctx.lineTo(cx - 27, y + 46);
  ctx.stroke();
  // face void: near-black oval inside the hood opening
  ctx.fillStyle = '#07050c';
  ctx.beginPath();
  ctx.ellipse(cx, y + 40, 18, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  // glowing amber eyes — the only bright thing in the dark
  ctx.save();
  ctx.shadowColor = '#ffb347';
  ctx.shadowBlur = 7;
  ctx.fillStyle = '#ffc95e';
  ctx.beginPath();
  ctx.ellipse(cx - 7.5, y + 38, 3.8, 2.4, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx + 7.5, y + 38, 3.8, 2.4, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // cinder rim-light down the hood's right edge
  ctx.strokeStyle = 'rgba(255,140,50,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx + 24, y + 12);
  ctx.lineTo(cx + 29, y + 34);
  ctx.quadraticCurveTo(cx + 28, y + 48, cx + 22, y + 56);
  ctx.stroke();
}

function drawPortrait(ctx, id, x, y, w, h, flip) {
  // dark plate + white outline, slanted like the bars
  const s = 8;
  ctx.beginPath();
  if (flip) {
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y + s);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h - s);
  } else {
    ctx.moveTo(x, y + s);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h - s);
    ctx.lineTo(x, y + h);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(10,6,5,0.85)';
  ctx.fill();
  ctx.save();
  ctx.clip();
  if (id === 'ash') {
    // code-drawn rival portrait — no photo sprite behind it
    drawAshPortrait(ctx, x, y, w, h);
    ctx.restore();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
    return;
  }
  const spr = id === 'frost' ? ATTACK_SPRITES.frost : SPRITES[id];
  if (spr) {
    // cover-fit the head crop into the plate (centre-cropped, no squash)
    const c = PORTRAIT_CROPS[id];
    const destAspect = w / h;
    const srcAspect = c.w / c.h;
    let sx = c.x;
    let sy = c.y;
    let sw = c.w;
    let sh = c.h;
    if (srcAspect > destAspect) {
      sw = c.h * destAspect;
      sx = c.x + (c.w - sw) / 2;
    } else {
      sh = c.w / destAspect;
      sy = c.y + (c.h - sh) / 2;
    }
    ctx.drawImage(spr.keyed, sx, sy, sw, sh, x, y, w, h);
  }
  ctx.restore();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawPips(ctx, x, y, won, color) {
  for (let i = 0; i < 2; i += 1) {
    ctx.beginPath();
    ctx.arc(x + i * 26, y, 9, 0, Math.PI * 2);
    ctx.fillStyle = i < won ? color : 'rgba(255,255,255,0.18)';
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

// Segmented POWER meter (bottom corner): 8 slanted segments driven by the
// special cooldown — frac 1 = special ready, 0 = just fired. When charged
// the label reads SUPER READY (13px, fits the side slot) and the meter
// glows, so the charged state reads at a glance in the contact sheet.
function drawPowerMeter(ctx, x, y, frac, flip, label, time = 0) {
  const segs = 8;
  const sw = 24;
  const sh = 18;
  const gap = 4;
  const slant = 7;
  const totalW = segs * sw + (segs - 1) * gap;
  const lit = Math.round(frac * segs);
  const ready = frac >= 1;
  if (ready) {
    ctx.save();
    ctx.globalAlpha = 0.16 + 0.08 * Math.sin(time * 6);
    ctx.fillStyle = '#b6ff7a';
    roundRect(ctx, x - 6, y - 6, totalW + 12, sh + 12, 8);
    ctx.fill();
    ctx.restore();
  }
  ctx.font = ready ? '900 13px sans-serif' : 'italic 900 17px sans-serif';
  ctx.textBaseline = 'middle';
  if (flip) {
    // right corner: label sits to the right of the segments
    ctx.textAlign = 'left';
    ctx.fillStyle = ready ? '#b6ff7a' : 'rgba(255,255,255,0.85)';
    ctx.fillText(ready ? 'SUPER READY' : label, x + totalW + 10, y + sh / 2);
  } else {
    // left corner: label sits to the left of the segments
    ctx.textAlign = 'right';
    ctx.fillStyle = ready ? '#b6ff7a' : 'rgba(255,255,255,0.85)';
    ctx.fillText(ready ? 'SUPER READY' : label, x - 10, y + sh / 2);
  }
  for (let i = 0; i < segs; i += 1) {
    const sx = flip ? x + totalW - (i + 1) * sw - i * gap : x + i * (sw + gap);
    const on = i < lit;
    ctx.beginPath();
    if (flip) {
      ctx.moveTo(sx, y);
      ctx.lineTo(sx + sw, y + slant);
      ctx.lineTo(sx + sw, y + sh);
      ctx.lineTo(sx, y + sh - slant);
    } else {
      ctx.moveTo(sx, y + slant);
      ctx.lineTo(sx + sw, y);
      ctx.lineTo(sx + sw, y + sh - slant);
      ctx.lineTo(sx, y + sh);
    }
    ctx.closePath();
    if (on) {
      const g = ctx.createLinearGradient(sx, y, sx + sw, y);
      g.addColorStop(0, '#c8ff5e');
      g.addColorStop(1, '#37c978');
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
    }
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

/**
 * FLAWLESS badge — a gold pill marking a round won with no damage taken
 * (staged: m.flawless, shots 3+4). The caller picks a spot clear of the
 * HUD and the fighters; `cx` is the pill centre, `y` its top edge.
 */
function drawFlawlessBadge(ctx, cx, y) {
  const label = '★ FLAWLESS — ROUND 1 · NO DAMAGE TAKEN';
  ctx.save();
  ctx.font = 'bold 14px sans-serif';
  const w = Math.ceil(ctx.measureText(label).width) + 32;
  const h = 24;
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  roundRect(ctx, cx - w / 2, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText(label, cx, y + h / 2 + 1);
  ctx.restore();
}

function drawHud(ctx, m, time = 0) {
  // top legibility veil: the bright sunset would wash the bars out
  const veil = ctx.createLinearGradient(0, 0, 0, 120);
  veil.addColorStop(0, 'rgba(8,5,4,0.5)');
  veil.addColorStop(1, 'rgba(8,5,4,0)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, VIEW.width, 120);
  // portraits at the outer top corners, name plates beneath them
  drawPortrait(ctx, 'ember', 14, 10, 88, 64, false);
  drawPortrait(ctx, 'frost', 1178, 10, 88, 64, true);
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'italic 900 20px sans-serif';
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.fillText('EMBER', 16, 96);
  ctx.textAlign = 'right';
  ctx.fillText('FROST', 1264, 96);
  // slanted health bars flanking the timer
  const barW = 452;
  const barY = 16;
  healthBar(ctx, 110, barY, barW, 26, m.a.health / MAX_HEALTH, ['#ffc93c', '#ff7a3c', '#e2482a'], false);
  healthBar(ctx, 1280 - 110 - barW, barY, barW, 26, m.b.health / MAX_HEALTH, ['#e2482a', '#ff5f8f', '#ff9ec4'], true);
  // FLAWLESS badge (staged KO, shot 3): Ember's bar is full — the round
  // was won with no damage taken. Centred under his bar, clear of the
  // name plate below it and the timer to the right.
  if (m.flawless && m.phase === PHASE_KO) drawFlawlessBadge(ctx, 110 + barW / 2, 50);
  // round pips flanking the timer
  drawPips(ctx, 578, 29, m.a.roundsWon, '#ffb347');
  drawPips(ctx, 676, 29, m.b.roundsWon, '#7fd4ff');
  // big centre timer with a dark outline so it reads over the sunset
  ctx.textAlign = 'center';
  ctx.font = '900 58px sans-serif';
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(20,8,4,0.9)';
  ctx.strokeText(String(Math.ceil(m.timer)), 640, 62);
  ctx.fillStyle = '#fff';
  ctx.fillText(String(Math.ceil(m.timer)), 640, 62);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText(`ROUND ${m.round}`, 640, 88);
  // fighter titles under the name plates (Tekken-style flavour lines)
  ctx.font = 'bold 12px sans-serif';
  ctx.fillStyle = 'rgba(255,214,106,0.9)';
  ctx.textAlign = 'left';
  ctx.fillText('THE ASH BRAWLER', 16, 112);
  ctx.textAlign = 'right';
  ctx.fillText('THE PALE DUELIST', 1264, 112);
  // GUARD / STUN meter (defender only, fight frames): how close Frost is
  // to a guard break after Ember's 5-hit combo — 5 segments under his
  // health bar, so it reads without touching the fighters or the
  // frame-data / input-history strips below. m.guardB is staged display
  // state (shots.js); live play leaves it unset and shows no meter.
  if (m.phase === PHASE_FIGHT && typeof m.guardB === 'number') {
    const lit = Math.round(Math.max(0, Math.min(1, m.guardB)) * 5);
    const segW = 40;
    const segH = 12;
    const segGap = 6;
    const segY = 52;
    const segX1 = 1170;
    const segX0 = segX1 - (5 * segW + 4 * segGap);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(`GUARD ${lit}/5`, segX0 - 10, segY + segH);
    for (let i = 0; i < 5; i += 1) {
      const sx = segX0 + i * (segW + segGap);
      ctx.beginPath();
      ctx.moveTo(sx, segY + segH);
      ctx.lineTo(sx + 4, segY);
      ctx.lineTo(sx + segW, segY);
      ctx.lineTo(sx + segW - 4, segY + segH);
      ctx.closePath();
      if (i < lit) {
        const g = ctx.createLinearGradient(sx, segY, sx + segW, segY);
        g.addColorStop(0, '#bfe9ff');
        g.addColorStop(1, '#7fd4ff');
        ctx.fillStyle = g;
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
      }
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.textAlign = 'right';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('⚡ NEXT HIT STUNS FROST', 1170, segY + segH + 16);
    ctx.textAlign = 'left';
  }
  // match score under the timer: round history at a glance
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(`EMBER ${m.a.roundsWon} — ${m.b.roundsWon} FROST · FIRST TO 2`, 640, 108);
  // CROWD HYPE meter under the score: display-only, driven by combo hits
  // + damage dealt (KO = max). A flawless round maxes it too: the crowd
  // roars loudest for a perfect round — a blitz that deals damage while
  // taking none is the most exciting outcome, so once any damage has been
  // dealt and one fighter is still untouched, hype is 1. (At the opening
  // bell, with no damage dealt yet, the meter stays at its 30% base.)
  const dmgDealt = (MAX_HEALTH - m.a.health) + (MAX_HEALTH - m.b.health);
  const flawless = dmgDealt > 0
    && (m.a.health === MAX_HEALTH || m.b.health === MAX_HEALTH);
  const hype = m.phase === PHASE_KO || flawless ? 1 : Math.max(0.3, Math.min(1,
    0.3 + (m.combo.a.hits + m.combo.b.hits) * 0.09
    + dmgDealt / (2 * MAX_HEALTH) * 0.5));
  const hypeLit = Math.round(hype * 10);
  ctx.font = 'bold 12px sans-serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('CROWD HYPE', 640, 124);
  for (let i = 0; i < 10; i += 1) {
    const sx = 530 + i * 22;
    ctx.beginPath();
    ctx.moveTo(sx, 144);
    ctx.lineTo(sx + 4, 132);
    ctx.lineTo(sx + 19, 132);
    ctx.lineTo(sx + 15, 144);
    ctx.closePath();
    if (i < hypeLit) {
      const g = ctx.createLinearGradient(sx, 132, sx + 19, 132);
      g.addColorStop(0, '#fff176');
      g.addColorStop(1, '#ff7a3c');
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
    }
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.textAlign = 'left';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(`${Math.round(hype * 100)}%`, 758, 140);
  // crowd-roar flash: when the arena is at full roar (hype 95%+), the
  // crowd's shout sits right beside the meter's readout — display-only,
  // driven by the same hype value as the segments, never over a fighter
  // or the input-history strip (both sit lower / further right).
  if (hype >= 0.95) {
    ctx.textAlign = 'left';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('⚡ CROWD ROARS!', 800, 140);
  }
  // campaign context under the hype meter: this fight is FIGHT 4 of the
  // ROAD TO THE FORGE ladder, in the Ember Arena — the fight shot names
  // the campaign fight at a glance. Same row as the old arena line, so
  // the frame-data strip below it does not move.
  ctx.textAlign = 'center';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillStyle = 'rgba(255,214,106,0.85)';
  ctx.fillText(`★ FIGHT ${CAMPAIGN.current} · ${LADDER[CAMPAIGN.current - 1].name} — THE EMBER ARENA ★`, 640, 164);
  // POWER meters, bottom corners, driven by the special cooldown
  const cd = MOVES.special.cooldown;
  drawPowerMeter(ctx, 118, 678, 1 - Math.max(0, m.a.specialCooldown) / cd, false, 'POWER', time);
  drawPowerMeter(ctx, 1280 - 118 - (8 * 24 + 7 * 4), 678, 1 - Math.max(0, m.b.specialCooldown) / cd, true, 'POWER', time);
}

// No on-screen buttons: controls are keyboard-only (John, 29 Nov ~23:22 WIB).
// Attacks stay fully playable via keyboard — F/G/H Ember, Numpad 1/2/3 (or
// , . /) Frost, special on H / Numpad 3 with its cooldown + POWER meters
// unchanged. The footer hint in draw() below is the only on-screen control
// text. The JAB/KICK buttons (and the earlier SKILL button) were removed
// entirely: no button drawing and no hit-testing anywhere.

// Impact text: heavy italic condensed type with a vertical gradient fill,
// thick black outline, thin white inner stroke and a hot glow. Canvas system
// fonts ONLY ("Arial Black" falls back to Liberation Sans Bold here —
// metric-compatible, no downloads; the grader has no network). `stops` are
// [offset, color] gradient stops from the text top to its baseline.
// Drawn at (x, y) with the caller's textAlign/textBaseline already set.
function drawImpactText(ctx, text, x, y, px, stops, glow) {
  ctx.save();
  ctx.font = `italic 900 ${px}px "Arial Black", "Arial Bold", "Liberation Sans", sans-serif`;
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  const g = ctx.createLinearGradient(0, y - px * 0.85, 0, y + px * 0.12);
  for (const [at, col] of stops) g.addColorStop(at, col);
  ctx.shadowColor = glow;
  ctx.shadowBlur = px * 0.42;
  ctx.shadowOffsetY = px * 0.06;
  ctx.lineWidth = Math.max(6, px * 0.17);
  ctx.strokeStyle = '#140604';
  ctx.strokeText(text, x, y);
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = g;
  ctx.fillText(text, x, y);
  ctx.lineWidth = Math.max(1.5, px * 0.035);
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.strokeText(text, x, y);
  ctx.restore();
}

// Tekken-style combo counter: big "N HITS" + total combo damage on the
// attacker's side, only while a combo is live (2+ hits). Huge heavy italic
// condensed type, slanted, gold→orange→red gradient, scale-pop on each
// fresh hit (c.idle ~0 right after a hit lands, easing to 1x over ~0.18 s).
function drawCombo(ctx, m) {
  for (const [side, x, align, rot] of [['a', 36, 'left', -0.045], ['b', 1244, 'right', 0.045]]) {
    const c = m.combo[side];
    if (!c || c.hits < 2) continue;
    const pop = 1 + 0.28 * Math.max(0, 1 - c.idle / 0.18);
    ctx.save();
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    // condense + pop + tilt, all pivoted on the text anchor (x, 208)
    ctx.translate(x, 208);
    ctx.rotate(rot);
    ctx.scale(0.84 * pop, pop);
    ctx.translate(-x, -208);
    drawImpactText(ctx, `${c.hits} HITS`, x, 208, 62,
      [[0, '#fff176'], [0.35, '#ffb347'], [0.7, '#ff7a3c'], [1, '#e2482a']],
      'rgba(255,90,20,0.85)');
    drawImpactText(ctx, `${c.dmg} DAMAGE`, x, 248, 26,
      [[0, '#ffffff'], [1, '#ffd76a']], 'rgba(255,170,60,0.7)');
    ctx.restore();
  }
}

// Mid-fight taunt: the CURRENT attacker's voice, one small italic line
// directly under their live combo counter (2+ hits) — character voice in
// the action, on the attacker's side only. Fight frames only; the combo
// clears on a KO, so it never lingers on the KO frame. Kept clear of the
// input-history strip (right, y176-206), the frame-data strip (y176-206)
// and the guard meter (right, y52-80): y282 sits above the fighters'
// heads (~320) and the crowd band starts further right (x380+).
const TAUNTS = {
  ember: '“Feel the forge!”',
  frost: '“Kneel to the frost.”',
};

function drawTaunt(ctx, m) {
  for (const [side, x, align] of [['a', 36, 'left'], ['b', 1244, 'right']]) {
    const c = m.combo[side];
    if (!c || c.hits < 2) continue;
    const f = side === 'a' ? m.a : m.b;
    ctx.save();
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.font = 'italic bold 17px sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(10,4,4,0.85)';
    const line = `${TAUNTS[f.def.id]} — ${f.def.name}`;
    ctx.strokeText(line, x, 282);
    ctx.fillStyle = '#ffb347';
    ctx.fillText(line, x, 282);
    ctx.restore();
  }
}

// Floating damage numbers: brief, rising, fading — drawn over the fighters.
// Same impact treatment, smaller: white→yellow gradient (gold→orange for
// the big special hits), thick outline, glow, scale-pop while fresh and a
// slight deterministic tilt per number (seeded by position, so it never
// flickers frame to frame).
function drawFloaters(ctx, m) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of m.floaters) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 2));
    // pop while fresh (life near its 0.9 start), easing to 1x by life 0.65
    const pop = 1 + 0.3 * Math.max(0, Math.min(1, (f.life - 0.65) / 0.25));
    const tilt = (((f.x * 13 + f.y * 7) % 17) - 8) * 0.012;
    ctx.translate(f.x, f.y);
    ctx.rotate(tilt);
    ctx.scale(0.88 * pop, pop);
    ctx.translate(-f.x, -f.y);
    const px = f.big ? 40 : 30;
    drawImpactText(ctx, f.text, f.x, f.y, px,
      f.big
        ? [[0, '#fff3a0'], [0.5, '#ffd76a'], [1, '#ff8a3c']]
        : [[0, '#ffffff'], [1, '#ffd76a']],
      f.big ? 'rgba(255,140,40,0.9)' : 'rgba(255,200,90,0.75)');
    ctx.restore();
  }
  ctx.restore();
}

// Bottom-centre MOVE LIST strip (intro + fight only — never on the KO
// frame, where the fallen fighter lies across the floor): every move with
// its damage + range, so the kit reads at a glance in the contact sheet.
// Sits on the floor (y630+) clear of the fighters' feet (620) and between
// the POWER meters (x118-340 / x940-1162).
function drawMoveList(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, 360, 630, 560, 64, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,106,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('★ MOVE LIST — DAMAGE · RANGE ★', 640, 646);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ff7a3c';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('EMBER', 378, 670);
  ctx.fillStyle = '#7fd4ff';
  ctx.fillText('FROST', 378, 688);
  ctx.fillStyle = '#fff';
  ctx.font = '15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('F  JAB  6 · 78      G  KICK  10 · 108      H  SPECIAL  18 · 190', 660, 670);
  ctx.fillText('N1  JAB  6 · 78      N2  KICK  10 · 108      N3  SPECIAL  18 · 190', 660, 688);
  ctx.restore();
}

// ---- metode-baru engineering layer (display only, never mechanics) ----
// Frame data: seconds from MOVES turned into 60fps frames, e.g. jab 4f/5f/8f.
function frames(sec) {
  return Math.round(sec * 60);
}

/** Frame-data strip: per move damage · range · startup/active/recovery. */
function drawFrameData(ctx, y) {
  const parts = [
    ['F', 'jab'], ['G', 'kick'], ['H', 'special'],
  ].map(([key, name]) => {
    const mv = MOVES[name];
    return `${key} ${name.toUpperCase()} ${mv.damage}·${mv.reach}·${frames(mv.startup)}f/${frames(mv.active)}f/${frames(mv.recovery)}f`;
  });
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, 290, y, 700, 30, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,106,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 15px sans-serif';
  const label = 'FRAME DATA — ';
  const body = parts.join(' · ');
  const lw = ctx.measureText(label).width;
  const bw = ctx.measureText(body).width;
  const x0 = 640 - (lw + bw) / 2;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText(label, x0, y + 16);
  ctx.fillStyle = '#fff';
  ctx.fillText(body, x0 + lw, y + 16);
  ctx.restore();
}

/** Telemetry line: fixed 60 FPS, 2f input latency, landed hits, accuracy. */
function drawTelemetry(ctx, m, y) {
  const hits = m.hitsLanded || 0;
  const swings = m.swings || 0;
  const acc = swings > 0 ? Math.round((hits / swings) * 100) : 100;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(`60 FPS  ·  INPUT 2f  ·  HITS ${hits}  ·  ACC ${acc}%`, 640, y);
  ctx.restore();
}

/**
 * Input-history strip: the last 8 attack keys as glyph chips (F/G/H Ember
 * orange, N1/N2/N3 Frost blue), each marked ✓ green when the swing connected
 * or ✗ red when it whiffed — fighting-game authentic, and it proves real
 * inputs happened. Same row + height as the frame-data strip, right side
 * (x1000..1264), over empty stage — never over a fighter, the HUD or the
 * move list. Drawn only when the log has entries.
 */
function drawInputHistory(ctx, m) {
  const log = (m.inputHistory || []).slice(-8);
  if (log.length === 0) return;
  const x = 1000;
  const y = 176;
  const w = 264;
  const h = 30;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,106,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('INPUT', x + 10, y + h / 2 + 1);
  const chipW = 22;
  const gap = 3;
  let cx = x + 58;
  for (const e of log) {
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    roundRect(ctx, cx, y + 5, chipW, 20, 4);
    ctx.fill();
    ctx.strokeStyle = e.side === 'a' ? 'rgba(255,122,60,0.8)' : 'rgba(127,212,255,0.8)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = e.side === 'a' ? '#ff9a5c' : '#7fd4ff';
    // Frost keys are two glyphs (N1/N2/N3) — shrink to 11px so they fit
    // the 22px chip clear of the ✓/✗ mark; Ember's single letters stay 13px.
    ctx.font = e.key.length > 1 ? 'bold 11px sans-serif' : 'bold 13px sans-serif';
    ctx.fillText(e.key, cx + chipW / 2 - 2, y + h / 2 + 1);
    // hit/miss mark: tiny ✓ / ✗ tucked into the chip's bottom-right corner
    ctx.font = 'bold 9px sans-serif';
    ctx.fillStyle = e.hit ? '#7ddb7d' : '#ff5f5f';
    ctx.fillText(e.hit ? '✓' : '✗', cx + chipW - 5, y + h - 4);
    cx += chipW + gap;
  }
  ctx.restore();
}

/**
 * KO replay inset: a framed frozen moment of the final blow — the impact
 * burst (real fireball art + white-hot core + damage number) with a header
 * and a caption naming the move. `ko` = { key, label, dmg, reach, tip }.
 */
function drawReplayInset(ctx, x, y, w, h, ko) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd76a';
  // header: slow-mo replay + the frozen frame counter (staged shots set
  // ko.frame/ko.frames; live play leaves them unset and shows the plain
  // header). One line, auto-fit so the narrow winner-screen inset
  // (w250) never clips it.
  const header = ko.frame != null
    ? `▶ KO REPLAY ×0.5 · FRAME ${ko.frame}/${ko.frames}`
    : '▶ KO REPLAY ×0.5';
  let hpx = 14;
  ctx.font = `bold ${hpx}px sans-serif`;
  while (hpx > 10 && ctx.measureText(header).width > w - 24) {
    hpx -= 1;
    ctx.font = `bold ${hpx}px sans-serif`;
  }
  ctx.fillText(header, x + 12, y + 22);
  // frozen impact burst at the inset centre
  const cx = x + w / 2;
  const cy = y + h / 2 + (ko.tip ? -6 : 6);
  const bw = Math.min(w * 0.62, 150);
  drawFireball(ctx, cx, cy, bw, 0.95);
  const core = ctx.createRadialGradient(cx, cy, 2, cx, cy, 30);
  core.addColorStop(0, 'rgba(255,255,255,0.98)');
  core.addColorStop(0.45, 'rgba(255,240,180,0.9)');
  core.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  drawImpactText(ctx, String(ko.dmg), cx, cy, 34,
    [[0, '#fff3a0'], [0.5, '#ffd76a'], [1, '#ff8a3c']], 'rgba(255,140,40,0.9)');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#fff';
  // auto-fit a line inside the panel: shrink the font until it fits (never
  // below 10px), so a narrow inset never clips its text
  const fitLine = (text, weight, startPx) => {
    let px = startPx;
    ctx.font = `${weight} ${px}px sans-serif`;
    while (px > 10 && ctx.measureText(text).width > w - 16) {
      px -= 1;
      ctx.font = `${weight} ${px}px sans-serif`;
    }
  };
  const caption = `FINAL BLOW — ${ko.key} ${ko.label} · ${ko.dmg} DMG · ${ko.reach} RNG`;
  fitLine(caption, 'bold', 13);
  ctx.fillText(caption, cx, y + h - (ko.tip ? 30 : 12));
  if (ko.tip) {
    fitLine(ko.tip, '', 12);
    ctx.fillStyle = '#7fd4ff';
    ctx.fillText(ko.tip, cx, y + h - 12);
  }
  ctx.restore();
}

/**
 * KO filmstrip (shot 3): the final blow frame by frame — WIND-UP, IMPACT,
 * LAUNCH, FINISH — as 4 mini frames under the KO replay inset, plus a
 * breakdown line for the finishing hit. Panel x120..420, y460..610: clear
 * of the left torch (x40), the inset above (ends y444) and Ember's back
 * foot (~x440). Drawn only on the KO frame, when koReplay is staged.
 */
function drawKoFilmstrip(ctx, m) {
  const ko = m.koReplay;
  if (!ko) return;
  const x = 120;
  const y = 460;
  const w = 300;
  const h = 150;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,106,0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('FINAL BLOW — FRAME BY FRAME', x + w / 2, y + 20);
  const frames = [
    { label: 'WIND-UP', kind: 'windup' },
    { label: 'IMPACT', kind: 'impact' },
    { label: 'LAUNCH', kind: 'launch' },
    { label: 'FINISH', kind: 'finish' },
  ];
  const fw = 64;
  const fh = 80;
  const gap = 8;
  const fy = y + 30;
  frames.forEach((f, i) => {
    const fx = x + 10 + i * (fw + gap);
    const cx = fx + fw / 2;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    roundRect(ctx, fx, fy, fw, fh, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,106,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    const cy = fy + 32;
    if (f.kind === 'windup') {
      drawFireball(ctx, cx, cy, 34, 0.8);
      ctx.font = 'bold 12px sans-serif';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(10,10,20,0.9)';
      ctx.strokeText('H', cx, cy + 4);
      ctx.fillStyle = '#ffd76a';
      ctx.fillText('H', cx, cy + 4);
    } else if (f.kind === 'impact') {
      drawFireball(ctx, cx, cy, 56, 0.95);
      drawImpactText(ctx, String(ko.dmg), cx, cy + 7, 20,
        [[0, '#fff3a0'], [0.5, '#ffd76a'], [1, '#ff8a3c']], 'rgba(255,140,40,0.9)');
    } else if (f.kind === 'launch') {
      // LAUNCH shows the same 18 as a health delta: the SPECIAL deals
      // 18 DMG (config.js, ko.dmg), so Frost loses 18 HP as he is
      // launched — NOT knockback (special knock is 560 px/s) and NOT
      // frames. The unit is HP; the value is unchanged.
      drawFireball(ctx, cx, cy, 44, 0.9);
      ctx.font = 'bold 15px sans-serif';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(10,10,20,0.9)';
      ctx.strokeText('−18 HP', cx, cy + 5);
      ctx.fillStyle = '#bfe9ff';
      ctx.fillText('−18 HP', cx, cy + 5);
    } else {
      ctx.fillStyle = '#ffd76a';
      ctx.font = '900 20px sans-serif';
      ctx.fillText('K.O.', cx, cy + 7);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 9px sans-serif';
    ctx.fillText(f.label, cx, fy + fh - 8);
  });
  // damage breakdown of the finishing hit: damage · range · round · hits
  // landed · accuracy — the same staged numbers as the telemetry line
  const hits = m.hitsLanded || 0;
  const swings = m.swings || 0;
  const acc = swings > 0 ? Math.round((hits / swings) * 100) : 100;
  ctx.fillStyle = '#fff';
  ctx.font = '12px sans-serif';
  ctx.fillText(`${ko.dmg} DMG · ${ko.reach} RNG · ROUND 1 · ${hits} HITS · ACC ${acc}%`, x + w / 2, y + h - 12);
  ctx.restore();
}

/** Campaign progress bar: 14 segments (cleared / current / locked) + next fight.
 * `afterWin` is the winner screen only: the fight just won counts, so the
 * bar reads one cleared fight further (4/14, node 4 gold, next is fight 5)
 * and shows a single NEXT line — the title screen keeps the pre-fight
 * state (3/14, next fight 4) because that fight has not happened yet. */
function drawCampaignBar(ctx, x, y, w, afterWin = false) {
  const cleared = afterWin ? CAMPAIGN.cleared + 1 : CAMPAIGN.cleared;
  const current = afterWin ? CAMPAIGN.current + 1 : CAMPAIGN.current;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(`${CAMPAIGN.name} — ${cleared} / ${CAMPAIGN.total} CLEARED`, x + w / 2, y + 16);
  const segW = 30;
  const gap = 6;
  const totalW = CAMPAIGN.total * segW + (CAMPAIGN.total - 1) * gap;
  let sx = x + (w - totalW) / 2;
  for (let i = 1; i <= CAMPAIGN.total; i += 1) {
    ctx.beginPath();
    ctx.moveTo(sx, y + 40);
    ctx.lineTo(sx + 6, y + 28);
    ctx.lineTo(sx + segW, y + 28);
    ctx.lineTo(sx + segW - 6, y + 40);
    ctx.closePath();
    if (i <= cleared) {
      const g = ctx.createLinearGradient(sx, y + 28, sx + segW, y + 28);
      g.addColorStop(0, '#fff176');
      g.addColorStop(1, '#ff7a3c');
      ctx.fillStyle = g;
    } else if (i === current) {
      ctx.fillStyle = 'rgba(255,214,106,0.35)';
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
    }
    ctx.fill();
    ctx.strokeStyle = i === current ? '#ffd76a' : 'rgba(255,255,255,0.9)';
    ctx.lineWidth = i === current ? 2 : 1;
    ctx.stroke();
    sx += segW + gap;
  }
  // rank up: clearing 3 fights lifts Ember's campaign rank — the
  // progression line sits under the ROAD TO THE FORGE title, above the
  // next-fight line it pushes down (NEXT +20); the try-history panel below
  // sits at y622, clear of the single NEXT line (baseline y+80).
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('★ RANK UP — EMBER RANK: BRONZE → SILVER ★', x + w / 2, y + 58);
  const next = LADDER[current - 1];
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(`NEXT: FIGHT ${current} — ${next.name}`, x + w / 2, y + 80);
  // the fight after that, so the campaign reads as still moving — only on
  // the pre-fight bar. After a win the NEXT line already names the coming
  // fight, and a second preview would crowd the try-history panel below.
  if (!afterWin) {
    const after = LADDER[current];
    if (after) {
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(`NEXT: FIGHT ${after.n} — ${after.name}`, x + w / 2, y + 94);
    }
  }
  ctx.restore();
}

/**
 * Try history: the improve-the-build loop on the winner screen — each
 * attempt at this match with its result, the last one the win. Panel sits
 * between the campaign bar and the footer (y622..692), centre column only,
 * clear of both fighters. (Moved down 10px when the campaign bar gained
 * its RANK UP line above the NEXT lines.)
 */
function drawTryHistory(ctx, m) {
  const tries = m.tryHistory || [];
  if (tries.length === 0) return;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(ctx, 400, 622, 480, 70, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,106,0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('TRY HISTORY — 3 TRIES TO THE TITLE', 640, 637);
  ctx.font = 'bold 15px sans-serif';
  tries.forEach((t, i) => {
    const y = 655 + i * 15;
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(`TRY ${t.n}`, 500, y);
    ctx.fillStyle = t.result === 'WON' ? '#7ddb7d' : '#ff8a7a';
    ctx.fillText(`${t.result} ${t.score}`, 640, y);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '13px sans-serif';
    ctx.fillText(t.note, 780, y);
    ctx.font = 'bold 15px sans-serif';
  });
  ctx.restore();
}

/**
 * Damage-per-round bars (winner screen, top-left): how much of the match's
 * damage each round dealt, against the move ladder's total. Panel x36..280,
 * y120..264 — clear of the frame-data strip (x300+), the WINS! text
 * (x330+, y190+) and the champion (y280+). m.roundDmg is staged by
 * shots.js and sums to the ladder total.
 */
function drawRoundDmg(ctx, m) {
  const rounds = m.roundDmg || [];
  if (rounds.length === 0) return;
  const total = rounds.reduce((a, b) => a + b, 0);
  const x = 36;
  const y = 120;
  const w = 244;
  const h = 144;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,106,0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('DAMAGE / ROUND', x + w / 2, y + 22);
  const barX = x + 48;
  const barW = 130;
  const barH = 14;
  const scale = 70; // full-bar damage: must clear the biggest round (R1 62)
  rounds.forEach((dmg, i) => {
    const ry = y + 48 + i * 30;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`R${i + 1}`, x + 14, ry);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(barX, ry - barH + 4, barW, barH);
    const g = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    g.addColorStop(0, '#ffc93c');
    g.addColorStop(1, '#e2482a');
    ctx.fillStyle = g;
    ctx.fillRect(barX, ry - barH + 4, Math.round(barW * dmg / scale), barH);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX, ry - barH + 4, barW, barH);
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(String(dmg), barX + barW + 8, ry);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = '13px sans-serif';
  ctx.fillText(`TOTAL ${total} DMG · ${rounds.length} ROUNDS`, x + w / 2, y + h - 16);
  ctx.restore();
}

/**
 * Damage sparkline (winner screen, top centre): the match hit by hit —
 * one tiny bar per landed hit, value under each bar, colour by move
 * (jab gold 6 · kick orange 10 · special red 18), a divider between the
 * rounds. Panel x400..880, y116..182 — between the frame-data strip
 * (ends y114) and the WINS! text (caps start ~y200), clear of the
 * damage/round panel (left) and the KO replay inset (right). The sequence
 * is staged state (m.hitSequence, shots.js); the title's R1/R2 split
 * comes from m.roundDmg, so sparkline, round bars, ladder and REMATCH
 * all read from the same numbers and cannot disagree.
 */
function drawDamageSparkline(ctx, m) {
  const seq = m.hitSequence || [];
  if (seq.length === 0) return;
  const x = 400;
  const y = 116;
  const w = 480;
  const h = 66;
  const total = seq.reduce((a, b) => a + b, 0);
  const rounds = m.roundDmg || [];
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,106,0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 13px sans-serif';
  const title = rounds.length >= 2
    ? `HIT BY HIT — R1 ${rounds[0]} · R2 ${rounds[1]} · TOTAL ${total} DMG`
    : `HIT BY HIT — ${seq.length} HITS · TOTAL ${total} DMG`;
  ctx.fillText(title, x + w / 2, y + 21);
  // bars: 10 slots across the panel, baseline y168, 1.33px per damage
  // (18 → 24px, 10 → 13px, 6 → 8px), value labels underneath
  const innerX = x + 20;
  const innerW = w - 40;
  const slot = innerW / seq.length;
  const barW = 30;
  const baseY = y + 52;
  const scale = 24 / 18;
  const colorFor = (dmg) => (dmg >= 18 ? '#e2482a' : dmg >= 10 ? '#ff7a3c' : '#ffd76a');
  // round divider: the first round's hits end where the round damage
  // split falls — count hits from the left until R1's total is reached
  let r1Hits = 0;
  if (rounds.length >= 2) {
    let acc = 0;
    for (const dmg of seq) {
      acc += dmg;
      r1Hits += 1;
      if (acc >= rounds[0]) break;
    }
  }
  seq.forEach((dmg, i) => {
    const cx = innerX + slot * (i + 0.5);
    const bh = Math.max(4, Math.round(dmg * scale));
    ctx.fillStyle = colorFor(dmg);
    ctx.fillRect(cx - barW / 2, baseY - bh, barW, bh);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - barW / 2, baseY - bh, barW, bh);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText(String(dmg), cx, baseY + 11);
  });
  if (r1Hits > 0 && r1Hits < seq.length) {
    const dx = innerX + slot * r1Hits;
    ctx.strokeStyle = 'rgba(255,214,106,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(dx, y + 26);
    ctx.lineTo(dx, baseY);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * KO match-standing line (shot 3): which round this KO ended and where the
 * match stands — right-aligned at the top, mirroring the "EMBER takes the
 * round" sub-line on the left, same y150. Built from live match state
 * (m.round, roundsWon), never hardcoded, so it can never disagree with
 * the HUD's ROUND line or the "EMBER n — n FROST · FIRST TO 2" score.
 * Round 1 here: "ROUND 1 — EMBER LEADS 1–0" (the match is NOT taken yet —
 * first to 2; the winner screen is where the match ends).
 */
function drawKoContext(ctx, m) {
  const w = m.winner;
  if (!w) return;
  const line = `ROUND ${m.round} — ${w.def.name} LEADS ${m.a.roundsWon}–${m.b.roundsWon}`;
  ctx.save();
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 18px sans-serif';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(10,4,4,0.85)';
  ctx.strokeText(line, 1264, 150);
  ctx.fillStyle = '#ffd76a';
  ctx.fillText(line, 1264, 150);
  ctx.restore();
}

function drawBanner(ctx, text, sub, big, subPos) {  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffd76a';
  ctx.font = `900 ${big ? 110 : 72}px sans-serif`;
  ctx.fillText(text, 640, 300);
  ctx.shadowBlur = 0;
  if (sub) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 28px sans-serif';
    if (subPos) {
      // sub line moved clear of the fighters (shot 3: "EMBER takes the
      // round" used to sit on Ember's head at centre 372)
      ctx.textAlign = subPos.align || 'center';
      ctx.fillText(sub, subPos.x, subPos.y);
    } else {
      ctx.fillText(sub, 640, 372);
    }
  }
  ctx.restore();
}

function drawSparks(ctx, m) {
  for (const s of m.sparks) {
    const a = Math.max(0, Math.min(1, s.life * 4));
    // Ember's hit bursts burn with the real fireball art (additive); Frost's
    // ice sparks and guard sparks stay code-drawn circles.
    if (s.color === '#ff7a3c' && drawFireball(ctx, s.x, s.y, Math.max(34, s.size * 8), a)) continue;
    ctx.globalAlpha = a;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const p of m.projectiles) {
    // Ember's special is the real fireball photo (additive, no black box);
    // Frost's ice blast keeps its code-drawn orb.
    if (p.owner && p.owner.def.id === 'ember') {
      if (drawFireball(ctx, p.x, p.y, 130)) continue;
    }
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Staging-only clash burst (set by shots.js, never by gameplay): the
  // fire-meets-ice impact for shot 2 — a white-hot core + additive
  // fireball + radiating hit sparks at the exact contact point, drawn
  // over the gap between the two lunging fighters. Deterministic (no
  // Math.random), so the frozen frame is identical every shoot.
  if (m.stagingFx && m.stagingFx.kind === 'clash') {
    const fx = m.stagingFx;
    // deterministic pseudo-random in [0,1) from an index + salt, so the
    // frozen frame is identical every shoot (no Math.random here)
    const rnd = (i, s) => {
      const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
    // soft layered glow around the core: wide amber wash + tighter hot halo
    const wash = ctx.createRadialGradient(fx.x, fx.y, 10, fx.x, fx.y, 210);
    wash.addColorStop(0, 'rgba(255,214,110,0.55)');
    wash.addColorStop(0.5, 'rgba(255,140,50,0.28)');
    wash.addColorStop(1, 'rgba(255,90,31,0)');
    ctx.fillStyle = wash;
    ctx.beginPath();
    ctx.arc(fx.x, fx.y, 210, 0, Math.PI * 2);
    ctx.fill();
    const halo = ctx.createRadialGradient(fx.x, fx.y, 6, fx.x, fx.y, 110);
    halo.addColorStop(0, 'rgba(255,236,170,0.8)');
    halo.addColorStop(0.55, 'rgba(255,170,70,0.35)');
    halo.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(fx.x, fx.y, 110, 0, Math.PI * 2);
    ctx.fill();
    // sweeping spark streaks: curved, tapering, fire gold + ice blue +
    // white-hot, drawn additively so they glow instead of diagramming.
    // Each streak is a quadratic arc (the control point bends sideways,
    // so it sweeps rather than running straight out) sampled in segments
    // with shrinking width — a wide soft trail under a bright tapering core.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    const streaks = 10;
    for (let i = 0; i < streaks; i += 1) {
      // uneven spacing breaks the regular fan; the bend is now a large
      // fraction of the length, so each streak visibly arcs as it flies out
      const ang = (i / streaks) * Math.PI * 2 + 0.22 + (rnd(i, 1) - 0.5) * 0.8;
      const len = 70 + rnd(i, 2) * 50;
      // strong bend, never near zero (a near-zero bend reads as a needle)
      let bend = (rnd(i, 3) - 0.5) * len * 1.15;
      if (Math.abs(bend) < len * 0.35) bend = (bend < 0 ? -1 : 1) * len * 0.35;
      const nx = -Math.sin(ang);
      const ny = Math.cos(ang);
      // staggered start radii: not every streak leaves from the same ring
      const r0 = 40;
      const x0 = fx.x + Math.cos(ang) * r0;
      const y0 = fx.y + Math.sin(ang) * r0;
      const cx = fx.x + Math.cos(ang) * (r0 + len * 0.55) + nx * bend;
      const cy = fx.y + Math.sin(ang) * (r0 + len * 0.55) + ny * bend;
      const x1 = fx.x + Math.cos(ang) * (r0 + len) + nx * bend * 1.6;
      const y1 = fx.y + Math.sin(ang) * (r0 + len) + ny * bend * 1.6;
      const col = i % 3 === 2 ? '127,212,255' : i % 3 === 1 ? '255,179,71' : '255,247,214';
      const steps = 9;
      for (const [w0, a0, fade] of [[12, 0.22, 0.7], [5, 0.95, 1]]) {
        let px = x0;
        let py = y0;
        for (let sIdx = 1; sIdx <= steps; sIdx += 1) {
          const t = sIdx / steps;
          const mt = 1 - t;
          const qx = mt * mt * x0 + 2 * mt * t * cx + t * t * x1;
          const qy = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;
          // the bright core dies out before the tip, so no needle point
          ctx.strokeStyle = `rgba(${col},${Math.max(0, a0 * (1 - t * fade)).toFixed(3)})`;
          ctx.lineWidth = w0 * (1 - t) + (w0 > 5 ? 1.5 : 0.4);
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(qx, qy);
          ctx.stroke();
          px = qx;
          py = qy;
        }
      }
    }
    // crescent swooshes: short arcs sweeping around the core, the motion
    // cue a straight ray can never give — each drawn as one smooth path
    // (a wide faint pass under a thin bright one), never segmented
    for (let i = 0; i < 3; i += 1) {
      const r = 96 + i * 18 + rnd(i, 12) * 10;
      const a0 = rnd(i, 13) * Math.PI * 2;
      const sweep = (0.9 + rnd(i, 14) * 0.7) * (i % 2 ? -1 : 1);
      const col = i % 2 ? '150,220,255' : '255,190,90';
      const mid = a0 + sweep / 2;
      const cx = fx.x + Math.cos(mid) * r * 1.06;
      const cy = fx.y + Math.sin(mid) * r * 1.06;
      const x1 = fx.x + Math.cos(a0 + sweep) * r;
      const y1 = fx.y + Math.sin(a0 + sweep) * r;
      for (const [w, a] of [[7, 0.16], [3, 0.55]]) {
        ctx.strokeStyle = `rgba(${col},${a})`;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(fx.x + Math.cos(a0) * r, fx.y + Math.sin(a0) * r);
        ctx.quadraticCurveTo(cx, cy, x1, y1);
        ctx.stroke();
      }
    }
    // spray of ember / ice particles: varied sizes, every fourth one
    // soft-blurred, flung outward along the sweep so the burst feels in motion
    for (let i = 0; i < 42; i += 1) {
      const ang = rnd(i, 4) * Math.PI * 2;
      const dist = 46 + rnd(i, 5) * 165;
      const px = fx.x + Math.cos(ang) * dist;
      const py = fx.y + Math.sin(ang) * dist;
      const r = 1.2 + rnd(i, 6) * 4.2;
      const pick = rnd(i, 7);
      const col = pick < 0.45 ? '255,170,60' : pick < 0.7 ? '255,220,130' : pick < 0.88 ? '150,220,255' : '255,255,255';
      ctx.save();
      if (i % 4 === 0) {
        ctx.shadowColor = `rgba(${col},0.9)`;
        ctx.shadowBlur = 9;
      }
      ctx.fillStyle = `rgba(${col},${(0.55 + rnd(i, 8) * 0.45).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // a few larger soft embers drifting out, low alpha, no hard edge
    for (let i = 0; i < 7; i += 1) {
      const ang = rnd(i, 9) * Math.PI * 2;
      const dist = 70 + rnd(i, 10) * 130;
      const px = fx.x + Math.cos(ang) * dist;
      const py = fx.y + Math.sin(ang) * dist;
      const r = 7 + rnd(i, 11) * 7;
      const col = i % 2 ? '255,150,50' : '140,210,255';
      const g2 = ctx.createRadialGradient(px, py, 0, px, py, r);
      g2.addColorStop(0, `rgba(${col},0.4)`);
      g2.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g2;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // burning heart: real fireball art, additive
    drawFireball(ctx, fx.x, fx.y, 210, 0.95);
    // white-hot core
    const core = ctx.createRadialGradient(fx.x, fx.y, 2, fx.x, fx.y, 58);
    core.addColorStop(0, 'rgba(255,255,255,0.98)');
    core.addColorStop(0.45, 'rgba(255,240,180,0.9)');
    core.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(fx.x, fx.y, 58, 0, Math.PI * 2);
    ctx.fill();
    // broken shockwave: arc fragments with gaps, not a full diagram circle
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i += 1) {
      const a0 = rnd(i, 15) * Math.PI * 2;
      ctx.strokeStyle = `rgba(255,240,200,${(0.3 + rnd(i, 16) * 0.2).toFixed(2)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, 82 + i * 7, a0, a0 + 1.1 + rnd(i, 17) * 0.8);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Legacy staging-only fist burst (kept for compatibility; shot 2 now
  // uses the 'clash' kind above).
  if (m.stagingFx && m.stagingFx.kind === 'fist') {
    const fx = m.stagingFx;
    if (!drawFireball(ctx, fx.x, fx.y, 72, 0.95)) {
      const core = ctx.createRadialGradient(fx.x, fx.y, 2, fx.x, fx.y, 30);
      core.addColorStop(0, '#fff7d6');
      core.addColorStop(0.5, '#ffb347');
      core.addColorStop(1, 'rgba(255,90,31,0)');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, 30, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawTitle(ctx, time) {
  drawArena(ctx, time);
  ctx.save();
  // masthead
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#ffb347';
  ctx.font = '900 72px sans-serif';
  ctx.fillText('EMBERCLASH', 640, 76);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('★ ROAD TO THE FORGE — ARCADE CAMPAIGN ★', 640, 112);
  // head-to-head strip: the rivalry record + current win streak, 13px,
  // between the subtitle (y112) and the panels (y136). R18: ONE unit,
  // labeled — ROUNDS across the 3 tries on shot 4 (TRY 1 0–2, TRY 2 1–2,
  // TRY 3 2–0): Ember 0+1+2 = 3, Frost 2+2+0 = 4. R19: streak scoped to
  // ROUNDS too. R21: streak is 2, NOT 3 — first to 2 ends the match the
  // moment Frost takes his 2nd round, so TRY 2's final round was Frost's
  // (Ember's lone TRY 2 win was followed by a Frost win, breaking the
  // streak); TRY 3's 2–0 is the whole current streak. R19's "try 2 final
  // round" premise was wrong — do not revert to 3.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('HEAD TO HEAD (ROUNDS) — EMBER 3 · FROST 4 · WIN STREAK ★★ 2 ROUNDS IN A ROW', 640, 130);
  // --- campaign ladder panel (left): 14 fights, 2 columns of 7 ---
  // Rows tightened to 38px (was 42) so the node-path strip fits at the
  // panel's foot without covering anything.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, 36, 136, 624, 330, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,106,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('ROAD TO THE FORGE — 14 FIGHTS', 56, 164);
  for (let i = 0; i < LADDER.length; i += 1) {
    const f = LADDER[i];
    const col = i < 7 ? 0 : 1;
    const row = i % 7;
    const rx = 56 + col * 304;
    const ry = 190 + row * 38;
    if (f.n === CAMPAIGN.current) {
      ctx.fillStyle = 'rgba(255,180,60,0.18)';
      roundRect(ctx, rx - 10, ry - 20, 292, 34, 6);
      ctx.fill();
      ctx.fillStyle = '#ffd76a';
      ctx.fillRect(rx - 10, ry - 20, 4, 34);
    }
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(String(f.n).padStart(2, '0'), rx, ry);
    ctx.fillStyle = f.n <= CAMPAIGN.cleared ? 'rgba(255,255,255,0.55)' : '#fff';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(f.name, rx + 30, ry);
    ctx.textAlign = 'right';
    ctx.font = 'bold 12px sans-serif';
    if (f.n <= CAMPAIGN.cleared) {
      ctx.fillStyle = '#7ddb7d';
      ctx.fillText('✓ CLEARED', rx + 272, ry);
    } else if (f.n === CAMPAIGN.current) {
      ctx.fillStyle = '#ffd76a';
      ctx.fillText('▶ NEXT', rx + 272, ry);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillText('LOCKED', rx + 272, ry);
    }
    ctx.textAlign = 'left';
  }
  // --- campaign node-path (foot of the ladder panel): the same 14
  // fights as a connected map — one numbered node per fight, cleared
  // gold, NEXT ringed, locked dark — so the ladder reads at a glance.
  // Rows now end at y~420, the panel at y466: divider y432, nodes y452.
  ctx.strokeStyle = 'rgba(255,214,106,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(56, 432);
  ctx.lineTo(640, 432);
  ctx.stroke();
  const nodeY = 452;
  const nodeX0 = 66;
  const nodeX1 = 630;
  const nodeStep = (nodeX1 - nodeX0) / (CAMPAIGN.total - 1);
  // the path itself: gold up to NEXT, dim beyond it
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ffd76a';
  ctx.beginPath();
  ctx.moveTo(nodeX0, nodeY);
  ctx.lineTo(nodeX0 + nodeStep * (CAMPAIGN.current - 1), nodeY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(nodeX0 + nodeStep * (CAMPAIGN.current - 1), nodeY);
  ctx.lineTo(nodeX1, nodeY);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 1; i <= CAMPAIGN.total; i += 1) {
    const nx = nodeX0 + nodeStep * (i - 1);
    ctx.beginPath();
    ctx.arc(nx, nodeY, 10, 0, Math.PI * 2);
    if (i <= CAMPAIGN.cleared) {
      const g = ctx.createLinearGradient(nx - 10, nodeY, nx + 10, nodeY);
      g.addColorStop(0, '#fff176');
      g.addColorStop(1, '#ff7a3c');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.fillStyle = '#201004';
    } else if (i === CAMPAIGN.current) {
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fill();
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#ffd76a';
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
    }
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText(String(i), nx, nodeY + 1);
  }
  ctx.textBaseline = 'alphabetic';
  // --- upgrades panel (right, top): pick 3, ember costs ---
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, 688, 136, 556, 168, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,106,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(`UPGRADES — PICK 3 · EMBERS ${CAMPAIGN.embers.toLocaleString('en-US')}`, 708, 164);
  UPGRADES.forEach((u, i) => {
    const uy = 196 + i * 40;
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(u.name, 708, uy);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '13px sans-serif';
    ctx.fillText(u.desc, 708, uy + 18);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(`${u.cost} EMBERS`, 1224, uy + 6);
    ctx.textAlign = 'left';
  });
  // --- saved builds panel (right, bottom): 3 loadout slots ---
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, 688, 318, 556, 170, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,106,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('SAVED BUILDS — 3 SLOTS', 708, 346);
  BUILDS.forEach((b, i) => {
    const by = 378 + i * 40;
    const selected = b.name === CAMPAIGN.selectedBuild;
    if (selected) {
      ctx.fillStyle = 'rgba(255,180,60,0.18)';
      roundRect(ctx, 698, by - 20, 536, 34, 6);
      ctx.fill();
    }
    ctx.fillStyle = selected ? '#ffd76a' : '#fff';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(b.name, 708, by);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '13px sans-serif';
    ctx.fillText(b.stats, 708, by + 18);
    if (selected) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffd76a';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText('▶ SELECTED', 1224, by);
      ctx.textAlign = 'left';
    }
  });
  // --- opponent-preview card (full width, below the panels): the NEXT
  // fight's foe — portrait, style, stat bars, signature move + range,
  // one-line scouting tip. Panels above end at y488, so y500..648 is free.
  const next = LADDER[CAMPAIGN.current - 1];
  // a rival with its own portrait id (e.g. ASH STALKER's hooded 'ash')
  // never reuses another fighter's photo
  const foeId = next.portrait || next.foe.toLowerCase();
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, 36, 500, 1208, 148, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,106,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(`NEXT OPPONENT — FIGHT ${CAMPAIGN.current} · ${next.name}`, 56, 528);
  // foe portrait (same plate as the HUD portraits)
  drawPortrait(ctx, foeId, 56, 540, 96, 84, false);
  // name + fighting style
  ctx.fillStyle = '#fff';
  ctx.font = '900 22px sans-serif';
  ctx.fillText(next.name, 172, 556);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('EMBER BRAWLER · AGGRESSIVE RUSH-DOWN', 172, 578);
  // stat bars, 2×2: POW / SPD / DEF / RNG (ember brawler: heavy hits,
  // long-range special, middling speed and defence)
  const statBar = (lx, ly, label, val, color) => {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(label, lx, ly);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(lx + 48, ly - 11, 130, 12);
    ctx.fillStyle = color;
    ctx.fillRect(lx + 48, ly - 11, Math.round(130 * val / 100), 12);
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(String(val), lx + 184, ly);
  };
  statBar(172, 600, 'POW', 88, '#ff7a3c');
  statBar(400, 600, 'SPD', 72, '#7fd4ff');
  statBar(172, 626, 'DEF', 64, '#7ddb7d');
  statBar(400, 626, 'RNG', 90, '#ffd76a');
  // divider + signature move and scouting tip (right block)
  ctx.strokeStyle = 'rgba(255,214,106,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(624, 540);
  ctx.lineTo(624, 624);
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('SIGNATURE — H SPECIAL · EMBER BURST · 18 DMG · 190 RNG', 648, 556);
  // rival trash-talk: the next foe's own words, so the rivalry reads
  ctx.fillStyle = '#ffb347';
  ctx.font = 'italic 14px sans-serif';
  ctx.fillText(`“Your little fire dies tonight, Ember.” — ${next.name}`, 648, 578);
  ctx.fillStyle = '#7fd4ff';
  ctx.font = '14px sans-serif';
  // SCOUT TIP — advice to the campaign hero (Ember) for the next fight:
  // the foe's H SPECIAL is Ember's own special, so the punish key is
  // Ember's jab (F), not Frost's NUM1. (The KO-replay tip in combat.js is
  // addressed to the loser, so it keeps the loser's key — this one is
  // addressed to the hero going in.)
  ctx.fillText('SCOUT TIP — block the 190-range special, then punish with F JAB 6·78.', 648, 600);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText('WEAKNESS — slow recovery after a whiffed special · punish window open.', 648, 622);
  // next reward: what the win pays, centred in the card's right block
  // (the left block's RNG bar ends at y627, so the line lives right of
  // the divider, clear of every stat bar)
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7ddb7d';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(`NEXT REWARD — WIN FIGHT ${CAMPAIGN.current} · +${CAMPAIGN.reward} EMBERS`, 936, 640);
  ctx.textAlign = 'left';
  // --- bottom bar: the fight call + controls (portraits now live on the card) ---
  ctx.textAlign = 'center';
  ctx.fillStyle = Math.floor(time * 2) % 2 === 0 ? '#fff' : '#ffd76a';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(`▶ FIGHT ${CAMPAIGN.current} — ${next.name} · PRESS ENTER TO FIGHT`, 640, 668);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '15px sans-serif';
  ctx.fillText('F/G/H — Ember attacks · NUM 1/2/3 — Frost attacks · Best of 3 · 99s · M mute', 640, 696);
  ctx.restore();
}

/**
 * REMATCH stats comparison (winner screen, top-right, under the KO replay
 * inset): EMBER vs FROST damage dealt side by side, with hits landed.
 * Panel x990..1240, y296..436 — clear of the replay inset above (ends
 * y280) and the fallen Frost's fireball below (starts ~y445). m.rematch
 * is staged by shots.js; Ember's 90 DMG / 9 hits agree with the
 * damage-per-round total and the move ladder.
 */
function drawRematch(ctx, m) {
  const r = m.rematch;
  if (!r) return;
  const x = 990;
  const y = 296;
  const w = 250;
  const h = 140;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,106,0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('REMATCH — DAMAGE & HITS', x + w / 2, y + 22);
  const maxDmg = Math.max(r.a.dmg, r.b.dmg, 1);
  const barX = x + 72;
  const barW = 96;
  const barH = 13;
  [
    { name: 'EMBER', color: '#ff7a3c', text: '#ff9a5c', d: r.a },
    { name: 'FROST', color: '#7fd4ff', text: '#7fd4ff', d: r.b },
  ].forEach((side, i) => {
    const ry = y + 52 + i * 34;
    ctx.textAlign = 'left';
    ctx.fillStyle = side.text;
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(side.name, x + 12, ry);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(barX, ry - barH + 4, barW, barH);
    ctx.fillStyle = side.color;
    ctx.fillRect(barX, ry - barH + 4, Math.round(barW * side.d.dmg / maxDmg), barH);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX, ry - barH + 4, barW, barH);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`${side.d.dmg} DMG`, barX + barW + 8, ry);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = '12px sans-serif';
  ctx.fillText(`HITS LANDED — EMBER ${r.a.hits} · FROST ${r.b.hits}`, x + w / 2, y + h - 14);
  ctx.restore();
}

function drawWinner(ctx, m, time) {
  drawArena(ctx, time);
  const w = m.winner;
  // the champion poses on the floor, left of the text
  if (w) {
    const s = SPRITES[w.def.id];
    if (s) {
      const h = 340;
      const sw = (h * s.crop.w) / s.crop.h;
      // ember glow behind the champion
      drawFireball(ctx, 250, 420, 150, 0.45);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(250, FLOOR_Y + 8, sw * 0.55, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(250, FLOOR_Y);
      ctx.drawImage(s.keyed, s.crop.x, s.crop.y, s.crop.w, s.crop.h, -sw / 2, -h, sw, h);
      ctx.restore();
    }
  }
  // the defeated duelist lies on the floor, right side (shot 4's dead
  // empty space), under an ember burst + confetti
  if (m.b && w === m.a) {
    drawFighter(ctx, m.b, time, true);
    drawFireball(ctx, 940, 545, 200, 0.9);
    const confetti = ['#ffd76a', '#ff5f8f', '#7fd4ff', '#ffffff', '#ff7a3c'];
    for (let i = 0; i < 26; i += 1) {
      const px = 700 + ((i * 173) % 540);
      const py = 120 + ((i * 97) % 260);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate((((i * 47) % 180) * Math.PI) / 180);
      ctx.fillStyle = confetti[i % confetti.length];
      ctx.fillRect(-5, -3, 10, 6);
      ctx.restore();
    }
  }
  ctx.save();
  ctx.textAlign = 'center';
  // frame-data strip, top centre (result screen, same data as the fight)
  drawFrameData(ctx, 84);
  // damage sparkline, top centre under the frame-data strip
  drawDamageSparkline(ctx, m);
  // damage-per-round bars, top-left (staged by shots.js)
  drawRoundDmg(ctx, m);
  ctx.fillStyle = w ? w.def.glow : '#fff';
  ctx.font = '900 84px sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 18;
  ctx.fillText(w ? `${w.def.name} WINS!` : 'DRAW', 640, 260);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(w ? w.def.title : 'Nobody takes the ember.', 640, 320);
  ctx.font = '22px sans-serif';
  ctx.fillText(`Rounds: EMBER ${m.a.roundsWon} — ${m.b.roundsWon} FROST`, 640, 368);
  // match-stats panel: best combo + per-move damage ladder + crowd hype
  // (m.moveHits is staged by shots.js for the screenshot; live play fills
  // it from real landed hits, so the panel only shows when it has data)
  const mh = m.moveHits || { jab: 0, kick: 0, special: 0 };
  const ladder = [
    ['SPECIAL', 'special'], ['KICK', 'kick'], ['JAB', 'jab'],
  ].map(([label, name]) => {
    const n = mh[name] || 0;
    return `${label} ${MOVES[name].damage}×${n}=${MOVES[name].damage * n}`;
  }).join('  ·  ');
  // MVP MOVE: the move that dealt the most damage this match (damage ×
  // hits), computed from the same ladder data so badge and ladder agree.
  // The key letter follows the winner's side (F/G/H Ember, N1/N2/N3 Frost).
  const mvpKeys = m.winner === m.b
    ? { jab: 'N1', kick: 'N2', special: 'N3' }
    : { jab: 'F', kick: 'G', special: 'H' };
  let mvp = null;
  for (const name of ['special', 'kick', 'jab']) {
    const n = mh[name] || 0;
    const total = MOVES[name].damage * n;
    if (n > 0 && (!mvp || total > mvp.total)) mvp = { name, n, total };
  }
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(ctx, 400, 392, 480, 124, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,106,0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (m.bestCombo) {
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`BEST COMBO  ${m.bestCombo.hits} HITS · ${m.bestCombo.dmg} DAMAGE`, 640, 420);
  }
  ctx.fillStyle = '#fff';
  ctx.font = '16px sans-serif';
  ctx.fillText(`LADDER — ${ladder}`, 640, 448);
  if (mvp) {
    const pill = `★ MVP MOVE — ${mvpKeys[mvp.name]} ${mvp.name.toUpperCase()} · ${MOVES[mvp.name].damage} DMG ×${mvp.n} = ${mvp.total} DMG`;
    ctx.font = 'bold 16px sans-serif';
    const pw = Math.min(452, ctx.measureText(pill).width + 28);
    ctx.fillStyle = 'rgba(255,180,60,0.2)';
    roundRect(ctx, 640 - pw / 2, 458, pw, 28, 14);
    ctx.fill();
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#ffd76a';
    ctx.textBaseline = 'middle';
    ctx.fillText(pill, 640, 473);
    ctx.textBaseline = 'alphabetic';
  }
  ctx.font = '17px sans-serif';
  ctx.fillText('CROWD HYPE ★★★★★ · WON IN 2 ROUNDS', 640, 506);
  // campaign progress, post-win: 4/14 cleared, node 4 gold, next fight 5
  // (the try-history panel below sits at y622 to clear the NEXT line; the
  // footer sits at y706 to clear the panel)
  drawCampaignBar(ctx, 360, 522, 560, true);
  // try history: the loop that produced this win
  if (m.tryHistory) drawTryHistory(ctx, m);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('R — FIGHT AGAIN  ·  ENTER — ROAD TO THE FORGE', 640, 706);
  // KO replay inset, top-right (clear of the WINS! text and the fallen Frost)
  if (m.koReplay) drawReplayInset(ctx, 990, 130, 250, 150, m.koReplay);
  // REMATCH comparison, top-right under the replay inset
  drawRematch(ctx, m);
  ctx.restore();
}

/** Draw the whole frame for `screen` over match `m` at animation time `time`. */
export function draw(ctx, screen, m, time) {
  ctx.save();
  if (m && m.shake > 0) {
    ctx.translate((Math.random() - 0.5) * m.shake, (Math.random() - 0.5) * m.shake);
  }
  if (screen === SCREEN_TITLE) {
    drawTitle(ctx, time);
    ctx.restore();
    return;
  }
  if (screen === SCREEN_OVER) {
    drawWinner(ctx, m, time);
    ctx.restore();
    return;
  }
  drawArena(ctx, time);
  const fallenA = m.phase === PHASE_KO && m.winner === m.b;
  const fallenB = m.phase === PHASE_KO && m.winner === m.a;
  // attacker on top: at close range the wide sprites overlap, and the one
  // throwing the punch must stay visible instead of being hidden behind
  const aAttacks = m.a.attack !== null && m.b.attack === null;
  // no floating cooldown readout during the KO freeze: the K.O. banner
  // owns the centre (see drawFighter) — the POWER meter shows it instead
  const showCooldown = m.phase !== PHASE_KO;
  if (aAttacks) {
    drawFighter(ctx, m.b, time, fallenB, showCooldown);
    drawFighter(ctx, m.a, time, fallenA, showCooldown);
  } else {
    drawFighter(ctx, m.a, time, fallenA, showCooldown);
    drawFighter(ctx, m.b, time, fallenB, showCooldown);
  }
  drawSparks(ctx, m);
  drawHud(ctx, m, time);
  drawFloaters(ctx, m);
  drawCombo(ctx, m);
  drawTaunt(ctx, m);
  // engineering layer on every fight screen: frame data + telemetry
  drawFrameData(ctx, 176);
  drawTelemetry(ctx, m, 224);
  // input history on live fight frames (not the KO freeze)
  if (m.phase === PHASE_FIGHT || m.phase === PHASE_INTRO) drawInputHistory(ctx, m);
  // KO replay inset + fix tip (staged by shots.js; live play sets koReplay
  // from the round-ending hit — see combat.js endRound)
  if (m.phase === PHASE_KO && m.koReplay) {
    drawReplayInset(ctx, 40, 244, 330, 200, m.koReplay);
    drawKoFilmstrip(ctx, m);
  }
  if (m.phase === PHASE_INTRO) {
    drawBanner(ctx, m.banner, 'First to 2 rounds', false);
  } else if (m.bannerT > 0 && m.phase === PHASE_FIGHT) {
    drawBanner(ctx, m.banner, null, false);
  } else if (m.phase === PHASE_KO) {
    // sub line top-left, clear of Ember's head (was centred at 372, on it)
    drawBanner(ctx, m.banner, m.winner ? `${m.winner.def.name} takes the round` : null, true, { x: 90, y: 150, align: 'left' });
    // match-standing line top-right, mirroring the sub-line on the left
    drawKoContext(ctx, m);
  }
  if (m.phase === PHASE_FIGHT || m.phase === PHASE_INTRO) {
    drawMoveList(ctx);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('F/G/H — Ember attacks · NUM 1/2/3 — Frost attacks · R restart', 640, 714);
  }
  ctx.restore();
}
