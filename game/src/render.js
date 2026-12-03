// Ember Ridge Grand Prix — everything the player sees.
//
// One canvas, north-up camera following the player's car: grass with seeded
// patches, the asphalt ribbon with edge lines and a dashed centre, the
// chequered start line, boost pads, tyre stacks, trees and grandstands, the
// four cars with skid marks and sparks, then the HUD — lap, speed, race
// time, best lap, position and a minimap — and the title, countdown, pause
// and results screens. The HUD is drawn on the canvas so the screenshots
// carry it.

import { VIEW_WIDTH, VIEW_HEIGHT, LAP_COUNT, TRACK_HALF_WIDTH, CAR_DEFS } from './config.js';
import { formatTime, formatSpeed, playerCar } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_RESULTS = 'results';

// Ordinal words for the position readout: 1st, 2nd, 3rd, 4th.
const ORDINALS = ['1st', '2nd', '3rd', '4th'];

/** The renderer's scratch state: camera position and the title animation. */
export function createRenderer() {
  return { camX: 0, camY: 0, titleTime: 0, flash: 0 };
}

/** Draw a rounded rectangle path, used for cars and panels. */
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draw the chequered start/finish band across the road. */
function drawStartLine(ctx, track) {
  const s = track.samples[track.startIndex];
  const half = TRACK_HALF_WIDTH;
  const cols = 8;
  const rows = 3;
  const cellW = (half * 2) / cols;
  const cellH = 26 / rows;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f5f5f5' : '#151515';
      ctx.fillRect(-half + c * cellW, -13 + r * cellH, cellW + 0.5, cellH + 0.5);
    }
  }
  ctx.restore();
}

/** Draw one car: body, nose, cabin, number roundel and boost flames. */
function drawCar(ctx, car, time) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, -17 + 3, -8 + 4, 36, 18, 6);
  ctx.fill();
  // Body with a darker outline and a lighter nose stripe.
  ctx.fillStyle = car.dark;
  roundRect(ctx, -18, -10, 38, 20, 7);
  ctx.fill();
  ctx.fillStyle = car.color;
  roundRect(ctx, -17, -9, 36, 18, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(8, -9, 9, 18);
  // Cabin and rear wing.
  ctx.fillStyle = '#1c2733';
  roundRect(ctx, -4, -6, 12, 12, 3);
  ctx.fill();
  ctx.fillStyle = car.dark;
  ctx.fillRect(-19, -11, 4, 22);
  // Steering hint: front wheels angle with the steering input.
  ctx.fillStyle = '#101418';
  ctx.save();
  ctx.translate(11, -9);
  ctx.rotate(car.steerVisual * 0.35);
  ctx.fillRect(-4, -2, 8, 4);
  ctx.restore();
  ctx.save();
  ctx.translate(11, 9);
  ctx.rotate(car.steerVisual * 0.35);
  ctx.fillRect(-4, -2, 8, 4);
  ctx.restore();
  // Number roundel on the roof.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(2, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#151515';
  ctx.font = 'bold 8px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.place), 2, 0.5);
  // Boost flames.
  if (car.boosting > 0) {
    const flicker = 10 + Math.sin(time * 40) * 5;
    ctx.fillStyle = '#4de3ff';
    ctx.beginPath();
    ctx.moveTo(-19, -6);
    ctx.lineTo(-19 - flicker - 8, 0);
    ctx.lineTo(-19, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffb13d';
    ctx.beginPath();
    ctx.moveTo(-19, -4);
    ctx.lineTo(-19 - flicker, 0);
    ctx.lineTo(-19, 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** The minimap: the track loop, the four cars and the start line. */
function drawMinimap(ctx, world) {
  const track = world.track;
  const x0 = VIEW_WIDTH - 236;
  const y0 = 16;
  const w = 220;
  const h = 150;
  const scale = Math.min((w - 16) / 2200, (h - 16) / 1500);
  ctx.save();
  ctx.fillStyle = 'rgba(10,16,22,0.72)';
  roundRect(ctx, x0, y0, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.translate(x0 + 8, y0 + 8);
  ctx.scale(scale, scale);
  ctx.beginPath();
  track.samples.forEach((s, i) => {
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  });
  ctx.closePath();
  ctx.strokeStyle = '#9aa5ad';
  ctx.lineWidth = 9 / scale;
  ctx.lineJoin = 'round';
  ctx.stroke();
  const s = track.samples[track.startIndex];
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(s.x - 8, s.y - 8, 16, 16);
  for (const car of world.cars) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(car.x, car.y, car.isPlayer ? 16 : 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0c0f12';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();
}

/** The race HUD: lap, speed, times, position and boost meter. */
function drawHud(ctx, world, screen) {
  const player = playerCar(world);
  const lapText = player.finished ? `LAP ${LAP_COUNT}/${LAP_COUNT}` : `LAP ${player.lap}/${LAP_COUNT}`;
  // Top-left: lap and position, big enough to read at a glance.
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(10,16,22,0.72)';
  roundRect(ctx, 16, 16, 210, 92, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(lapText, 32, 56);
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = player.place === 1 ? '#ffd76a' : '#ffffff';
  ctx.fillText(`POS ${ORDINALS[player.place - 1]} / 4`, 32, 90);
  // Top-centre: speed, the biggest number on the screen.
  ctx.fillStyle = 'rgba(10,16,22,0.72)';
  roundRect(ctx, VIEW_WIDTH / 2 - 110, 16, 220, 92, 12);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = player.boosting > 0 ? '#4de3ff' : '#ffffff';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText(String(formatSpeed(player.speed)), VIEW_WIDTH / 2, 64);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#c8d2d8';
  ctx.fillText('km/h', VIEW_WIDTH / 2, 92);
  // Times under the speed.
  ctx.font = 'bold 16px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`TIME ${formatTime(world.raceTime)}`, VIEW_WIDTH / 2, 132);
  ctx.fillStyle = '#9fb4c0';
  ctx.fillText(`BEST ${formatTime(player.bestLap)}`, VIEW_WIDTH / 2, 154);
  // Boost meter under the lap panel.
  if (player.boosting > 0 || player.boostCooldown > 0) {
    const frac = player.boosting > 0 ? 1 : 1 - player.boostCooldown / 4;
    ctx.fillStyle = 'rgba(10,16,22,0.72)';
    roundRect(ctx, 16, 116, 210, 22, 8);
    ctx.fill();
    ctx.fillStyle = '#4de3ff';
    roundRect(ctx, 20, 120, 202 * Math.max(0, Math.min(1, frac)), 14, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(player.boosting > 0 ? 'BOOST!' : 'BOOST CHARGING', 28, 131);
  }
  // Bottom hint bar.
  ctx.fillStyle = 'rgba(10,16,22,0.55)';
  roundRect(ctx, 16, VIEW_HEIGHT - 36, 470, 24, 8);
  ctx.fill();
  ctx.fillStyle = '#dfe7ec';
  ctx.font = '14px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD / Arrows drive · Mouse steers · P pause · R restart · M sound', 28, VIEW_HEIGHT - 19);
  ctx.restore();
  drawMinimap(ctx, world);
  if (screen === SCREEN_COUNTDOWN) return;
  // Off-track warning.
  if (player.offTrack && !player.finished) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillStyle = '#ffb13d';
    ctx.fillText('OFF TRACK — SLOW!', VIEW_WIDTH / 2, VIEW_HEIGHT - 60);
    ctx.restore();
  }
}

/** The title screen: name, track, car picker and controls. */
function drawTitle(ctx, world, renderer, selectedCar) {
  const pulse = 0.75 + Math.sin(renderer.titleTime * 3) * 0.25;
  ctx.save();
  ctx.fillStyle = 'rgba(8,12,16,0.62)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('EMBER RIDGE', VIEW_WIDTH / 2, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('GRAND PRIX', VIEW_WIDTH / 2, 222);
  ctx.fillStyle = '#9fb4c0';
  ctx.font = '20px sans-serif';
  ctx.fillText('3 laps around the Cinder Loop · 4 cars · beat your best lap', VIEW_WIDTH / 2, 262);
  // Car picker: three cards, keys 1-3 or click.
  CAR_DEFS.forEach((def, i) => {
    const x = VIEW_WIDTH / 2 - 330 + i * 230;
    const y = 310;
    const selected = i === selectedCar;
    ctx.fillStyle = selected ? 'rgba(255,215,106,0.22)' : 'rgba(255,255,255,0.08)';
    roundRect(ctx, x, y, 210, 150, 14);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffd76a' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = selected ? 3 : 1;
    ctx.stroke();
    // A top-down car drawn on the card.
    ctx.save();
    ctx.translate(x + 105, y + 58);
    ctx.rotate(0);
    ctx.fillStyle = def.dark;
    roundRect(ctx, -42, -20, 84, 40, 10);
    ctx.fill();
    ctx.fillStyle = def.color;
    roundRect(ctx, -40, -18, 80, 36, 9);
    ctx.fill();
    ctx.fillStyle = '#1c2733';
    roundRect(ctx, -8, -13, 26, 26, 5);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(`${i + 1}. ${def.name}`, x + 105, y + 112);
    ctx.fillStyle = '#c8d2d8';
    ctx.font = '13px sans-serif';
    ctx.fillText(def.label, x + 105, y + 134);
  });
  ctx.fillStyle = `rgba(255,255,255,${pulse})`;
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('Press ENTER or click to race', VIEW_WIDTH / 2, 530);
  ctx.fillStyle = '#9fb4c0';
  ctx.font = '16px sans-serif';
  ctx.fillText('WASD / Arrows to drive · Mouse steers, hold click to accelerate · P pause · R restart · M mute', VIEW_WIDTH / 2, 566);
  ctx.fillText('Boost pads glow cyan — hit them flat out. Grass is slow, walls scrape.', VIEW_WIDTH / 2, 592);
  ctx.restore();
}

/** The 3-2-1-GO lights over the track. */
function drawCountdown(ctx, count) {
  ctx.save();
  ctx.textAlign = 'center';
  const labels = ['3', '2', '1', 'GO!'];
  const label = labels[Math.max(0, Math.min(3, count))];
  ctx.fillStyle = 'rgba(10,16,22,0.72)';
  roundRect(ctx, VIEW_WIDTH / 2 - 90, 120, 180, 110, 16);
  ctx.fill();
  ctx.fillStyle = label === 'GO!' ? '#7dff5e' : '#ff5a4e';
  ctx.font = 'bold 72px sans-serif';
  ctx.fillText(label, VIEW_WIDTH / 2, 200);
  ctx.restore();
}

/** The results table after the race: places, times and best laps. */
function drawResults(ctx, world) {
  const order = [...world.cars].sort((a, b) => (a.finishTime ?? Infinity) - (b.finishTime ?? Infinity));
  ctx.save();
  ctx.fillStyle = 'rgba(8,12,16,0.86)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText('RACE COMPLETE', VIEW_WIDTH / 2, 110);
  const player = playerCar(world);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(
    player.place === 1 ? 'You win the Ember Ridge Grand Prix!' : `You finished ${ORDINALS[player.place - 1]} — best lap ${formatTime(player.bestLap)}`,
    VIEW_WIDTH / 2, 152,
  );
  // Table.
  const x0 = VIEW_WIDTH / 2 - 300;
  ctx.textAlign = 'left';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#9fb4c0';
  ctx.fillText('PLACE', x0, 210);
  ctx.fillText('DRIVER', x0 + 110, 210);
  ctx.fillText('TIME', x0 + 300, 210);
  ctx.fillText('BEST LAP', x0 + 440, 210);
  order.forEach((car, i) => {
    const y = 250 + i * 46;
    ctx.fillStyle = car.isPlayer ? 'rgba(255,215,106,0.18)' : 'rgba(255,255,255,0.05)';
    roundRect(ctx, x0 - 16, y - 28, 632, 40, 8);
    ctx.fill();
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(x0 + 14, y - 8, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(`${i + 1}`, x0 + 4, y);
    ctx.fillText(car.name, x0 + 110, y);
    ctx.fillText(formatTime(car.finishTime), x0 + 300, y);
    ctx.fillText(formatTime(car.bestLap), x0 + 440, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Press R or ENTER to race again', VIEW_WIDTH / 2, 480);
  ctx.restore();
}

/** Draw the whole frame for the current screen. */
export function render(ctx, world, screen, renderer, selectedCar, countdownStep, dt) {
  renderer.titleTime += dt;
  const player = playerCar(world);
  // Camera: follow the player, clamped to the world.
  const targetX = Math.max(VIEW_WIDTH / 2 - 160, Math.min(2200 - VIEW_WIDTH / 2 + 160, player.x));
  const targetY = Math.max(VIEW_HEIGHT / 2 - 120, Math.min(1500 - VIEW_HEIGHT / 2 + 120, player.y));
  renderer.camX += (targetX - renderer.camX) * Math.min(1, dt * 6);
  renderer.camY += (targetY - renderer.camY) * Math.min(1, dt * 6);
  const camX = screen === SCREEN_TITLE ? 950 : renderer.camX;
  const camY = screen === SCREEN_TITLE ? 700 : renderer.camY;
  const scale = 1.0;
  ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.save();
  ctx.translate(VIEW_WIDTH / 2, VIEW_HEIGHT / 2);
  ctx.scale(scale, scale);
  ctx.translate(-camX, -camY);
  // Grass with seeded mow stripes.
  ctx.fillStyle = '#3d7a37';
  ctx.fillRect(camX - VIEW_WIDTH, camY - VIEW_HEIGHT, VIEW_WIDTH * 2, VIEW_HEIGHT * 2);
  ctx.fillStyle = '#37702f';
  for (let i = 0; i < 12; i += 1) {
    ctx.fillRect(camX - VIEW_WIDTH, camY - VIEW_HEIGHT + i * 160, VIEW_WIDTH * 2, 80);
  }
  const track = world.track;
  // Asphalt: wide dark stroke, then edge lines and a dashed centre.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  track.samples.forEach((s, i) => {
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  });
  ctx.closePath();
  ctx.strokeStyle = '#33383e';
  ctx.lineWidth = TRACK_HALF_WIDTH * 2;
  ctx.stroke();
  ctx.strokeStyle = '#454b52';
  ctx.lineWidth = TRACK_HALF_WIDTH * 2 - 14;
  ctx.stroke();
  ctx.strokeStyle = '#f5f5f5';
  ctx.lineWidth = 3;
  ctx.beginPath();
  track.samples.forEach((s, i) => {
    const lx = s.x + s.nx * (TRACK_HALF_WIDTH - 6);
    const ly = s.y + s.ny * (TRACK_HALF_WIDTH - 6);
    if (i === 0) ctx.moveTo(lx, ly);
    else ctx.lineTo(lx, ly);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  track.samples.forEach((s, i) => {
    const rx = s.x - s.nx * (TRACK_HALF_WIDTH - 6);
    const ry = s.y - s.ny * (TRACK_HALF_WIDTH - 6);
    if (i === 0) ctx.moveTo(rx, ry);
    else ctx.lineTo(rx, ry);
  });
  ctx.closePath();
  ctx.stroke();
  // Dashed centre line.
  ctx.strokeStyle = 'rgba(245,245,245,0.5)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 30]);
  ctx.beginPath();
  track.samples.forEach((s, i) => {
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
  // Boost pads: cyan chevrons across the road.
  for (const pad of track.boostPads) {
    const s = track.samples[pad];
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.fillStyle = 'rgba(77,227,255,0.85)';
    for (let k = -1; k <= 1; k += 1) {
      ctx.beginPath();
      ctx.moveTo(-14 + k * 14, -TRACK_HALF_WIDTH + 14);
      ctx.lineTo(-2 + k * 14, -TRACK_HALF_WIDTH + 14);
      ctx.lineTo(10 + k * 14, 0);
      ctx.lineTo(-2 + k * 14, TRACK_HALF_WIDTH - 14);
      ctx.lineTo(-14 + k * 14, TRACK_HALF_WIDTH - 14);
      ctx.lineTo(-2 + k * 14, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  drawStartLine(ctx, track);
  // Trees, tyre stacks and grandstands.
  for (const tree of track.trees) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.arc(tree.x + 3, tree.y + 4, tree.size * 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = tree.shade > 0.5 ? '#2c6b26' : '#3f9140';
    ctx.beginPath();
    ctx.arc(tree.x, tree.y, tree.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#57a854';
    ctx.beginPath();
    ctx.arc(tree.x - 4, tree.y - 4, tree.size * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const stack of track.tyreStacks) {
    ctx.fillStyle = '#181c20';
    ctx.beginPath();
    ctx.arc(stack.x, stack.y, stack.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c333a';
    ctx.beginPath();
    ctx.arc(stack.x, stack.y, stack.size * 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5a4e';
    ctx.beginPath();
    ctx.arc(stack.x, stack.y, stack.size * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const stand of track.stands) {
    ctx.save();
    ctx.translate(stand.x, stand.y);
    ctx.rotate(stand.angle);
    ctx.fillStyle = '#5d6b78';
    ctx.fillRect(-stand.length / 2, -22, stand.length, 44);
    ctx.fillStyle = '#7c8a96';
    for (let r = 0; r < 3; r += 1) {
      ctx.fillRect(-stand.length / 2 + 6, -18 + r * 13, stand.length - 12, 8);
    }
    // A sprinkle of spectators.
    const colors = ['#ffcf3d', '#ff5a4e', '#3ec6ff', '#7dff5e', '#ffffff'];
    for (let i = 0; i < 26; i += 1) {
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(-stand.length / 2 + 12 + i * 12, -16 + (i % 3) * 13, 6, 6);
    }
    ctx.restore();
  }
  // Skid marks, then sparks, then the cars (player last, on top).
  ctx.strokeStyle = 'rgba(20,20,20,0.45)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const mark of world.skidMarks) {
    ctx.globalAlpha = Math.min(1, mark.life);
    ctx.beginPath();
    ctx.moveTo(mark.x - Math.cos(mark.angle) * 14, mark.y - Math.sin(mark.angle) * 14);
    ctx.lineTo(mark.x + Math.cos(mark.angle) * 14, mark.y + Math.sin(mark.angle) * 14);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life * 1.6);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  const drawOrder = [...world.cars].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
  for (const car of drawOrder) drawCar(ctx, car, renderer.titleTime);
  ctx.restore();
  // Screen-space overlays.
  if (screen === SCREEN_TITLE) {
    drawTitle(ctx, world, renderer, selectedCar);
  } else if (screen === SCREEN_COUNTDOWN) {
    drawHud(ctx, world, screen);
    drawCountdown(ctx, countdownStep);
  } else if (screen === SCREEN_PLAY) {
    drawHud(ctx, world, screen);
  } else if (screen === SCREEN_PAUSE) {
    drawHud(ctx, world, screen);
    ctx.save();
    ctx.fillStyle = 'rgba(8,12,16,0.6)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 52px sans-serif';
    ctx.fillText('PAUSED', VIEW_WIDTH / 2, 340);
    ctx.font = '22px sans-serif';
    ctx.fillStyle = '#c8d2d8';
    ctx.fillText('P to resume · R to restart', VIEW_WIDTH / 2, 386);
    ctx.restore();
  } else if (screen === SCREEN_RESULTS) {
    drawResults(ctx, world);
  }
}
