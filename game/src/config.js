// config.js — every tunable number of Striker's Crown lives here.
// One job: constants. No logic, no imports.
export const CONFIG = {
  // Canvas (logical pixels). The page scales it to fit the window.
  viewWidth: 960,
  viewHeight: 640,

  // HUD strip at the top, pitch below it.
  hudHeight: 56,

  // Pitch rectangle (inside the canvas).
  pitch: { x: 28, y: 68, w: 904, h: 540 },
  goalDepth: 26,
  goalMouth: 150,

  // Match length in seconds.
  matchSeconds: 120,
  goalCelebrateSeconds: 3.0,
  countdownSeconds: 3,

  // Players.
  playerRadius: 17,
  ballRadius: 10,
  walkSpeed: 168,
  sprintSpeed: 238,
  dribbleSpeedFactor: 0.82, // dribbling the ball is slower than running free
  staminaMax: 100,
  staminaDrain: 34, // per second while sprinting
  staminaRegen: 20, // per second while not sprinting
  tiredSpeedFactor: 0.72, // below 25 stamina you slow down
  controlRadius: 20, // how close a player must be to take the ball
  tackleCooldown: 0.9, // seconds between steal attempts on one carrier

  // Ball.
  ballFriction: 1.05, // exponential damping per second
  ballMaxSpeed: 950,
  passSpeed: 430,
  shootMinSpeed: 540,
  shootMaxSpeed: 860,
  shootChargeSeconds: 0.9,
  dribbleOffset: 16, // ball sits this far ahead of its carrier

  // AI.
  aiShootRange: 260,
  aiPassWhenPressed: 0.5, // chance to pass instead of forcing a dribble
  gkReaction: 0.22, // seconds a keeper waits before diving at a shot
  gkDiveSpeed: 380,
  pressRadius: 220, // opponents inside this of the carrier press

  // Crowd.
  crowdCount: 150,
};

// The two teams. Original names, original kits.
export const TEAMS = {
  home: {
    id: 'home',
    name: "Crown FC",
    short: 'CRO',
    kit: '#f5c542', // gold shirts
    kitTrim: '#1d2a4a', // navy trim
    keeperKit: '#2f9e44', // keepers wear their own colour
    shorts: '#1d2a4a',
    socks: '#f5c542',
    attackDir: 1, // attacks the right-hand goal
    crowdColor: '#f5c542',
  },
  away: {
    id: 'away',
    name: 'Ember Rovers',
    short: 'EMB',
    kit: '#d8402e', // ember red shirts
    kitTrim: '#f2ede4',
    keeperKit: '#f08c00', // keepers wear their own colour
    shorts: '#f2ede4',
    socks: '#d8402e',
    attackDir: -1, // attacks the left-hand goal
    crowdColor: '#d8402e',
  },
};

// 5-a-side formations: [goalkeeper, defender, midfielder, winger, striker]
// Spots are fractions of the pitch, from the team's own goal (0) to the
// opponent's goal (1); y is a fraction of pitch height (0 top, 1 bottom).
export const FORMATION = [
  { x: 0.05, y: 0.50, role: 'keeper' },
  { x: 0.26, y: 0.24, role: 'defender' },
  { x: 0.30, y: 0.76, role: 'defender' },
  { x: 0.55, y: 0.50, role: 'midfield' },
  { x: 0.72, y: 0.50, role: 'striker' },
];

export const PLAYER_NAMES = {
  home: ['Ari', 'Bima', 'Citra', 'Dewi', 'Eko'],
  away: ['Fajar', 'Gita', 'Hana', 'Ivan', 'Joko'],
};
