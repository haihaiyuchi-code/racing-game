// Ember Ridge Grand Prix — a tiny seeded random generator.
//
// Every decorative placement (trees, tyre stacks, grandstands) and every AI
// wobble draws from one of these, so the same seed always builds the same
// track dressing and the screenshots are reproducible.

/** Mulberry32: a small, fast seeded PRNG with a good spread. */
export function makeRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick a value in [min, max) from a seeded generator. */
export function randomRange(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one entry of an array from a seeded generator. */
export function randomPick(random, list) {
  return list[Math.floor(random() * list.length)];
}
