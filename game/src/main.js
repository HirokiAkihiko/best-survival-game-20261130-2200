// Embervale: the game loop, the rules of surviving, and the state render reads.
import { CONFIG, RECIPES } from './config.js';
import { createWorld } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { render } from './render.js';
import { applyShot } from './shots.js';
import { clamp, dist, angleTo, turnToward } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CONFIG.canvasWidth;
canvas.height = CONFIG.canvasHeight;

const input = createInput(canvas);
const audio = createAudio();

function freshInventory() {
  return { wood: 0, stone: 0, berry: 0, fiber: 0, ember: 0, meal: 0 };
}

function makePlayer(x, y) {
  return {
    x, y,
    face: -Math.PI / 2,
    health: CONFIG.playerMaxHealth,
    hunger: CONFIG.playerMaxHunger,
    warmth: CONFIG.playerMaxWarmth,
    stamina: CONFIG.playerMaxStamina,
    moving: false,
    swingT: 0,
    swingCooldown: 0,
    torchT: 0,
    hurtT: 0,
    inv: freshInventory(),
  };
}

function makeState(seed) {
  const world = createWorld(seed);
  // Spawn on open ground near the vale's middle, clear of ponds and trees.
  let sx = CONFIG.worldWidth / 2;
  let sy = CONFIG.worldHeight / 2;
  for (let tries = 0; tries < 200; tries++) {
    const x = CONFIG.worldWidth / 2 + (Math.random() - 0.5) * 600;
    const y = CONFIG.worldHeight / 2 + (Math.random() - 0.5) * 600;
    if (world.inPond(x, y)) continue;
    if (world.trees.some((t) => dist(t.x, t.y, x, y) < 70)) continue;
    sx = x;
    sy = y;
    break;
  }
  return {
    world,
    player: makePlayer(sx, sy),
    wolves: [],
    structures: [],
    spawnQueue: [],
    camera: { x: sx - CONFIG.canvasWidth / 2, y: sy - CONFIG.canvasHeight / 2 },
    time: 0,
    timeOfDay: 0.06,
    day: 1,
    night: false,
    wasNight: false,
    screen: 'title',
    banner: '',
    bannerT: 0,
    toast: '',
    toastT: 0,
    objective: 'Gather wood, stone and berries — build a campfire before dark',
    stats: { gathered: 0, wolves: 0, crafted: 0 },
    blink: true,
    blinkT: 0,
    frozen: false,
    wolfTimer: 6,
    seed,
  };
}

const params = new URLSearchParams(window.location.search);
const seed = parseInt(params.get('seed') || '7', 10) || 7;
const S = makeState(seed);

// Debug handle for playtests: the shot stager and smoke tests use it.
window.__embervale = S;

function showBanner(text, seconds) {
  S.banner = text;
  S.bannerT = seconds || 2.6;
}

function showToast(text, seconds) {
  S.toast = text;
  S.toastT = seconds || 3;
}

function nearFire(x, y, radius) {
  return S.structures.some((s) => s.type === 'campfire' && dist(s.x, s.y, x, y) < radius);
}

function inLight(x, y) {
  if (nearFire(x, y, CONFIG.fireWarmthRadius)) return true;
  if (S.player.torchT > 0 && dist(S.player.x, S.player.y, x, y) < CONFIG.torchLight + 40) return true;
  return false;
}

function obstacles() {
  const list = [];
  for (const t of S.world.trees) list.push({ x: t.x, y: t.y, r: 16 });
  for (const r of S.world.rocks) list.push({ x: r.x, y: r.y, r: r.size });
  for (const b of S.structures) {
    if (b.type === 'barricade') list.push({ x: b.x, y: b.y, r: 24 });
  }
  return list;
}

function pushOut(entity, radius) {
  for (const o of obstacles()) {
    const d = dist(entity.x, entity.y, o.x, o.y);
    const min = radius + o.r;
    if (d > 0.01 && d < min) {
      const push = (min - d) / d;
      entity.x += (entity.x - o.x) * push;
      entity.y += (entity.y - o.y) * push;
    }
  }
  entity.x = clamp(entity.x, 30, CONFIG.worldWidth - 30);
  entity.y = clamp(entity.y, 30, CONFIG.worldHeight - 30);
}

function addResource(id, n, x, y) {
  S.player.inv[id] = (S.player.inv[id] || 0) + n;
  S.stats.gathered += n;
  S.world.floater(x, y - 20, `+${n} ${id}`, '#ffe08a');
  audio.pickup();
}

function gather(target) {
  const p = S.player;
  const { obj, type } = target;
  obj.hits -= 1;
  audio.chop();
  S.world.burst(obj.x, obj.y - 10, type === 'rock' ? '#b9b9c0' : type === 'tree' ? '#7fb069' : '#d94f5c', 8, 120);
  if (obj.hits > 0) return;
  if (type === 'tree') {
    addResource('wood', 3, obj.x, obj.y);
    S.world.trees = S.world.trees.filter((t) => t !== obj);
    S.spawnQueue.push({ type: 'tree', at: S.time + 40 });
  } else if (type === 'rock') {
    addResource('stone', 3, obj.x, obj.y);
    S.world.rocks = S.world.rocks.filter((r) => r !== obj);
    S.spawnQueue.push({ type: 'rock', at: S.time + 50 });
  } else if (type === 'bush') {
    addResource('berry', 2, obj.x, obj.y);
    S.world.bushes = S.world.bushes.filter((b) => b !== obj);
    S.spawnQueue.push({ type: 'bush', at: S.time + 35 });
  } else if (type === 'grass') {
    addResource('fiber', 2, obj.x, obj.y);
    S.world.grass = S.world.grass.filter((g) => g !== obj);
    S.spawnQueue.push({ type: 'grass', at: S.time + 25 });
  } else if (type === 'mushroom') {
    addResource('berry', 1, obj.x, obj.y);
    S.world.mushrooms = S.world.mushrooms.filter((m) => m !== obj);
    S.spawnQueue.push({ type: 'mushroom', at: S.time + 30 });
  }
}

function swingHatchet() {
  const p = S.player;
  if (p.swingCooldown > 0) return;
  p.swingCooldown = CONFIG.hatchetCooldown;
  p.swingT = CONFIG.hatchetCooldown;
  audio.chop();
  const reach = CONFIG.hatchetRange + 20;
  // Wolves first: the arc in front of the player.
  for (const w of [...S.wolves]) {
    const d = dist(p.x, p.y, w.x, w.y);
    if (d > reach + 14) continue;
    let diff = angleTo(p.x, p.y, w.x, w.y) - p.face;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > CONFIG.hatchetArc) continue;
    w.hp -= CONFIG.hatchetDamage;
    w.x += Math.cos(angleTo(p.x, p.y, w.x, w.y)) * 26;
    w.y += Math.sin(angleTo(p.x, p.y, w.x, w.y)) * 26;
    S.world.burst(w.x, w.y, '#ff6a5a', 10, 160);
    if (w.hp <= 0) {
      S.wolves = S.wolves.filter((o) => o !== w);
      S.stats.wolves += 1;
      addResource('ember', w.alpha ? 3 : 1, w.x, w.y);
      audio.wolfDie();
      showToast(w.alpha ? 'The Gloom Alpha falls — its embers are yours' : 'Wolf driven off — +1 ember');
    }
    return;
  }
  // Then the nearest gatherable inside the arc.
  const target = S.world.nearestGatherable(
    p.x + Math.cos(p.face) * 34,
    p.y + Math.sin(p.face) * 34,
    reach,
  );
  if (target) gather(target);
}

function payCost(cost) {
  for (const [id, n] of Object.entries(cost)) {
    if ((S.player.inv[id] || 0) < n) return false;
  }
  for (const [id, n] of Object.entries(cost)) S.player.inv[id] -= n;
  return true;
}

function tryCraft(recipe) {
  const p = S.player;
  if (recipe.id === 'meal') {
    if (!nearFire(p.x, p.y, 220)) {
      showToast('Cooking needs a campfire nearby');
      return;
    }
    if (!payCost(recipe.cost)) {
      showToast('Need 2 berries to cook a meal');
      return;
    }
    p.inv.meal += 1;
    S.stats.crafted += 1;
    audio.craft();
    showToast('Cooked a hearty meal (+46 hunger, +22 health when eaten)');
    return;
  }
  if (!payCost(recipe.cost)) {
    const missing = Object.entries(recipe.cost)
      .filter(([id, n]) => (p.inv[id] || 0) < n)
      .map(([id, n]) => `${n - (p.inv[id] || 0)} more ${id}`)
      .join(', ');
    showToast(`Need ${missing}`);
    return;
  }
  if (recipe.id === 'torch') {
    p.torchT = 95;
    showToast('Torch lit — carry its light into the dark');
  } else if (recipe.id === 'campfire') {
    const x = p.x + Math.cos(p.face) * 62;
    const y = p.y + Math.sin(p.face) * 62;
    if (S.world.inPond(x, y)) {
      showToast('Too wet here — build the fire on dry ground');
      for (const [id, n] of Object.entries(recipe.cost)) p.inv[id] += n;
      return;
    }
    S.structures.push({ type: 'campfire', x, y });
    showToast('Campfire built — warmth, light and cooking');
  } else if (recipe.id === 'barricade') {
    const x = p.x + Math.cos(p.face) * 58;
    const y = p.y + Math.sin(p.face) * 58;
    S.structures.push({ type: 'barricade', x, y, angle: p.face + Math.PI / 2, hp: 60, maxHp: 60 });
    showToast('Barricade raised — wolves must chew through it');
  }
  S.stats.crafted += 1;
  audio.craft();
  S.world.burst(p.x + Math.cos(p.face) * 50, p.y + Math.sin(p.face) * 50, '#ffd23c', 12, 140);
}

function eat() {
  const p = S.player;
  if (p.inv.meal > 0) {
    p.inv.meal -= 1;
    p.hunger = clamp(p.hunger + CONFIG.mealFood, 0, CONFIG.playerMaxHunger);
    p.health = clamp(p.health + CONFIG.mealHeal, 0, CONFIG.playerMaxHealth);
    audio.eat();
    showToast('Ate a cooked meal — warm and full');
  } else if (p.inv.berry > 0) {
    p.inv.berry -= 1;
    p.hunger = clamp(p.hunger + CONFIG.berryFood, 0, CONFIG.playerMaxHunger);
    audio.eat();
    showToast('Ate berries — a little less hungry');
  } else {
    showToast('Nothing to eat — gather berries first');
  }
}

function spawnWolf(alpha) {
  const p = S.player;
  const a = Math.random() * Math.PI * 2;
  const r = 560 + Math.random() * 260;
  const x = clamp(p.x + Math.cos(a) * r, 60, CONFIG.worldWidth - 60);
  const y = clamp(p.y + Math.sin(a) * r, 60, CONFIG.worldHeight - 60);
  S.wolves.push({
    x, y,
    angle: angleTo(x, y, p.x, p.y),
    hp: alpha ? CONFIG.alphaHealth : CONFIG.wolfHealth,
    maxHp: alpha ? CONFIG.alphaHealth : CONFIG.wolfHealth,
    alpha: !!alpha,
    attackT: 0,
    chewT: 0,
  });
}

function updateWolves(dt) {
  const p = S.player;
  for (const w of [...S.wolves]) {
    const d = dist(w.x, w.y, p.x, p.y);
    const speed = (w.alpha ? CONFIG.alphaSpeed : CONFIG.wolfSpeed) * (d > 320 ? 1.25 : 1);
    const targetAngle = angleTo(w.x, w.y, p.x, p.y);
    w.angle = turnToward(w.angle, targetAngle, 3.2 * dt);
    // A barricade in the way gets chewed instead of walked through.
    let blocked = null;
    for (const b of S.structures) {
      if (b.type !== 'barricade') continue;
      if (dist(w.x, w.y, b.x, b.y) < 52) blocked = b;
    }
    if (blocked) {
      w.chewT += dt;
      if (w.chewT > 0.8) {
        w.chewT = 0;
        blocked.hp -= w.alpha ? 18 : 10;
        S.world.burst(blocked.x, blocked.y, '#c9a06a', 6, 100);
        if (blocked.hp <= 0) {
          S.structures = S.structures.filter((s) => s !== blocked);
          showToast('A barricade was torn down!');
        }
      }
    } else if (d > CONFIG.wolfBiteRange) {
      w.x += Math.cos(w.angle) * speed * dt;
      w.y += Math.sin(w.angle) * speed * dt;
      pushOut(w, 14);
    }
    w.attackT -= dt;
    if (d < CONFIG.wolfBiteRange + 6 && w.attackT <= 0) {
      w.attackT = CONFIG.wolfAttackCooldown;
      p.health -= w.alpha ? CONFIG.alphaDamage : CONFIG.wolfDamage;
      p.hurtT = 0.4;
      audio.hurt();
      S.world.burst(p.x, p.y, '#ff6a5a', 8, 140);
      if (p.health <= 0) {
        p.health = 0;
        S.screen = 'dead';
        audio.setFire(0);
      }
    }
    // Wolves keep a wary distance from a burning campfire.
    for (const f of S.structures) {
      if (f.type !== 'campfire') continue;
      const fd = dist(w.x, w.y, f.x, f.y);
      if (fd < 110 && d > 200) {
        const away = angleTo(f.x, f.y, w.x, w.y);
        w.x += Math.cos(away) * 40 * dt;
        w.y += Math.sin(away) * 40 * dt;
      }
    }
  }
}

function updatePlayer(dt) {
  const p = S.player;
  const ax = input.axis();
  const sprinting = input.down('Shift') && p.stamina > 1 && (ax.x !== 0 || ax.y !== 0);
  const speed = sprinting ? CONFIG.playerSprint : CONFIG.playerSpeed;
  const slow = S.world.weather === 'rain' ? 0.92 : 1;
  p.x += ax.x * speed * slow * dt;
  p.y += ax.y * speed * slow * dt;
  p.moving = ax.x !== 0 || ax.y !== 0;
  pushOut(p, CONFIG.playerRadius);
  if (sprinting) {
    p.stamina = clamp(p.stamina - CONFIG.staminaDrain * dt, 0, CONFIG.playerMaxStamina);
  } else {
    p.stamina = clamp(p.stamina + CONFIG.staminaRegen * dt, 0, CONFIG.playerMaxStamina);
  }
  // Face the mouse.
  input.mouse.worldX = input.mouse.x + S.camera.x;
  input.mouse.worldY = input.mouse.y + S.camera.y;
  p.face = angleTo(p.x, p.y, input.mouse.worldX, input.mouse.worldY);

  p.swingCooldown = Math.max(0, p.swingCooldown - dt);
  p.swingT = Math.max(0, p.swingT - dt);
  p.hurtT = Math.max(0, p.hurtT - dt);
  if (p.torchT > 0) p.torchT -= dt;

  // Hunger and cold.
  p.hunger = clamp(p.hunger - (CONFIG.hungerDrain + (sprinting ? CONFIG.hungerSprintDrain : 0)) * dt, 0, CONFIG.playerMaxHunger);
  if (S.night && !inLight(p.x, p.y)) {
    p.warmth = clamp(p.warmth - CONFIG.warmthNightDrain * dt, 0, CONFIG.playerMaxWarmth);
  } else {
    p.warmth = clamp(p.warmth + CONFIG.warmthFireRegen * dt, 0, CONFIG.playerMaxWarmth);
  }
  if (p.hunger <= 0) p.health -= 2 * dt;
  if (p.warmth <= 0) p.health -= CONFIG.coldHealthDrain * dt;
  if (p.health <= 0) {
    p.health = 0;
    S.screen = 'dead';
    audio.setFire(0);
  }

  // Campfire crackle when close.
  const fireNear = S.structures.some((s) => s.type === 'campfire' && dist(s.x, s.y, p.x, p.y) < 420);
  audio.setFire(fireNear ? 0.6 : 0);

  // Actions.
  if (input.mouse.down || input.consumeClick()) swingHatchet();
  if (input.pressed('e')) eat();
  for (const recipe of RECIPES) {
    if (input.pressed(recipe.key)) tryCraft(recipe);
  }
}

function update(dt) {
  S.time += dt;
  S.blinkT += dt;
  if (S.blinkT > 0.6) {
    S.blink = !S.blink;
    S.blinkT = 0;
  }
  if (S.bannerT > 0) {
    S.bannerT -= dt;
    if (S.bannerT <= 0) S.banner = '';
  }
  if (S.toastT > 0) {
    S.toastT -= dt;
    if (S.toastT <= 0) S.toast = '';
  }
  if (S.screen !== 'playing' || S.frozen) {
    S.world.update(dt, S.timeOfDay);
    return;
  }

  // Day clock.
  const prev = S.timeOfDay;
  S.timeOfDay += dt / CONFIG.dayLength;
  if (S.timeOfDay >= 1) {
    S.timeOfDay -= 1;
    S.day += 1;
    audio.dawn();
    showBanner(`Day ${S.day} — the vale wakes`, 3);
    if (S.day > CONFIG.daysToWin) {
      S.screen = 'won';
      audio.win();
      audio.setFire(0);
    }
  }
  S.night = S.timeOfDay >= CONFIG.dayFraction;
  if (S.night && !S.wasNight) {
    audio.nightfall();
    showBanner('Night falls — wolves hunt', 3);
    S.wolfTimer = 2;
    if (S.day >= 3) spawnWolf(true);
  }
  if (!S.night && S.wasNight) {
    showBanner('Dawn breaks — the wolves scatter', 3);
    S.wolves = [];
  }
  S.wasNight = S.night;

  S.world.update(dt, S.timeOfDay);

  // Regrow what was gathered.
  for (const q of [...S.spawnQueue]) {
    if (S.time < q.at) continue;
    S.spawnQueue = S.spawnQueue.filter((o) => o !== q);
    const x = 80 + Math.random() * (CONFIG.worldWidth - 160);
    const y = 80 + Math.random() * (CONFIG.worldHeight - 160);
    if (S.world.inPond(x, y)) continue;
    if (q.type === 'tree') S.world.trees.push({ x, y, kind: 'pine', hits: 3, maxHits: 3, sway: Math.random() * 6 });
    if (q.type === 'rock') S.world.rocks.push({ x, y, hits: 3, maxHits: 3, size: 18 });
    if (q.type === 'bush') S.world.bushes.push({ x, y, kind: 'berry', hits: 2, maxHits: 2 });
    if (q.type === 'grass') S.world.grass.push({ x, y, tall: true });
    if (q.type === 'mushroom') S.world.mushrooms.push({ x, y, size: 8 });
  }

  // Night wolf pressure grows with each day.
  if (S.night) {
    S.wolfTimer -= dt;
    const cap = 2 + S.day;
    if (S.wolfTimer <= 0 && S.wolves.length < cap) {
      spawnWolf(false);
      S.wolfTimer = 9 - S.day;
      if (Math.random() < 0.4) audio.growl();
    }
  }

  updatePlayer(dt);
  updateWolves(dt);

  // Camera follows the player, clamped to the vale.
  const tx = clamp(S.player.x - CONFIG.canvasWidth / 2, 0, CONFIG.worldWidth - CONFIG.canvasWidth);
  const ty = clamp(S.player.y - CONFIG.canvasHeight / 2, 0, CONFIG.worldHeight - CONFIG.canvasHeight);
  S.camera.x += (tx - S.camera.x) * Math.min(1, dt * 6);
  S.camera.y += (ty - S.camera.y) * Math.min(1, dt * 6);

  // Objective follows the moment.
  if (S.night) {
    S.objective = S.structures.some((s) => s.type === 'campfire')
      ? 'Stay in the firelight — drive the wolves off'
      : 'No fire! Craft a torch (2) or run for the trees';
  } else if (S.day === 1 && S.timeOfDay < 0.3) {
    S.objective = 'Gather wood, stone and berries — build a campfire before dark';
  } else if (S.player.inv.wood >= 5 && S.player.inv.stone >= 3) {
    S.objective = 'You can build a campfire (1) — place it on dry ground';
  } else {
    S.objective = `Gather for the night — wood ${S.player.inv.wood}/5 · stone ${S.player.inv.stone}/3`;
  }
  void prev;
}

function frame(t) {
  const dt = Math.min(0.05, (t - (frame._last || t)) / 1000 || 0.016);
  frame._last = t;
  // Global keys, whatever the screen.
  if (input.pressed('p')) {
    if (S.screen === 'playing') S.screen = 'paused';
    else if (S.screen === 'paused') S.screen = 'playing';
  }
  if (input.pressed('r') && (S.screen === 'dead' || S.screen === 'won')) {
    const fresh = makeState(S.seed);
    Object.assign(S, fresh);
    S.screen = 'playing';
  }
  // Drain a stray R tap during play so it cannot restart the game later.
  if (S.screen === 'playing') input.pressed('r');
  if (S.screen === 'title' && input.consumeClick()) {
    audio.unlock();
    S.screen = 'playing';
    showBanner('Day 1 — gather before dark', 3);
  }
  update(dt);
  render(ctx, S);
  requestAnimationFrame(frame);
}

// Staged scenes for screenshots: ?shot=day|night|craft|storm
const shotName = params.get('shot');
if (shotName) {
  S.screen = 'playing';
  applyShot(S, shotName, seed);
  S.frozen = true;
  // Centre the camera on the player for the shot.
  S.camera.x = clamp(S.player.x - CONFIG.canvasWidth / 2, 0, CONFIG.worldWidth - CONFIG.canvasWidth);
  S.camera.y = clamp(S.player.y - CONFIG.canvasHeight / 2, 0, CONFIG.worldHeight - CONFIG.canvasHeight);
}

requestAnimationFrame(frame);
