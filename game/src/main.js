// Ember Ridge Grand Prix — the game loop and the screens.
//
// main.js owns the screen state machine (title -> countdown -> race ->
// pause -> results), the fixed-step simulation loop, the countdown timer,
// the sound triggers and the ?shot= staging hook the screenshots use. The
// race itself lives in world.js; the pictures live in render.js.

import { VIEW_WIDTH, VIEW_HEIGHT, STEP, COUNTDOWN_SECONDS, CAR_DEFS } from './config.js';
import { createWorld, resetWorld, stepWorld, playerCar, autopilotInput, formatSpeed, EVENT_LAP, EVENT_FINISH, EVENT_SCRAPE, EVENT_BOOST, EVENT_BUMP } from './world.js';
import { createRenderer, render, SCREEN_TITLE, SCREEN_COUNTDOWN, SCREEN_PLAY, SCREEN_PAUSE, SCREEN_RESULTS } from './render.js';
import { createInput, attachInput, readDriveInput, clearPressed } from './input.js';
import { createAudio, ensureAudio, updateEngineSound, playCountdownBeep, playLapChime, playFinishFanfare, playBump, setMuted } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_WIDTH, window.innerHeight / VIEW_HEIGHT);
  canvas.width = VIEW_WIDTH;
  canvas.height = VIEW_HEIGHT;
  canvas.style.width = `${Math.floor(VIEW_WIDTH * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_HEIGHT * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7) || 7;
const shotName = params.get('shot') || '';

const input = createInput();
attachInput(input, canvas);
const audio = createAudio();
const renderer = createRenderer();

// Test hook: automated checks read the live race state through this and
// nothing else. It changes no gameplay.
window.__emberRidge = {
  get world() { return world; },
  get screen() { return screen; },
  get selectedCar() { return selectedCar; },
};
let selectedCar = 0;
let screen = SCREEN_TITLE;
let world = createWorld(seed, selectedCar);
let countdownLeft = COUNTDOWN_SECONDS;
let countdownTimer = 0;
let lastBeep = -1;
let accumulator = 0;
let lastTime = performance.now();

// A staged screenshot scene: build the frame, draw it once, stop.
if (shotName) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  // Centre the camera on the action before the single draw.
  const player = playerCar(world);
  renderer.camX = player.x;
  renderer.camY = player.y;
  render(ctx, world, screen, renderer, selectedCar, staged.countdownStep, 1 / 60);
  document.title = `Ember Ridge GP — ${shotName}`;
} else {
  requestAnimationFrame(frame);
}

/** One animation frame: fixed-step simulation, then one draw. */
function frame(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  accumulator += dt;
  while (accumulator >= STEP) {
    tick(STEP);
    accumulator -= STEP;
  }
  // Countdown light index: 0='3', 1='2', 2='1', 3='GO!'.
  const countdownStep = screen === SCREEN_COUNTDOWN
    ? (countdownLeft > 2 ? 0 : countdownLeft > 1 ? 1 : countdownLeft > 0 ? 2 : 3)
    : 3;
  render(ctx, world, screen, renderer, selectedCar, countdownStep, dt);
  announceStatus();
  requestAnimationFrame(frame);
}

/** One fixed step of input, screens and simulation. */
function tick(dt) {
  // Any key or click wakes the audio context (browsers require a gesture).
  if (input.confirmPressed || input.keys.size > 0 || input.mouseThrottle) ensureAudio(audio);
  if (input.mutePressed) setMuted(audio, !audio.muted);
  if (input.carSelect >= 0 && screen === SCREEN_TITLE) {
    selectedCar = input.carSelect;
    world = createWorld(seed, selectedCar);
  }
  if (input.restartPressed) {
    restartRace();
    clearPressed(input);
    return;
  }

  if (screen === SCREEN_TITLE) {
    if (input.confirmPressed) startCountdown();
  } else if (screen === SCREEN_COUNTDOWN) {
    countdownTimer += dt;
    countdownLeft = COUNTDOWN_SECONDS - countdownTimer;
    const step = Math.max(0, Math.ceil(countdownLeft));
    if (step !== lastBeep && countdownLeft > 0) {
      lastBeep = step;
      playCountdownBeep(audio, COUNTDOWN_SECONDS - step);
    }
    if (countdownLeft <= 0) {
      world.running = true;
      screen = SCREEN_PLAY;
      playCountdownBeep(audio, 3);
    }
  } else if (screen === SCREEN_PLAY) {
    if (input.pausePressed) {
      screen = SCREEN_PAUSE;
      updateEngineSound(audio, 0, false, false);
    } else {
      const drive = readDriveInput(input);
      const events = stepWorld(world, drive, dt);
      const player = playerCar(world);
      updateEngineSound(audio, player.speed, player.drift > 0.4, true);
      if (events & EVENT_LAP) playLapChime(audio);
      if (events & EVENT_FINISH) playFinishFanfare(audio);
      if (events & EVENT_BOOST) playBump(audio);
      if ((events & EVENT_SCRAPE) || (events & EVENT_BUMP)) playBump(audio);
      if (world.finished) screen = SCREEN_RESULTS;
    }
  } else if (screen === SCREEN_PAUSE) {
    if (input.pausePressed || input.confirmPressed) screen = SCREEN_PLAY;
  } else if (screen === SCREEN_RESULTS) {
    updateEngineSound(audio, 0, false, false);
    if (input.confirmPressed) restartRace();
  }
  clearPressed(input);
}

/** Back to the title screen with a fresh grid. */
function restartRace() {
  world = createWorld(seed, selectedCar);
  screen = SCREEN_TITLE;
  countdownLeft = COUNTDOWN_SECONDS;
  countdownTimer = 0;
  lastBeep = -1;
}

/** From the title into the 3-2-1 lights. */
function startCountdown() {
  ensureAudio(audio);
  resetWorld(world, selectedCar);
  screen = SCREEN_COUNTDOWN;
  countdownLeft = COUNTDOWN_SECONDS;
  countdownTimer = 0;
  lastBeep = -1;
}

/** Keep the screen-reader status line in step with the race. */
function announceStatus() {
  if (!statusEl) return;
  const player = playerCar(world);
  let text = 'Ember Ridge Grand Prix. ';
  if (screen === SCREEN_TITLE) text += `Title screen. Car ${CAR_DEFS[selectedCar].name} selected. Press Enter to race.`;
  else if (screen === SCREEN_COUNTDOWN) text += `Starting in ${Math.max(0, Math.ceil(countdownLeft))}.`;
  else if (screen === SCREEN_PLAY) text += `Lap ${player.lap} of 3, position ${player.place} of 4, speed ${formatSpeed(player.speed)} kilometres per hour.`;
  else if (screen === SCREEN_PAUSE) text += 'Paused.';
  else if (screen === SCREEN_RESULTS) text += `Race complete. You finished ${player.place} of 4.`;
  if (statusEl.textContent !== text) statusEl.textContent = text;
}
