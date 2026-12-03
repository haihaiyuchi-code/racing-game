// Ember Ridge Grand Prix — the race simulation.
//
// One step advances every car: engine and brakes, steering with drift,
// grass slowdown, wall scrapes, car-to-car bumps, boost pads, lap counting
// and live positions. The world knows nothing about pixels on a screen or
// keys on a keyboard; main.js feeds it inputs and render.js draws its state.
// The same step runs for the player, the AI rivals and the screenshot
// autopilot, so a screenshot shows a real race, not a posed frame.

import {
  LAP_COUNT, RACER_COUNT, STEP, TRACK_HALF_WIDTH, CAR_DEFS, RIVAL_DEFS,
  GRASS_MAX_SPEED, GRASS_DRAG, BOOST_SECONDS, BOOST_ADD, SPEED_DISPLAY_SCALE,
} from './config.js';
import { buildTrack, nearestSample, pointAhead, curvatureAhead } from './track.js';
import { makeRandom, randomRange } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_SCRAPE = 1;
export const EVENT_BOOST = 2;
export const EVENT_LAP = 4;
export const EVENT_FINISH = 8;
export const EVENT_BUMP = 16;

const CAR_LENGTH = 34;
const CAR_WIDTH = 18;
const CAR_RADIUS = 20;

// Checkpoints at a quarter, a half and three quarters of a lap: a lap only
// counts when the car has passed them in order, so cutting a corner cannot
// fake a lap time.
const CHECKPOINT_FRACTIONS = [0.25, 0.5, 0.75];

/** A car on the grid: its body, its race progress and its lap times. */
function makeCar(track, def, name, isPlayer, gridSlot) {
  const start = track.samples[track.startIndex];
  const behind = 46 + gridSlot * 44;
  const side = gridSlot % 2 === 0 ? -26 : 26;
  const x = start.x - Math.cos(start.angle) * behind + start.nx * side;
  const y = start.y - Math.sin(start.angle) * behind + start.ny * side;
  return {
    name,
    def,
    color: def.color,
    dark: def.dark,
    isPlayer,
    x,
    y,
    angle: start.angle,
    vx: 0,
    vy: 0,
    speed: 0,
    steerVisual: 0,
    drift: 0,
    offTrack: false,
    scraping: false,
    boosting: 0,
    boostCooldown: 0,
    lap: 1,
    progress: 0,
    totalProgress: 0,
    nextCheckpoint: 0,
    lastSample: track.startIndex,
    lapStart: 0,
    lapTimes: [],
    bestLap: null,
    finished: false,
    finishTime: null,
    place: gridSlot + 1,
    skid: 0,
    wobbleSeed: randomRange(makeRandom(1234 + gridSlot * 77), -1, 1),
  };
}

/** A fresh race: the track, four cars on the grid and a stopped clock. */
export function createWorld(seed, playerCarIndex) {
  const track = buildTrack(seed);
  const playerDef = CAR_DEFS[playerCarIndex];
  const cars = [makeCar(track, playerDef, 'You', true, 0)];
  for (let i = 0; i < RIVAL_DEFS.length; i += 1) {
    const rival = RIVAL_DEFS[i];
    cars.push(makeCar(track, CAR_DEFS[rival.car], rival.name, false, i + 1));
  }
  return {
    seed,
    track,
    cars,
    time: 0,
    raceTime: 0,
    running: false,
    finished: false,
    winner: null,
    events: [],
    skidMarks: [],
    particles: [],
  };
}

/** Reset a world to the grid with the same cars and seed. */
export function resetWorld(world, playerCarIndex) {
  const fresh = createWorld(world.seed, playerCarIndex);
  Object.assign(world, fresh);
}

/** Distance along the track of a car's nearest sample, in lap units. */
function trackProgressOf(world, car) {
  const near = nearestSample(world.track.samples, car.x, car.y);
  const total = world.track.total;
  const startDist = world.track.samples[world.track.startIndex].dist;
  let dist = near.sample.dist - startDist;
  if (dist < 0) dist += total;
  return { near, dist, fraction: dist / total };
}

/**
 * The AI's hands: steer toward a point ahead on the racing line, brake when
 * the road ahead bends hard, and ease off when a rival is right in front.
 * Skill scales how early it brakes and how much it wobbles off the line.
 */
function aiInput(world, car, rival) {
  const near = nearestSample(world.track.samples, car.x, car.y);
  const lookAhead = 130 + car.speed * 0.28;
  const target = pointAhead(world.track.samples, near.index, lookAhead);
  // Aim slightly inside the corner when one is coming, to cut it.
  const bend = curvatureAhead(world.track.samples, near.index, 260);
  const lateralAim = Math.max(-30, Math.min(30, -bend * 55));
  const aimX = target.x + target.nx * lateralAim * rival.skill;
  const aimY = target.y + target.ny * lateralAim * rival.skill;
  const wantAngle = Math.atan2(aimY - car.y, aimX - car.x);
  let diff = wantAngle - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.4 + car.wobbleSeed * 0.06));
  // Brake for the bend ahead: sharper bend or higher speed means earlier.
  const bendAhead = Math.abs(curvatureAhead(world.track.samples, near.index, 190));
  const safeSpeed = 470 - bendAhead * 600 * rival.skill;
  const throttle = car.speed < safeSpeed ? 1 : 0;
  const brake = car.speed > safeSpeed * 1.08 ? 1 : 0;
  return { throttle, brake, steer };
}

/**
 * The screenshot autopilot: the same racing line as the AI, but driving the
 * player's car with a near-perfect skill so the staged frames show a fast,
 * clean race instead of a crash.
 */
export function autopilotInput(world, car) {
  return aiInput(world, car, { skill: 1.0, aggression: 1.0 });
}

/** Advance one car by `dt` under an input of {throttle, brake, steer}. */
function stepCar(world, car, input, dt) {
  const def = car.def;
  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  // Split the velocity into forward speed and sideways slide.
  let forwardSpeed = car.vx * forwardX + car.vy * forwardY;
  let lateralSpeed = car.vx * -forwardY + car.vy * forwardX;

  // Steering bites harder at low speed and washes out flat out; a hard
  // turn at speed breaks the rear loose into a drift.
  const steerAuthority = def.steer * (1 - Math.min(0.55, Math.abs(forwardSpeed) / (def.topSpeed * 2.2)));
  const steerRate = input.steer * steerAuthority * Math.min(1, Math.abs(forwardSpeed) / 90 + 0.25);
  car.angle += steerRate * dt * Math.sign(forwardSpeed || 1);
  car.steerVisual += (input.steer - car.steerVisual) * Math.min(1, dt * 10);
  const drifting = Math.abs(input.steer) > 0.6 && Math.abs(forwardSpeed) > 300;
  car.drift = drifting ? Math.min(1, car.drift + dt * 3) : Math.max(0, car.drift - dt * 4);

  // Engine, brakes and drag. Grass caps the speed and drags harder.
  if (input.throttle > 0) forwardSpeed += def.accel * input.throttle * dt;
  if (input.brake > 0) forwardSpeed -= 900 * input.brake * dt;
  if (forwardSpeed < 0) forwardSpeed = Math.max(forwardSpeed, -140);
  const drag = car.offTrack ? GRASS_DRAG : 0.35;
  forwardSpeed -= forwardSpeed * drag * dt * 0.55;
  if (car.boosting > 0) {
    car.boosting -= dt;
    forwardSpeed += 260 * dt;
  }
  const cap = car.offTrack ? GRASS_MAX_SPEED : def.topSpeed + (car.boosting > 0 ? BOOST_ADD * 0.6 : 0);
  if (forwardSpeed > cap) forwardSpeed = Math.max(cap, forwardSpeed - 500 * dt);

  // Grip kills sideways slide; a drifting car keeps sliding and leaves marks.
  const grip = def.grip * (car.offTrack ? 0.45 : 1) * (drifting ? 0.35 : 1);
  lateralSpeed -= lateralSpeed * Math.min(1, grip * dt);
  if (drifting && Math.abs(forwardSpeed) > 240) {
    car.skid += dt;
    if (world.skidMarks.length < 600 && Math.random() < 0.6) {
      world.skidMarks.push({ x: car.x, y: car.y, angle: car.angle, life: 1.6 });
    }
  } else {
    car.skid = 0;
  }

  const newForwardX = Math.cos(car.angle);
  const newForwardY = Math.sin(car.angle);
  car.vx = newForwardX * forwardSpeed + -newForwardY * lateralSpeed;
  car.vy = newForwardY * forwardSpeed + newForwardX * lateralSpeed;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = forwardSpeed;
}

/** Keep a car on the asphalt: scrape the wall when it runs too wide. */
function clampToTrack(world, car) {
  const near = nearestSample(world.track.samples, car.x, car.y);
  car.offTrack = near.distance > TRACK_HALF_WIDTH;
  const limit = TRACK_HALF_WIDTH + CAR_WIDTH * 0.5;
  if (near.distance > limit) {
    const push = near.distance - limit;
    // Push back toward the centreline along the normal.
    const nx = (car.x - near.sample.x) / near.distance;
    const ny = (car.y - near.sample.y) / near.distance;
    car.x -= nx * push;
    car.y -= ny * push;
    // Kill the outward velocity and spark off the wall.
    const outward = car.vx * nx + car.vy * ny;
    if (outward > 0) {
      car.vx -= nx * outward * 1.4;
      car.vy -= ny * outward * 1.4;
    }
    if (!car.scraping) {
      world.events.push(EVENT_SCRAPE);
      for (let i = 0; i < 6; i += 1) {
        world.particles.push({
          x: car.x, y: car.y,
          vx: (Math.random() - 0.5) * 260, vy: (Math.random() - 0.5) * 260,
          life: 0.5, color: '#ffd76a', size: 3,
        });
      }
    }
    car.scraping = true;
  } else {
    car.scraping = false;
  }
  return near;
}

/** Soft body contact between cars: push apart and trade a little speed. */
function collideCars(world) {
  const cars = world.cars;
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const a = cars[i];
      const b = cars[j];
      if (a.finished && b.finished) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = CAR_RADIUS * 2 - 6;
      if (dist > 0 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const swap = (a.vx * nx + a.vy * ny - (b.vx * nx + b.vy * ny)) * 0.3;
        a.vx -= nx * swap;
        a.vy -= ny * swap;
        b.vx += nx * swap;
        b.vy += ny * swap;
        if (Math.abs(swap) > 40) world.events.push(EVENT_BUMP);
      }
    }
  }
}

/**
 * Advance the whole race one fixed step. `playerInput` drives the player's
 * car; rivals drive themselves. Returns the event flags raised this step.
 */
export function stepWorld(world, playerInput, dt = STEP) {
  world.events = [];
  if (!world.running) return EVENT_NONE;
  world.time += dt;
  world.raceTime += dt;
  const cars = world.cars;
  for (let i = 0; i < cars.length; i += 1) {
    const car = cars[i];
    if (car.finished) continue;
    const input = car.isPlayer ? playerInput : aiInput(world, car, RIVAL_DEFS[i - 1]);
    stepCar(world, car, input, dt);
    const near = clampToTrack(world, car);
    car.lastSample = near.index;
    // Boost pads: crossing one within a few samples of its centre fires it.
    if (car.boostCooldown <= 0) {
      for (const pad of world.track.boostPads) {
        const diff = Math.abs(near.index - pad);
        const wrapped = Math.min(diff, world.track.samples.length - diff);
        if (wrapped <= 2) {
          car.boosting = BOOST_SECONDS;
          car.boostCooldown = 4;
          world.events.push(EVENT_BOOST);
          for (let p = 0; p < 10; p += 1) {
            world.particles.push({
              x: car.x, y: car.y,
              vx: (Math.random() - 0.5) * 200, vy: (Math.random() - 0.5) * 200,
              life: 0.6, color: '#4de3ff', size: 3,
            });
          }
          break;
        }
      }
    }
    car.boostCooldown -= dt;
    // Lap logic: checkpoints in order, then the start line closes the lap.
    const prog = trackProgressOf(world, car);
    car.progress = prog.fraction;
    const checkpoints = CHECKPOINT_FRACTIONS.map((f) => Math.floor(f * world.track.samples.length));
    const startIdx = world.track.startIndex;
    const rel = (idx) => (idx - startIdx + world.track.samples.length) % world.track.samples.length;
    if (car.nextCheckpoint < checkpoints.length) {
      const target = rel(checkpoints[car.nextCheckpoint]);
      const here = rel(near.index);
      const prev = rel(car.prevSample ?? near.index);
      if (prev < target && here >= target) car.nextCheckpoint += 1;
    }
    car.prevSample = near.index;
    const hereRel = rel(near.index);
    const prevRel = rel(car.prevRel ?? hereRel);
    car.prevRel = hereRel;
    if (car.nextCheckpoint >= checkpoints.length && prevRel > world.track.samples.length * 0.9 && hereRel < world.track.samples.length * 0.1) {
      const lapTime = world.raceTime - car.lapStart;
      car.lapTimes.push(lapTime);
      if (car.bestLap === null || lapTime < car.bestLap) car.bestLap = lapTime;
      car.lapStart = world.raceTime;
      car.nextCheckpoint = 0;
      if (car.lap >= LAP_COUNT) {
        car.finished = true;
        car.finishTime = world.raceTime;
        world.events.push(EVENT_FINISH);
        if (!world.winner) world.winner = car;
      } else {
        car.lap += 1;
        world.events.push(EVENT_LAP);
      }
    }
    car.totalProgress = (car.finished ? LAP_COUNT : car.lap - 1) + prog.fraction;
  }
  collideCars(world);
  // Live places: finished cars rank by finish time (earlier wins), the rest
  // by how far along the race they are.
  const order = [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
  order.forEach((car, i) => { car.place = i + 1; });
  if (cars.every((c) => c.finished)) {
    world.finished = true;
    world.running = false;
  }
  // Fade particles and skid marks.
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.skidMarks.length - 1; i >= 0; i -= 1) {
    world.skidMarks[i].life -= dt;
    if (world.skidMarks[i].life <= 0) world.skidMarks.splice(i, 1);
  }
  let flags = EVENT_NONE;
  for (const e of world.events) flags |= e;
  return flags;
}

/** The player car, for the HUD and the camera. */
export function playerCar(world) {
  return world.cars[0];
}

/** Format seconds as M:SS.mmm for lap times and the race clock. */
export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

/** Format speed for the HUD in km/h. */
export function formatSpeed(worldSpeed) {
  return Math.round(Math.abs(worldSpeed) * SPEED_DISPLAY_SCALE);
}
