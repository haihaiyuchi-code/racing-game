// Ember Ridge Grand Prix — central tuning numbers.
//
// One file holds every number a designer would tweak: the world size, the
// track shape, the three cars, the race length and the feel of the driving.
// Nothing here knows about the canvas or the keyboard; world.js reads these
// values and turns them into motion.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

// The world is bigger than one screen; the camera follows the player's car.
export const WORLD_WIDTH = 2200;
export const WORLD_HEIGHT = 1500;

// How many laps make a race, and how many cars share the grid.
export const LAP_COUNT = 3;
export const RACER_COUNT = 4;

// Fixed step the simulation advances in, so replays and screenshots are
// deterministic for a given seed.
export const STEP = 1 / 60;

// Half the drivable width of the asphalt, in world pixels.
export const TRACK_HALF_WIDTH = 64;

// The Cinder Loop, drawn as control points the track spline passes through.
// The shape is a rounded loop with a tight eastern hairpin and a long
// northern straight: one place to build speed, then a corner that punishes
// late braking. The legs of the loop stay well apart (over 250 px) so the
// road never overlaps itself and a car's nearest point on the centreline is
// always on the leg it is actually driving. The start/finish straight is
// the northern edge.
export const TRACK_CONTROL_POINTS = [
  [320, 560], [650, 330], [1150, 300], [1600, 360], [1900, 620],
  [1840, 980], [1520, 1240], [1050, 1300], [600, 1240], [330, 980], [300, 700],
];

// Boost pads sit on the racing line: cyan chevron strips that add speed.
// Each entry is a distance along the track centreline, in world pixels.
export const BOOST_PAD_DISTANCES = [620, 2350, 4100];

// The three cars the player can pick on the title screen. Each trades top
// speed against grip against acceleration, so the same track plays
// differently in each of them.
export const CAR_DEFS = [
  {
    id: 'comet',
    name: 'Comet S',
    label: 'Balanced all-rounder',
    color: '#ffcf3d',
    dark: '#c78d00',
    topSpeed: 420,
    accel: 330,
    grip: 7.5,
    steer: 2.9,
  },
  {
    id: 'falcon',
    name: 'Falcon GT',
    label: 'Fastest, slides a lot',
    color: '#ff5a4e',
    dark: '#a11f16',
    topSpeed: 480,
    accel: 300,
    grip: 5.2,
    steer: 2.6,
  },
  {
    id: 'badger',
    name: 'Badger R',
    label: 'Grips hard, slower top speed',
    color: '#3ec6ff',
    dark: '#0e6ea8',
    topSpeed: 380,
    accel: 380,
    grip: 10.5,
    steer: 3.3,
  },
];

// The three AI rivals: same physics, different cars and temperaments.
// skill 1.0 is a perfect line; lower values brake earlier and wobble more.
export const RIVAL_DEFS = [
  { name: 'Pip', color: '#7dff5e', dark: '#2f8f1d', car: 1, skill: 0.97, aggression: 0.9 },
  { name: 'Moss', color: '#c07bff', dark: '#6a2fb0', car: 2, skill: 0.93, aggression: 0.7 },
  { name: 'Juno', color: '#ff8ad8', dark: '#a83a7d', car: 0, skill: 0.88, aggression: 1.0 },
];

// Countdown timing and the colour of each light.
export const COUNTDOWN_SECONDS = 3;

// Speed shown to the player is the simulated speed scaled to feel like a
// real car: 420 world px/s reads as about 200 km/h.
export const SPEED_DISPLAY_SCALE = 0.48;

// Off the asphalt the car is dragged down hard and cannot reach top speed.
export const GRASS_MAX_SPEED = 160;
export const GRASS_DRAG = 1.9;

// How long a boost pad's shove lasts, and how much speed it adds.
export const BOOST_SECONDS = 1.1;
export const BOOST_ADD = 140;

// Points for the race result screen, by finishing place.
export const RESULT_POINTS = [25, 18, 15, 12];
