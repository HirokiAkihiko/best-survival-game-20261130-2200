// All drawing: the vale, its creatures, the light of day and night, the HUD.
import { CONFIG, RESOURCE_NAMES } from './config.js';
import { clamp } from './random.js';

const VIEW_W = CONFIG.canvasWidth;
const VIEW_H = CONFIG.canvasHeight;

let lightCanvas = null;
let lightCtx = null;

function getLightCanvas() {
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = VIEW_W;
    lightCanvas.height = VIEW_H;
    lightCtx = lightCanvas.getContext('2d');
  }
  return lightCanvas;
}

// How dark the world is: 0 at noon, 1 at deep night.
export function darknessAt(timeOfDay) {
  const dayEnd = CONFIG.dayFraction;
  if (timeOfDay < dayEnd * 0.85) return 0;
  if (timeOfDay < dayEnd) return (timeOfDay - dayEnd * 0.85) / (dayEnd * 0.15) * 0.45;
  if (timeOfDay < dayEnd + 0.08) return 0.45 + (timeOfDay - dayEnd) / 0.08 * 0.5;
  return 0.95;
}

function drawTree(ctx, t, time) {
  const sway = Math.sin(time * 1.1 + t.sway) * 3;
  ctx.save();
  ctx.translate(t.x, t.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 26, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Trunk.
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(-5, -6, 10, 26);
  if (t.kind === 'pine') {
    ctx.fillStyle = '#2f6b3a';
    for (let i = 0; i < 3; i++) {
      const w = 46 - i * 12;
      const y = -14 - i * 20;
      ctx.beginPath();
      ctx.moveTo(-w / 2 + sway * (i + 1) * 0.2, y + 22);
      ctx.lineTo(sway * (i + 1) * 0.2, y - 6);
      ctx.lineTo(w / 2 + sway * (i + 1) * 0.2, y + 22);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#3f7d33';
    ctx.beginPath();
    ctx.arc(sway, -34, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#548c3d';
    ctx.beginPath();
    ctx.arc(-14 + sway, -22, 18, 0, Math.PI * 2);
    ctx.arc(15 + sway, -24, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7fb069';
    ctx.beginPath();
    ctx.arc(-6 + sway, -40, 8, 0, Math.PI * 2);
    ctx.arc(10 + sway, -36, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hit marks: a tree that has been chopped shows its scars.
  if (t.hits < t.maxHits) {
    ctx.fillStyle = '#d9c08a';
    ctx.fillRect(-5, 4, 10, 4);
  }
  ctx.restore();
}

function drawRock(ctx, r) {
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.ellipse(0, 6, r.size + 4, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8d8d94';
  ctx.beginPath();
  ctx.moveTo(-r.size, 8);
  ctx.lineTo(-r.size * 0.6, -r.size * 0.8);
  ctx.lineTo(r.size * 0.4, -r.size);
  ctx.lineTo(r.size, 2);
  ctx.lineTo(r.size * 0.6, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a9a9b0';
  ctx.beginPath();
  ctx.moveTo(-r.size * 0.6, -r.size * 0.8);
  ctx.lineTo(r.size * 0.4, -r.size);
  ctx.lineTo(r.size * 0.1, -r.size * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBush(ctx, b, time) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.beginPath();
  ctx.ellipse(0, 5, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = b.kind === 'berry' ? '#3c7031' : '#7a5a8c';
  ctx.beginPath();
  ctx.arc(-10, -4, 11, 0, Math.PI * 2);
  ctx.arc(8, -6, 12, 0, Math.PI * 2);
  ctx.arc(0, -12, 11, 0, Math.PI * 2);
  ctx.fill();
  if (b.kind === 'berry' && b.hits > 0) {
    ctx.fillStyle = '#d94f5c';
    const bob = Math.sin(time * 2 + b.x) * 1.5;
    for (const [bx, by] of [[-12, -8], [4, -12], [12, -4]]) {
      ctx.beginPath();
      ctx.arc(bx, by + bob, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (b.kind === 'mushroom') {
    ctx.fillStyle = '#e8e0d0';
    ctx.fillRect(-3, -8, 6, 10);
    ctx.fillStyle = '#c65a4e';
    ctx.beginPath();
    ctx.arc(0, -8, 9, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#f5ead6';
    ctx.beginPath();
    ctx.arc(-3, -11, 1.6, 0, Math.PI * 2);
    ctx.arc(4, -13, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawWolf(ctx, w, time) {
  const big = w.alpha ? 1.5 : 1;
  ctx.save();
  ctx.translate(w.x, w.y);
  ctx.rotate(w.angle);
  ctx.scale(big, big);
  // Shadow + body.
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 26, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = w.alpha ? '#3a3340' : '#6f6a72';
  // Tail.
  ctx.beginPath();
  ctx.moveTo(-22, -2);
  ctx.quadraticCurveTo(-34, -8 + Math.sin(time * 6 + w.x) * 4, -30, 6);
  ctx.quadraticCurveTo(-24, 8, -20, 4);
  ctx.closePath();
  ctx.fill();
  // Body.
  ctx.beginPath();
  ctx.ellipse(0, 0, 26, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head + ears.
  ctx.beginPath();
  ctx.arc(24, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(18, -9);
  ctx.lineTo(22, -20);
  ctx.lineTo(27, -10);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(28, -9);
  ctx.lineTo(33, -19);
  ctx.lineTo(36, -8);
  ctx.closePath();
  ctx.fill();
  // Snout + glowing eyes.
  ctx.fillStyle = '#4a454e';
  ctx.beginPath();
  ctx.ellipse(34, 2, 8, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = w.alpha ? '#ff5a3c' : '#ffb03c';
  ctx.beginPath();
  ctx.arc(26, -4, 2.6, 0, Math.PI * 2);
  ctx.fill();
  // Legs, mid-stride.
  const stride = Math.sin(time * 10 + w.x) * 5;
  ctx.strokeStyle = w.alpha ? '#3a3340' : '#6f6a72';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-14, 8);
  ctx.lineTo(-14 + stride, 18);
  ctx.moveTo(12, 8);
  ctx.lineTo(12 - stride, 18);
  ctx.stroke();
  // Health bar when hurt.
  if (w.hp < w.maxHp) {
    ctx.rotate(-w.angle);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(-20, -30, 40, 5);
    ctx.fillStyle = '#e5484d';
    ctx.fillRect(-20, -30, 40 * (w.hp / w.maxHp), 5);
  }
  ctx.restore();
}

function drawPlayer(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  const bob = p.moving ? Math.sin(time * 11) * 2 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 18, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak body.
  ctx.fillStyle = '#2e6b4f';
  ctx.beginPath();
  ctx.moveTo(0, -20 + bob * 0.3);
  ctx.quadraticCurveTo(16, -6, 13, 12);
  ctx.quadraticCurveTo(0, 17, -13, 12);
  ctx.quadraticCurveTo(-16, -6, 0, -20 + bob * 0.3);
  ctx.fill();
  // Hood + face.
  ctx.fillStyle = '#245741';
  ctx.beginPath();
  ctx.arc(0, -16 + bob * 0.3, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(Math.cos(p.face) * 3, -15 + bob * 0.3 + Math.sin(p.face) * 3, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Eyes look where the mouse points.
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(Math.cos(p.face) * 4 - 2, -15 + bob * 0.3 + Math.sin(p.face) * 3, 1.2, 0, Math.PI * 2);
  ctx.arc(Math.cos(p.face) * 4 + 2.5, -15 + bob * 0.3 + Math.sin(p.face) * 3, 1.2, 0, Math.PI * 2);
  ctx.fill();
  // Hatchet, swinging when the player attacks.
  const swing = p.swingT > 0 ? Math.sin((1 - p.swingT / 0.42) * Math.PI) * 1.6 : 0;
  ctx.save();
  ctx.rotate(p.face + swing - 0.6);
  ctx.translate(16, 0);
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(14, 0);
  ctx.stroke();
  ctx.fillStyle = '#c9ced6';
  ctx.beginPath();
  ctx.moveTo(14, -7);
  ctx.lineTo(22, 0);
  ctx.lineTo(14, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Torch glow in hand.
  if (p.torchT > 0) {
    ctx.save();
    ctx.rotate(p.face + 0.9);
    ctx.translate(14, 0);
    ctx.fillStyle = '#8a5a30';
    ctx.fillRect(-2, -8, 4, 12);
    ctx.fillStyle = '#ffb03c';
    ctx.beginPath();
    ctx.arc(0, -11, 5 + Math.sin(time * 9) * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.arc(0, -11, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawCampfire(ctx, f, time) {
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 8, 24, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Stone ring.
  ctx.fillStyle = '#8d8d94';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 20, Math.sin(a) * 8 + 2, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Logs.
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-12, 4);
  ctx.lineTo(12, -4);
  ctx.moveTo(12, 4);
  ctx.lineTo(-12, -4);
  ctx.stroke();
  // Flame.
  const flick = Math.sin(time * 13 + f.x) * 2 + Math.sin(time * 7.3) * 2;
  ctx.fillStyle = '#ff7a2e';
  ctx.beginPath();
  ctx.moveTo(0, -30 - flick);
  ctx.quadraticCurveTo(12, -12, 8, 0);
  ctx.quadraticCurveTo(0, 6, -8, 0);
  ctx.quadraticCurveTo(-12, -12, 0, -30 - flick);
  ctx.fill();
  ctx.fillStyle = '#ffd23c';
  ctx.beginPath();
  ctx.moveTo(0, -20 - flick * 0.6);
  ctx.quadraticCurveTo(7, -8, 4, 0);
  ctx.quadraticCurveTo(0, 4, -4, 0);
  ctx.quadraticCurveTo(-7, -8, 0, -20 - flick * 0.6);
  ctx.fill();
  ctx.restore();
}

function drawBarricade(ctx, b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  ctx.fillStyle = '#7a5230';
  for (let i = -1; i <= 1; i++) {
    ctx.fillRect(-22, i * 9 - 3, 44, 6);
  }
  ctx.fillStyle = '#5d3d22';
  ctx.fillRect(-4, -16, 7, 32);
  ctx.fillRect(14, -16, 7, 32);
  if (b.hp < b.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(-22, -24, 44, 5);
    ctx.fillStyle = '#e5a83c';
    ctx.fillRect(-22, -24, 44 * (b.hp / b.maxHp), 5);
  }
  ctx.restore();
}

function bar(ctx, x, y, w, h, frac, fill, bg) {
  ctx.fillStyle = bg || 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, Math.max(0, (w - 4) * clamp(frac, 0, 1)), h - 4, (h - 4) / 2);
  ctx.fill();
}

function drawHud(ctx, S) {
  const p = S.player;
  const pad = 16;
  // Vital panel.
  ctx.fillStyle = 'rgba(12,20,14,0.62)';
  ctx.beginPath();
  ctx.roundRect(pad, pad, 300, 96, 12);
  ctx.fill();
  ctx.fillStyle = '#f5ead6';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('❤ Health', pad + 14, pad + 20);
  bar(ctx, pad + 96, pad + 11, 188, 16, p.health / CONFIG.playerMaxHealth, '#e5484d');
  ctx.fillText('🍖 Hunger', pad + 14, pad + 48);
  bar(ctx, pad + 96, pad + 39, 188, 16, p.hunger / CONFIG.playerMaxHunger, '#e5a83c');
  ctx.fillText('🔥 Warmth', pad + 14, pad + 76);
  bar(ctx, pad + 96, pad + 67, 188, 16, p.warmth / CONFIG.playerMaxWarmth, '#4aa3e5');
  // Stamina, thin, under the panel.
  bar(ctx, pad, pad + 104, 300, 6, p.stamina / CONFIG.playerMaxStamina, '#7fb069', 'rgba(0,0,0,0.35)');

  // Day + clock dial, top centre.
  const cx = VIEW_W / 2;
  ctx.fillStyle = 'rgba(12,20,14,0.62)';
  ctx.beginPath();
  ctx.roundRect(cx - 150, pad, 300, 52, 12);
  ctx.fill();
  ctx.fillStyle = '#f5ead6';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${S.day} of ${CONFIG.daysToWin}  ·  ${S.night ? 'Night — wolves hunt' : 'Daylight — gather'}`, cx, pad + 18);
  // Dial: a dot travels the arc from dawn to dawn.
  ctx.strokeStyle = 'rgba(245,234,214,0.4)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, pad + 40, 26, Math.PI, 0);
  ctx.stroke();
  const a = Math.PI + S.timeOfDay * Math.PI;
  ctx.fillStyle = S.night ? '#c9d6ff' : '#ffd23c';
  ctx.beginPath();
  ctx.arc(cx + Math.cos(a) * 26, pad + 40 + Math.sin(a) * 26, 6, 0, Math.PI * 2);
  ctx.fill();

  // Weather chip.
  ctx.fillStyle = 'rgba(12,20,14,0.62)';
  ctx.beginPath();
  ctx.roundRect(VIEW_W - 176, pad, 160, 34, 10);
  ctx.fill();
  ctx.fillStyle = '#f5ead6';
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'right';
  const weatherLabel = S.world.weather === 'rain' ? 'Rain' : S.world.weather === 'fog' ? 'Fog' : 'Clear';
  const weatherDot = S.world.weather === 'rain' ? '#7fb2e5' : S.world.weather === 'fog' ? '#c9ced6' : '#ffd23c';
  ctx.fillStyle = weatherDot;
  ctx.beginPath();
  ctx.arc(VIEW_W - 176, pad + 17, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillText(weatherLabel, VIEW_W - 28, pad + 18);

  // Minimap, top right below the weather chip.
  const mw = 168;
  const mh = 126;
  const mx = VIEW_W - mw - 16;
  const my = pad + 46;
  ctx.fillStyle = 'rgba(12,20,14,0.62)';
  ctx.beginPath();
  ctx.roundRect(mx - 6, my - 6, mw + 12, mh + 12, 10);
  ctx.fill();
  ctx.fillStyle = '#3f6b35';
  ctx.fillRect(mx, my, mw, mh);
  ctx.fillStyle = '#4a7fb5';
  for (const pond of S.world.ponds) {
    ctx.beginPath();
    ctx.ellipse(mx + (pond.x / CONFIG.worldWidth) * mw, my + (pond.y / CONFIG.worldHeight) * mh, (pond.rx / CONFIG.worldWidth) * mw, (pond.ry / CONFIG.worldHeight) * mh, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const f of S.structures.filter((s) => s.type === 'campfire')) {
    ctx.fillStyle = '#ff7a2e';
    ctx.beginPath();
    ctx.arc(mx + (f.x / CONFIG.worldWidth) * mw, my + (f.y / CONFIG.worldHeight) * mh, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const w of S.wolves) {
    ctx.fillStyle = '#ff5a5a';
    ctx.beginPath();
    ctx.arc(mx + (w.x / CONFIG.worldWidth) * mw, my + (w.y / CONFIG.worldHeight) * mh, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(mx + (p.x / CONFIG.worldWidth) * mw, my + (p.y / CONFIG.worldHeight) * mh, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(mx, my, mw, mh);

  // Inventory + craft bar, bottom centre.
  const items = ['wood', 'stone', 'berry', 'fiber', 'ember', 'meal'];
  const slot = 62;
  const bw = items.length * slot + 14;
  const bx = (VIEW_W - bw) / 2;
  const by = VIEW_H - 92;
  ctx.fillStyle = 'rgba(12,20,14,0.62)';
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, 76, 12);
  ctx.fill();
  const icons = { wood: ['WD', '#b98a4a'], stone: ['ST', '#9a9aa2'], berry: ['BR', '#d94f5c'], fiber: ['FB', '#a8b35a'], ember: ['EM', '#ff7a2e'], meal: ['ML', '#e5a83c'] };
  items.forEach((id, i) => {
    const x = bx + 7 + i * slot;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.roundRect(x, by + 8, 54, 60, 8);
    ctx.fill();
    ctx.fillStyle = icons[id][1];
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(icons[id][0], x + 27, by + 32);
    ctx.fillStyle = '#f5ead6';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(String(p.inv[id] || 0), x + 27, by + 56);
  });
  // Craft hints, one line.
  ctx.fillStyle = 'rgba(12,20,14,0.55)';
  ctx.beginPath();
  ctx.roundRect(bx, by - 30, bw, 24, 8);
  ctx.fill();
  ctx.fillStyle = '#f5ead6';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('1 Campfire · 2 Torch · 3 Barricade · 4 Cook meal (at fire) · E eat · Shift sprint', bx + bw / 2, by - 17);

  // Objective line, bottom left.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(12,20,14,0.62)';
  const obj = S.objective;
  ctx.font = '14px system-ui, sans-serif';
  const ow = ctx.measureText(obj).width + 24;
  ctx.beginPath();
  ctx.roundRect(16, VIEW_H - 40, ow, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#ffe08a';
  ctx.fillText(obj, 28, VIEW_H - 26);

  // Banner + toast.
  if (S.banner) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillText(S.banner, VIEW_W / 2 + 2, 172);
    ctx.fillStyle = '#ffe08a';
    ctx.fillText(S.banner, VIEW_W / 2, 170);
  }
  if (S.toast) {
    ctx.textAlign = 'center';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(12,20,14,0.7)';
    const tw = ctx.measureText(S.toast).width + 28;
    ctx.beginPath();
    ctx.roundRect((VIEW_W - tw) / 2, VIEW_H - 168, tw, 28, 9);
    ctx.fill();
    ctx.fillStyle = '#f5ead6';
    ctx.fillText(S.toast, VIEW_W / 2, VIEW_H - 153);
  }
}

function drawScreen(ctx, S) {
  ctx.fillStyle = 'rgba(8,14,10,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  if (S.screen === 'title') {
    ctx.fillStyle = '#ffd23c';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('EMBERVALE', VIEW_W / 2, 190);
    ctx.fillStyle = '#f5ead6';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('Survive the long night in the Emberwood Vale', VIEW_W / 2, 232);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#cfe3c0';
    ctx.fillText('Gather wood, stone and berries by day. Build a campfire before dark.', VIEW_W / 2, 300);
    ctx.fillText('Wolves hunt at night — fire and barricades keep them off you.', VIEW_W / 2, 326);
    ctx.fillText('Survive 3 nights and see the dawn of day 4.', VIEW_W / 2, 352);
    ctx.fillStyle = '#ffe08a';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('WASD move · Mouse aim · Click chop / gather / fight', VIEW_W / 2, 420);
    ctx.fillText('1-4 craft · E eat · Shift sprint · P pause', VIEW_W / 2, 448);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(S.blink ? '— Click to begin —' : '', VIEW_W / 2, 520);
  } else if (S.screen === 'dead') {
    ctx.fillStyle = '#e5484d';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('THE VALE CLAIMS YOU', VIEW_W / 2, 240);
    ctx.fillStyle = '#f5ead6';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`You survived ${S.day - 1} night${S.day - 1 === 1 ? '' : 's'} and gathered ${S.stats.gathered} resources.`, VIEW_W / 2, 300);
    ctx.fillText('Press R to try again', VIEW_W / 2, 360);
  } else if (S.screen === 'won') {
    ctx.fillStyle = '#ffd23c';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('DAWN OF DAY 4', VIEW_W / 2, 240);
    ctx.fillStyle = '#f5ead6';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`You survived all ${CONFIG.daysToWin} nights — the Emberwood is yours.`, VIEW_W / 2, 300);
    ctx.fillText(`Wolves driven off: ${S.stats.wolves} · Resources gathered: ${S.stats.gathered}`, VIEW_W / 2, 336);
    ctx.fillText('Press R to play again', VIEW_W / 2, 396);
  } else if (S.screen === 'paused') {
    ctx.fillStyle = '#f5ead6';
    ctx.font = 'bold 48px system-ui, sans-serif';
    ctx.fillText('Paused', VIEW_W / 2, 300);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Press P to keep playing', VIEW_W / 2, 344);
  }
}

export function render(ctx, S) {
  const cam = S.camera;
  const time = S.time;
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  // Ground.
  ctx.fillStyle = '#648d4e';
  ctx.fillRect(cam.x - 20, cam.y - 20, VIEW_W + 40, VIEW_H + 40);
  const x0 = Math.max(0, Math.floor(cam.x / CONFIG.tile) * CONFIG.tile);
  const y0 = Math.max(0, Math.floor(cam.y / CONFIG.tile) * CONFIG.tile);
  for (let x = x0; x < cam.x + VIEW_W + CONFIG.tile; x += CONFIG.tile) {
    for (let y = y0; y < cam.y + VIEW_H + CONFIG.tile; y += CONFIG.tile) {
      const patch = S.world.patches[Math.abs((x * 31 + y * 17) % S.world.patches.length)];
      ctx.fillStyle = patch.tone;
      ctx.globalAlpha = 0.2;
      ctx.fillRect(x, y, CONFIG.tile, CONFIG.tile);
      ctx.globalAlpha = 1;
    }
  }
  // Ponds.
  for (const pond of S.world.ponds) {
    ctx.fillStyle = '#3f7fae';
    ctx.beginPath();
    ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.ellipse(pond.x - pond.rx * 0.25, pond.y - pond.ry * 0.3, pond.rx * 0.4, pond.ry * 0.25, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Grass tufts and flowers.
  ctx.strokeStyle = '#4c7a3e';
  ctx.lineWidth = 2;
  for (const g of S.world.grass) {
    if (g.x < cam.x - 40 || g.x > cam.x + VIEW_W + 40 || g.y < cam.y - 40 || g.y > cam.y + VIEW_H + 40) continue;
    ctx.beginPath();
    ctx.moveTo(g.x - 5, g.y);
    ctx.lineTo(g.x - 7, g.y - (g.tall ? 14 : 9));
    ctx.moveTo(g.x, g.y);
    ctx.lineTo(g.x, g.y - (g.tall ? 16 : 10));
    ctx.moveTo(g.x + 5, g.y);
    ctx.lineTo(g.x + 7, g.y - (g.tall ? 13 : 9));
    ctx.stroke();
  }
  for (const f of S.world.flowers) {
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const m of S.world.mushrooms) {
    ctx.fillStyle = '#e8e0d0';
    ctx.fillRect(m.x - 2, m.y - 5, 4, 7);
    ctx.fillStyle = '#c65a4e';
    ctx.beginPath();
    ctx.arc(m.x, m.y - 5, m.size, Math.PI, 0);
    ctx.fill();
  }

  // Structures under the player, then gatherables, then creatures.
  for (const s of S.structures) {
    if (s.type === 'campfire') drawCampfire(ctx, s, time);
    if (s.type === 'barricade') drawBarricade(ctx, s);
  }
  for (const r of S.world.rocks) drawRock(ctx, r);
  for (const b of S.world.bushes) drawBush(ctx, b, time);
  for (const t of S.world.trees) drawTree(ctx, t, time);

  // Swing arc feedback.
  const p = S.player;
  if (p.swingT > 0) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.face);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, CONFIG.hatchetRange * 0.7, -CONFIG.hatchetArc / 2, CONFIG.hatchetArc / 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const w of S.wolves) drawWolf(ctx, w, time);
  drawPlayer(ctx, p, time);

  // Particles and floating pickups.
  for (const pt of S.world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of S.world.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  // Fireflies at night.
  if (S.night) {
    for (const f of S.world.fireflies) {
      if (f.x < cam.x - 20 || f.x > cam.x + VIEW_W + 20 || f.y < cam.y - 20 || f.y > cam.y + VIEW_H + 20) continue;
      const glow = 0.4 + 0.6 * Math.abs(Math.sin(f.phase * 2));
      ctx.globalAlpha = glow * 0.8;
      ctx.fillStyle = '#d8ff7a';
      ctx.beginPath();
      ctx.arc(f.x, f.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Rain streaks.
  if (S.world.weather === 'rain') {
    ctx.strokeStyle = 'rgba(180,200,230,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const d of S.world.rainDrops) {
      const sx = d.x - cam.x;
      const sy = d.y - cam.y;
      if (sx < -20 || sx > VIEW_W + 20 || sy < -20 || sy > VIEW_H + 20) continue;
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 4, sy + 14);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Night darkness with holes cut for light sources.
  const dark = darknessAt(S.timeOfDay);
  if (dark > 0.02) {
    const lc = getLightCanvas();
    lightCtx.clearRect(0, 0, VIEW_W, VIEW_H);
    lightCtx.fillStyle = `rgba(6,10,26,${dark})`;
    lightCtx.fillRect(0, 0, VIEW_W, VIEW_H);
    lightCtx.globalCompositeOperation = 'destination-out';
    const punch = (wx, wy, radius, strength) => {
      const sx = wx - cam.x;
      const sy = wy - cam.y;
      if (sx < -radius || sx > VIEW_W + radius || sy < -radius || sy > VIEW_H + radius) return;
      const g = lightCtx.createRadialGradient(sx, sy, 10, sx, sy, radius);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = g;
      lightCtx.beginPath();
      lightCtx.arc(sx, sy, radius, 0, Math.PI * 2);
      lightCtx.fill();
    };
    for (const s of S.structures) {
      if (s.type === 'campfire') punch(s.x, s.y, CONFIG.campfireLight, 0.96);
    }
    if (p.torchT > 0) punch(p.x, p.y, CONFIG.torchLight, 0.9);
    punch(p.x, p.y, 70, 0.55);
    // Moonlight: a soft wash from the top of the screen, fading smoothly down.
    const mg = lightCtx.createLinearGradient(0, 0, 0, VIEW_H);
    mg.addColorStop(0, 'rgba(0,0,0,0.22)');
    mg.addColorStop(1, 'rgba(0,0,0,0)');
    lightCtx.fillStyle = mg;
    lightCtx.fillRect(0, 0, VIEW_W, VIEW_H);
    lightCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(lc, 0, 0);
  }

  // Fog softens the far view.
  if (S.world.weather === 'fog') {
    ctx.fillStyle = 'rgba(200,210,220,0.10)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  // Low-health vignette.
  if (p.health < 32 && S.screen === 'playing') {
    const vg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.35, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.75);
    vg.addColorStop(0, 'rgba(180,0,0,0)');
    vg.addColorStop(1, `rgba(180,0,0,${0.35 * (1 - p.health / 32)})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  drawHud(ctx, S);
  if (S.screen !== 'playing') drawScreen(ctx, S);
}
