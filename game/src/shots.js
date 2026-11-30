// Staged scenes for the entry's screenshots: ?shot=day|night|craft|storm.
// Each one puts the player, the light and the threat where the camera can see
// them, using only the game's own state — nothing here is drawn by hand.
import { CONFIG } from './config.js';
import { angleTo, dist } from './random.js';

function nearestTree(S) {
  const p = S.player;
  let best = null;
  let bestD = Infinity;
  for (const t of S.world.trees) {
    const d = dist(t.x, t.y, p.x, p.y);
    if (d < bestD) {
      bestD = d;
      best = t;
    }
  }
  return best;
}

function placeWolf(S, x, y, alpha) {
  S.wolves.push({
    x, y,
    angle: angleTo(x, y, S.player.x, S.player.y),
    hp: alpha ? CONFIG.alphaHealth : 34,
    maxHp: alpha ? CONFIG.alphaHealth : CONFIG.wolfHealth,
    alpha: !!alpha,
    attackT: 0,
    chewT: 0,
  });
}

export function applyShot(S, name, seed) {
  const p = S.player;
  void seed;
  if (name === 'day') {
    S.timeOfDay = 0.25;
    S.day = 1;
    S.night = false;
    S.world.weather = 'clear';
    p.inv = { wood: 3, stone: 2, berry: 4, fiber: 1, ember: 0, meal: 0 };
    p.health = 100;
    p.hunger = 86;
    p.warmth = 100;
    const tree = nearestTree(S);
    if (tree) {
      p.x = tree.x - 64;
      p.y = tree.y + 30;
      p.face = angleTo(p.x, p.y, tree.x, tree.y);
      p.swingT = 0.22;
      tree.hits = 2;
      S.world.burst(tree.x, tree.y - 10, '#7fb069', 10, 120);
      S.world.floater(tree.x, tree.y - 40, '+3 wood', '#ffe08a');
    }
    S.objective = 'Gather wood, stone and berries — build a campfire before dark';
  } else if (name === 'night') {
    S.timeOfDay = 0.85;
    S.day = 1;
    S.night = true;
    S.wasNight = true;
    S.world.weather = 'clear';
    p.inv = { wood: 6, stone: 4, berry: 3, fiber: 2, ember: 1, meal: 1 };
    p.health = 82;
    p.hunger = 55;
    p.warmth = 88;
    p.torchT = 60;
    const fx = p.x + 120;
    const fy = p.y + 60;
    S.structures.push({ type: 'campfire', x: fx, y: fy });
    p.face = angleTo(p.x, p.y, fx + 160, fy - 120);
    placeWolf(S, p.x + 240, p.y - 150, false);
    placeWolf(S, p.x + 290, p.y + 30, false);
    placeWolf(S, p.x + 230, p.y + 170, false);
    S.objective = 'Stay in the firelight — drive the wolves off';
  } else if (name === 'craft') {
    S.timeOfDay = 0.58;
    S.day = 2;
    S.night = false;
    S.world.weather = 'fog';
    p.inv = { wood: 4, stone: 2, berry: 4, fiber: 1, ember: 2, meal: 1 };
    p.health = 94;
    p.hunger = 70;
    p.warmth = 96;
    const fx = p.x + 110;
    const fy = p.y + 50;
    S.structures.push({ type: 'campfire', x: fx, y: fy });
    S.structures.push({ type: 'barricade', x: p.x - 90, y: p.y - 60, angle: 0.4, hp: 48, maxHp: 60 });
    p.face = angleTo(p.x, p.y, fx, fy);
    placeWolf(S, p.x + 480, p.y - 160, false);
    S.toast = 'Campfire built — warmth, light and cooking';
    S.toastT = 99;
    S.objective = 'You can build a campfire (1) — place it on dry ground';
  } else if (name === 'storm') {
    S.timeOfDay = 0.35;
    S.day = 2;
    S.night = false;
    S.world.weather = 'rain';
    p.inv = { wood: 8, stone: 5, berry: 1, fiber: 3, ember: 2, meal: 0 };
    p.health = 64;
    p.hunger = 48;
    p.warmth = 90;
    p.swingT = 0.25;
    const wx = p.x + 150;
    const wy = p.y - 40;
    placeWolf(S, wx, wy, false);
    p.face = angleTo(p.x, p.y, wx, wy);
    S.structures.push({ type: 'barricade', x: p.x - 120, y: p.y + 80, angle: -0.5, hp: 60, maxHp: 60 });
    S.world.burst(wx, wy, '#ff6a5a', 8, 140);
    S.objective = 'Stay in the firelight — drive the wolves off';
  }
}
