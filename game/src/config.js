// Embervale tuning: every number the game balances on lives here.
export const CONFIG = {
  canvasWidth: 1280,
  canvasHeight: 720,
  worldWidth: 2560,
  worldHeight: 1920,
  tile: 64,

  // One full day lasts this long in seconds. Daylight is the first
  // DAY_FRACTION of it; the rest is night, when wolves come out.
  dayLength: 170,
  dayFraction: 0.62,
  daysToWin: 3,

  playerRadius: 18,
  playerSpeed: 178,
  playerSprint: 258,
  playerMaxHealth: 100,
  playerMaxHunger: 100,
  playerMaxWarmth: 100,
  playerMaxStamina: 100,

  // Hunger falls slowly on its own and faster while sprinting.
  hungerDrain: 0.42,
  hungerSprintDrain: 0.85,
  staminaDrain: 26,
  staminaRegen: 18,

  // Night cold: warmth drains outside any light, health follows at zero.
  warmthNightDrain: 7,
  warmthFireRegen: 26,
  coldHealthDrain: 3.2,

  hatchetRange: 74,
  hatchetArc: 1.9,
  hatchetDamage: 26,
  hatchetCooldown: 0.42,
  gatherHitsTree: 3,
  gatherHitsRock: 3,
  gatherHitsBush: 2,

  wolfHealth: 52,
  wolfSpeed: 138,
  wolfDamage: 9,
  wolfAttackCooldown: 0.95,
  wolfBiteRange: 46,
  alphaHealth: 150,
  alphaSpeed: 156,
  alphaDamage: 15,

  campfireCost: { wood: 5, stone: 3 },
  torchCost: { wood: 2, fiber: 1 },
  barricadeCost: { wood: 4 },
  mealCost: { berry: 2 },
  campfireLight: 260,
  torchLight: 150,
  fireWarmthRadius: 300,

  berryFood: 13,
  mealFood: 46,
  mealHeal: 22,

  // How many of each thing the vale starts with.
  startTrees: 46,
  startRocks: 26,
  startBushes: 22,
  startGrass: 70,
  startMushrooms: 14,
  startPondCount: 2,
};

// Craft recipes, in the order the craft bar shows them.
export const RECIPES = [
  { key: '1', id: 'campfire', name: 'Campfire', cost: { wood: 5, stone: 3 }, hint: 'light + warmth + cooking' },
  { key: '2', id: 'torch', name: 'Torch', cost: { wood: 2, fiber: 1 }, hint: 'carry light into the dark' },
  { key: '3', id: 'barricade', name: 'Barricade', cost: { wood: 4 }, hint: 'wolves must chew through it' },
  { key: '4', id: 'meal', name: 'Cook meal', cost: { berry: 2 }, hint: 'needs a campfire nearby' },
];

export const RESOURCE_NAMES = {
  wood: 'Wood',
  stone: 'Stone',
  berry: 'Berries',
  fiber: 'Fiber',
  ember: 'Ember',
  meal: 'Meal',
};
