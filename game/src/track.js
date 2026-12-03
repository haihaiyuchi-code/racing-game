// Ember Ridge Grand Prix — the Cinder Loop track.
//
// The centreline is a closed Catmull-Rom spline through the control points
// in config.js, sampled into a dense list of points with a tangent, a normal
// and a running distance at each one. Everything else in the game asks this
// module three questions: where is the road here, how far along it is a car,
// and which way does the road turn next.

import { TRACK_CONTROL_POINTS, TRACK_HALF_WIDTH, BOOST_PAD_DISTANCES } from './config.js';
import { makeRandom, randomRange } from './random.js';

// Samples per spline segment: 24 gives a smooth road with ~312 samples.
const SAMPLES_PER_SEGMENT = 24;

/** One Catmull-Rom point between p1 and p2, pulled by p0 and p3. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/**
 * Build the track once. Returns the sampled centreline, the total length,
 * the boost pads (as sample indices) and the scenery the renderer places
 * around the road (trees, tyre stacks and grandstands, all seeded).
 */
export function buildTrack(seed) {
  const points = TRACK_CONTROL_POINTS;
  const count = points.length;
  const samples = [];
  for (let i = 0; i < count; i += 1) {
    const p0 = points[(i - 1 + count) % count];
    const p1 = points[i];
    const p2 = points[(i + 1) % count];
    const p3 = points[(i + 2) % count];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      const [x, y] = catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT);
      samples.push({ x, y, angle: 0, nx: 0, ny: 0, dist: 0 });
    }
  }
  // Tangents, normals and running distances along the loop.
  let total = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const prev = samples[(i - 1 + samples.length) % samples.length];
    const next = samples[(i + 1) % samples.length];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    samples[i].angle = Math.atan2(dy, dx);
    samples[i].nx = -dy / len;
    samples[i].ny = dx / len;
    if (i > 0) total += Math.hypot(samples[i].x - samples[i - 1].x, samples[i].y - samples[i - 1].y);
    samples[i].dist = total;
  }
  total += Math.hypot(samples[0].x - samples[samples.length - 1].x, samples[0].y - samples[samples.length - 1].y);

  // The start/finish line sits on the northern straight, at the sample
  // nearest to the straight's middle.
  let startIndex = 0;
  let startBest = Infinity;
  for (let i = 0; i < samples.length; i += 1) {
    const d = Math.hypot(samples[i].x - 950, samples[i].y - 310);
    if (d < startBest) {
      startBest = d;
      startIndex = i;
    }
  }

  // Boost pads become sample indices so the world can test them cheaply.
  const boostPads = BOOST_PAD_DISTANCES.map((dist) => sampleIndexAtDistance(samples, total, dist));

  // Scenery: seeded, kept off the asphalt and off the start straight.
  const random = makeRandom(seed);
  const trees = [];
  const tyreStacks = [];
  const stands = [];
  for (let i = 0; i < 90; i += 1) {
    const x = randomRange(random, 60, 2140);
    const y = randomRange(random, 60, 1440);
    const near = nearestSample(samples, x, y);
    if (near.distance < TRACK_HALF_WIDTH + 46) continue;
    if (Math.abs(x - 950) < 260 && Math.abs(y - 310) < 130) continue;
    trees.push({ x, y, size: randomRange(random, 13, 22), shade: random() });
  }
  for (let i = 0; i < 26; i += 1) {
    const idx = Math.floor(random() * samples.length);
    const s = samples[idx];
    const side = random() < 0.5 ? -1 : 1;
    const off = TRACK_HALF_WIDTH + randomRange(random, 12, 30);
    tyreStacks.push({
      x: s.x + s.nx * side * off,
      y: s.y + s.ny * side * off,
      size: randomRange(random, 9, 13),
    });
  }
  // Two grandstands overlook the start straight and the hairpin.
  stands.push({ x: 950, y: 205, angle: 0, length: 340 });
  stands.push({ x: 2040, y: 620, angle: Math.PI / 2, length: 220 });

  return { samples, total, startIndex, boostPads, trees, tyreStacks, stands };
}

/** Sample index whose running distance is nearest to `dist` along the loop. */
export function sampleIndexAtDistance(samples, total, dist) {
  const wrapped = ((dist % total) + total) % total;
  let best = 0;
  let bestDiff = Infinity;
  for (let i = 0; i < samples.length; i += 1) {
    const diff = Math.abs(samples[i].dist - wrapped);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = i;
    }
  }
  return best;
}

/**
 * The centreline sample nearest to a point. Returns its index, its distance
 * from the point, and the signed lateral offset (positive is to the left of
 * the direction of travel). The loop is small enough that a brute-force scan
 * over ~312 samples is cheap even for four cars every step.
 */
export function nearestSample(samples, x, y) {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < samples.length; i += 1) {
    const dx = samples[i].x - x;
    const dy = samples[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  const s = samples[best];
  const lateral = (x - s.x) * s.nx + (y - s.y) * s.ny;
  return { index: best, distance: Math.sqrt(bestDist), lateral, sample: s };
}

/** A point `ahead` pixels along the centreline from sample `index`. */
export function pointAhead(samples, index, ahead) {
  const n = samples.length;
  const stepLen = 16;
  let i = ((index % n) + n) % n;
  let remaining = ahead;
  while (remaining > stepLen) {
    i = (i + 1) % n;
    remaining -= stepLen;
  }
  return samples[i];
}

/** How sharply the road turns `ahead` pixels from sample `index`. */
export function curvatureAhead(samples, index, ahead) {
  const n = samples.length;
  const a = samples[((index % n) + n) % n].angle;
  const b = pointAhead(samples, index, ahead).angle;
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}
