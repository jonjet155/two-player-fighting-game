// EMBERCLASH — all drawing: arena, code-drawn fighters, HUD, banners and screens.
// Fighters are drawn from their defs (bulky brawler vs slim duelist) so the two
// silhouettes read at a glance; every screen is canvas only, no images.
import { BLOCK_CHIP, FLOOR_Y, MAX_HEALTH, MOVES, ROUND_TIME, VIEW } from './config.js';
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

function drawArena(ctx) {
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

/** Draw one fighter: shadow, body, head, limbs, attack limb, block guard, flash. */
function drawFighter(ctx, f, time) {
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
  // special cooldown ring above the fighter
  if (f.specialCooldown > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`SPECIAL ${f.specialCooldown.toFixed(1)}s`, cx, y - 14);
  }
}

function healthBar(ctx, x, y, w, h, frac, color, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 5);
  ctx.fill();
  ctx.fillStyle = '#3a1512';
  ctx.fillRect(x, y, w, h);
  const fw = Math.max(0, w * frac);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, color);
  grad.addColorStop(1, '#ffd76a');
  ctx.fillStyle = grad;
  if (flip) ctx.fillRect(x + w - fw, y, fw, h);
  else ctx.fillRect(x, y, fw, h);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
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

function drawHud(ctx, m) {
  const barW = 470;
  const barY = 34;
  // P1 (left, drains right-to-left? no — drains toward centre)
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('EMBER', 30, 28);
  ctx.textAlign = 'right';
  ctx.fillText('FROST', 1250, 28);
  healthBar(ctx, 30, barY, barW, 26, m.a.health / MAX_HEALTH, '#e2482a', false);
  healthBar(ctx, 1250 - barW, barY, barW, 26, m.b.health / MAX_HEALTH, '#3fa7e8', true);
  drawPips(ctx, 44, 82, m.a.roundsWon, '#ffb347');
  drawPips(ctx, 1210, 82, m.b.roundsWon, '#7fd4ff');
  // timer
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.ceil(m.timer)), 640, 66);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText(`ROUND ${m.round}`, 640, 90);
}

function drawBanner(ctx, text, sub, big) {
  ctx.save();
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
    ctx.fillText(sub, 640, 372);
  }
  ctx.restore();
}

function drawSparks(ctx, m) {
  for (const s of m.sparks) {
    ctx.globalAlpha = Math.max(0, Math.min(1, s.life * 4));
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const p of m.projectiles) {
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTitle(ctx, time) {
  drawArena(ctx);
  // idle fighters posing on the floor
  const ember = { def: { id: 'ember', name: 'EMBER', body: '#e2482a', dark: '#8f1d10', trim: '#ffb347', glow: '#ff7a3c', width: 64, height: 128, bulky: true }, x: 170, y: FLOOR_Y - 128, vx: 0, vy: 0, facing: 1, health: 100, onGround: true, blocking: false, attack: null, flash: 0, walkPhase: 0, specialCooldown: 0 };
  const frost = { def: { id: 'frost', name: 'FROST', body: '#3fa7e8', dark: '#144a7d', trim: '#cfeeff', glow: '#7fd4ff', width: 54, height: 132, bulky: false }, x: 1056, y: FLOOR_Y - 132, vx: 0, vy: 0, facing: -1, health: 100, onGround: true, blocking: false, attack: null, flash: 0, walkPhase: 0, specialCooldown: 0 };
  drawFighter(ctx, ember, time);
  drawFighter(ctx, frost, time);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#ffb347';
  ctx.font = '900 96px sans-serif';
  ctx.fillText('EMBERCLASH', 640, 150);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('Two fighters. One screen. No mercy.', 640, 200);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('EMBER  vs  FROST', 640, 250);
  // control cards
  ctx.textAlign = 'left';
  let y = 420;
  for (const line of CONTROL_LINES) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, 290, y - 26, 700, 56, 10);
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText(line.player, 312, y - 2);
    ctx.fillStyle = '#fff';
    ctx.font = '18px sans-serif';
    ctx.fillText(line.keys, 312, y + 20);
    y += 72;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = Math.floor(time * 2) % 2 === 0 ? '#fff' : '#ffd76a';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('Press ENTER to fight', 640, 592);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '16px sans-serif';
  ctx.fillText('Best of 3 rounds · 99 seconds · M mute', 640, 626);
  ctx.restore();
}

function drawWinner(ctx, m) {
  drawArena(ctx);
  const w = m.winner;
  ctx.save();
  ctx.textAlign = 'center';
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
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('Press R to fight again', 640, 440);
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
    drawWinner(ctx, m);
    ctx.restore();
    return;
  }
  drawArena(ctx);
  drawFighter(ctx, m.a, time);
  drawFighter(ctx, m.b, time);
  drawSparks(ctx, m);
  drawHud(ctx, m);
  if (m.phase === PHASE_INTRO) {
    drawBanner(ctx, m.banner, 'First to 2 rounds', false);
  } else if (m.bannerT > 0 && m.phase === PHASE_FIGHT) {
    drawBanner(ctx, m.banner, null, false);
  } else if (m.phase === PHASE_KO) {
    drawBanner(ctx, m.banner, m.winner ? `${m.winner.def.name} takes the round` : null, true);
  }
  if (m.phase === PHASE_FIGHT) {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('F/G/H — Ember attacks · 1/2/3 — Frost attacks · R restart', 640, 700);
  }
  ctx.restore();
}
