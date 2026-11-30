// A small seeded random generator (mulberry32 family). The simulation never
// touches Math.random, so a match — and every screenshot scene — replays
// identically from its seed.

export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Random integer in [min, max] inclusive, from a makeRandom stream. */
export function randInt(next, min, max) {
  return min + Math.floor(next() * (max - min + 1));
}

/** True with probability p, from a makeRandom stream. */
export function chance(next, p) {
  return next() < p;
}
