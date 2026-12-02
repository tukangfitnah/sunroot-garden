// Sunroot Garden — random.js
// Seeded RNG only. One seed = one garden: same seed, same weeds, same rain.
// Separate streams per system so tuning one never shifts another.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Streams derived from the run seed: world layout, weather, hazards, orders.
export function makeStreams(seed) {
  return {
    world: mulberry32(hashSeed(`${seed}:world`)),
    weather: mulberry32(hashSeed(`${seed}:weather`)),
    hazard: mulberry32(hashSeed(`${seed}:hazard`)),
    order: mulberry32(hashSeed(`${seed}:order`)),
    fx: mulberry32(hashSeed(`${seed}:fx`)),
  };
}

export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

export function rollRange(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}
