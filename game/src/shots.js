// Ember Ridge Grand Prix — the screenshot scenes behind ?shot=...
//
// Each scene plays the real rules forward from a fresh race for a fixed
// number of steps, steered by the autopilot (the AI's racing line, driven
// near-perfectly), so every frame is what a real race looks like and the
// same seed always gives the same frame. No scene is posed: the cars race,
// drift, boost and finish on the real track.

import { STEP, LAP_COUNT } from './config.js';
import { stepWorld, autopilotInput, playerCar } from './world.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_RESULTS } from './render.js';

// Seconds each scene simulates before the frame is taken.
const RACE_SECONDS = 25;
const BATTLE_SECONDS = 36;
const FINISH_LIMIT_SECONDS = 420;

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Names: title, race, battle, finish; anything else is the title.
 * The countdown is skipped in staged scenes: the race is already running.
 */
export function stageShot(name, world) {
  world.running = false;
  world.raceTime = 0;
  world.time = 0;
  if (name !== 'race' && name !== 'battle' && name !== 'finish') {
    // Title: let the world idle so the camera sits over the start straight
    // with the cars on the grid behind the title overlay.
    return { screen: SCREEN_TITLE, countdownStep: 3 };
  }
  world.running = true;
  const limit = name === 'race' ? RACE_SECONDS : name === 'battle' ? BATTLE_SECONDS : FINISH_LIMIT_SECONDS;
  const steps = Math.floor(limit / STEP);
  for (let i = 0; i < steps; i += 1) {
    const player = playerCar(world);
    const input = autopilotInput(world, player);
    stepWorld(world, input, STEP);
    if (name === 'finish' && world.cars.every((c) => c.finished)) break;
  }
  if (name === 'finish') {
    // If the autopilot has not finished every car in the limit, end the race
    // anyway: the results table only needs the order so far.
    world.running = false;
    return { screen: SCREEN_RESULTS, countdownStep: 3 };
  }
  return { screen: SCREEN_PLAY, countdownStep: 3 };
}
