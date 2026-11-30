// The vale itself: terrain patches, ponds, trees, rocks, bushes, weather.
import { CONFIG } from './config.js';
import { makeRandom, clamp } from './random.js';

export function createWorld(seed) {
  const rng = makeRandom(seed);
  const W = CONFIG.worldWidth;
  const H = CONFIG.worldHeight;

  // Soft terrain patches so the grass is not one flat colour.
  const patches = [];
  for (let i = 0; i < 90; i++) {
    patches.push({
      x: rng.range(0, W),
      y: rng.range(0, H),
      r: rng.range(60, 220),
      tone: rng.pick(['#5d8a4a', '#6f9a52', '#557d43', '#7fae5e']),
    });
  }

  const ponds = [];
  for (let i = 0; i < CONFIG.startPondCount; i++) {
    ponds.push({
      x: rng.range(300, W - 300),
      y: rng.range(300, H - 300),
      rx: rng.range(130, 210),
      ry: rng.range(90, 140),
    });
  }

  function farFromPonds(x, y, margin) {
    return ponds.every((p) => {
      const dx = (x - p.x) / (p.rx + margin);
      const dy = (y - p.y) / (p.ry + margin);
      return dx * dx + dy * dy > 1;
    });
  }

  function scatter(count, minEdge) {
    const out = [];
    let guard = 0;
    while (out.length < count && guard < count * 40) {
      guard++;
      const x = rng.range(minEdge, W - minEdge);
      const y = rng.range(minEdge, H - minEdge);
      if (!farFromPonds(x, y, 30)) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.y - y) < 52)) continue;
      out.push({ x, y });
    }
    return out;
  }

  const trees = scatter(CONFIG.startTrees, 90).map((p) => ({
    ...p, kind: rng.pick(['pine', 'pine', 'oak']), hits: CONFIG.gatherHitsTree, maxHits: CONFIG.gatherHitsTree, sway: rng.range(0, Math.PI * 2),
  }));
  const rocks = scatter(CONFIG.startRocks, 80).map((p) => ({
    ...p, hits: CONFIG.gatherHitsRock, maxHits: CONFIG.gatherHitsRock, size: rng.range(16, 26),
  }));
  const bushes = scatter(CONFIG.startBushes, 80).map((p) => ({
    ...p, kind: rng.pick(['berry', 'berry', 'mushroom']), hits: CONFIG.gatherHitsBush, maxHits: CONFIG.gatherHitsBush,
  }));
  const grass = scatter(CONFIG.startGrass, 60).map((p) => ({ ...p, tall: rng.chance(0.5) }));
  const mushrooms = scatter(CONFIG.startMushrooms, 80).map((p) => ({ ...p, size: rng.range(6, 11) }));
  const flowers = scatter(48, 60).map((p) => ({ ...p, color: rng.pick(['#e8a0b4', '#f2d06b', '#c9a7e8', '#f5f5f5']) }));

  // Fireflies drift at night; embers rise from campfires.
  const fireflies = [];
  for (let i = 0; i < 70; i++) {
    fireflies.push({ x: rng.range(0, W), y: rng.range(0, H), phase: rng.range(0, Math.PI * 2), speed: rng.range(0.3, 0.9) });
  }

  const world = {
    seed,
    patches,
    ponds,
    trees,
    rocks,
    bushes,
    grass,
    mushrooms,
    flowers,
    fireflies,
    // Weather: 'clear' | 'rain' | 'fog'. Rain comes and goes on its own.
    weather: 'clear',
    weatherTimer: rng.range(40, 90),
    rainDrops: [],
    particles: [],
    floaters: [],

    inPond(x, y) {
      return ponds.some((p) => {
        const dx = (x - p.x) / p.rx;
        const dy = (y - p.y) / p.ry;
        return dx * dx + dy * dy < 1;
      });
    },

    // The nearest gatherable thing within reach of a point, if any.
    nearestGatherable(x, y, reach) {
      let best = null;
      let bestD = reach;
      const consider = (list, type) => {
        for (const o of list) {
          const d = Math.hypot(o.x - x, o.y - y);
          if (d < bestD) {
            bestD = d;
            best = { obj: o, type };
          }
        }
      };
      consider(trees, 'tree');
      consider(rocks, 'rock');
      consider(bushes, 'bush');
      consider(grass, 'grass');
      consider(mushrooms, 'mushroom');
      return best;
    },

    burst(x, y, color, n, speed) {
      for (let i = 0; i < n; i++) {
        const a = rng.range(0, Math.PI * 2);
        const s = rng.range(speed * 0.3, speed);
        this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, life: rng.range(0.35, 0.8), maxLife: 0.8, color, size: rng.range(2, 5) });
      }
    },

    floater(x, y, text, color) {
      this.floaters.push({ x, y, text, color: color || '#fff', life: 1.1, maxLife: 1.1 });
    },

    update(dt, timeOfDay) {
      // Weather rolls on: rain arrives, stays a while, clears.
      this.weatherTimer -= dt;
      if (this.weatherTimer <= 0) {
        if (this.weather === 'clear') {
          this.weather = rng.chance(0.55) ? 'rain' : 'fog';
          this.weatherTimer = rng.range(25, 55);
        } else {
          this.weather = 'clear';
          this.weatherTimer = rng.range(45, 100);
        }
      }
      if (this.weather === 'rain') {
        for (let i = 0; i < 3; i++) {
          this.rainDrops.push({ x: rng.range(0, W), y: rng.range(0, H), vy: rng.range(520, 700) });
        }
      }
      this.rainDrops = this.rainDrops.filter((d) => {
        d.y += d.vy * dt;
        d.x -= 60 * dt;
        return d.y < H + 20;
      });
      const night = timeOfDay >= CONFIG.dayFraction;
      for (const f of this.fireflies) {
        f.phase += dt * f.speed;
        f.x += Math.sin(f.phase * 0.7) * 12 * dt;
        f.y += Math.cos(f.phase * 0.5) * 10 * dt;
        f.x = clamp(f.x, 0, W);
        f.y = clamp(f.y, 0, H);
      }
      if (!night) {
        // Daytime keeps only a few embers; the rest fade with the dark.
        this.particles = this.particles.filter((p) => p.life > 0);
      }
      this.particles = this.particles.filter((p) => {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy -= 20 * dt;
        return p.life > 0;
      });
      this.floaters = this.floaters.filter((f) => {
        f.life -= dt;
        f.y -= 34 * dt;
        return f.life > 0;
      });
    },
  };
  return world;
}
