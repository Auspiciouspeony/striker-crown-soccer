// shots.js — deterministic screenshot scenes for the entry's pictures.
// One job: pose the game for a named shot, so a screenshot is a real
// render of the game's own code, frozen at a readable moment.
// ?shot=start  kickoff, both teams in formation, countdown showing
// ?shot=play   mid-match: Eko's rising shot flying at the Ember goal,
//              the keeper diving across, defenders closing in
// ?shot=goal   the ball crossing the line, GOAL! banner, confetti, crowd up
// ?shot=end    full time, Crown FC 2–1 up, results card on screen
import { CONFIG, TEAMS } from './config.js';
import { createMatch, kickoff, registerGoal, setPhase } from './world.js';
import { commentaryForFullTime, commentaryForGoal, commentaryForKickoff, commentaryForShot } from './commentary.js';

function placeForScene(match, positions) {
  const p = CONFIG.pitch;
  for (const pl of match.players) {
    const pos = positions[pl.team][pl.index];
    // Positions are fractions of the pitch: convert them to pixels.
    pl.x = p.x + pos[0] * p.w;
    pl.y = p.y + pos[1] * p.h;
    pl.faceX = TEAMS[pl.team].attackDir;
    pl.faceY = pos[2] || 0;
    pl.hasBall = false;
  }
  match.ball.owner = null;
}

// Positions are [x fraction of pitch, y fraction of pitch, faceY].
function scenePositions(kind) {
  if (kind === 'play') {
    // The cover shot: Eko has just released a rising shot at the Ember
    // goal — the ball is in the air with a trail, the keeper is diving
    // across its line, two defenders are closing, Crown stream forward.
    return {
      home: [
        [0.06, 0.50, 0],
        [0.30, 0.22, 0],
        [0.34, 0.78, 0],
        [0.68, 0.66, 0],
        [0.78, 0.40, 0],
      ],
      away: [
        [0.91, 0.47, 0],
        [0.86, 0.28, 0],
        [0.88, 0.64, 0],
        [0.68, 0.22, 0],
        [0.60, 0.55, 0],
      ],
    };
  }
  if (kind === 'goal') {
    return {
      home: [
        [0.06, 0.50, 0],
        [0.42, 0.30, 0],
        [0.46, 0.72, 0],
        [0.70, 0.34, 0],
        [0.86, 0.47, 0],
      ],
      away: [
        [0.95, 0.62, 0],
        [0.78, 0.60, 0],
        [0.84, 0.28, 0],
        [0.60, 0.52, 0],
        [0.55, 0.82, 0],
      ],
    };
  }
  return null;
}

export function stageShot(match, shot, seed) {
  const p = CONFIG.pitch;
  const fx = (f) => p.x + f * p.w;
  const fy = (f) => p.y + f * p.h;

  if (shot === 'start') {
    kickoff(match, 'home');
    setPhase(match, 'countdown');
    match.countdown = 3;
    match.clock = CONFIG.matchSeconds;
    match.possession = { home: 0, away: 0 }; // nobody has held the ball yet: 50–50
    commentaryForKickoff(match, 'home');
    return match;
  }

  if (shot === 'play') {
    const positions = scenePositions('play');
    placeForScene(match, positions);
    // The shot itself: loose, rising, flying at the right-hand goal with
    // a trail, so the ball reads at speed in a still picture.
    match.ball.x = fx(0.88);
    match.ball.y = fy(0.44);
    match.ball.vx = 720;
    match.ball.vy = -30;
    match.ball.z = 34;
    match.ball.vz = 40;
    match.ball.shotStamp = 1;
    match.ball.shotSpeed = 720;
    match.score = { home: 1, away: 0 };
    match.shots = { home: 4, away: 2 };
    match.clock = 74;
    match.crowdExcite = 0.9;
    match.possession = { home: 32, away: 26 }; // Crown edging the ball, 55–45
    setPhase(match, 'play');
    // The ticker names the shooter, so the cover shot says who is shooting.
    const eko = match.players.find((pl) => pl.name === 'Eko');
    commentaryForShot(match, eko);
    return match;
  }

  if (shot === 'goal') {
    const positions = scenePositions('goal');
    placeForScene(match, positions);
    const striker = match.players.find((pl) => pl.team === 'home' && pl.role === 'striker');
    match.ball.x = fx(1.005); // deep in the net, past the line
    match.ball.y = fy(0.47);
    match.ball.vx = 320;
    match.ball.vy = -20;
    match.ball.z = 26;
    match.ball.vz = 40;
    match.score = { home: 1, away: 1 };
    match.shots = { home: 6, away: 3 };
    match.clock = 41;
    match.possession = { home: 20, away: 18 };
    registerGoal(match, 'home', striker);
    commentaryForGoal(match, striker, 'home');
    // Keep the banner up: the goal phase just started.
    match.phaseT = 0.6;
    return match;
  }

  if (shot === 'end') {
    const positions = scenePositions('play');
    placeForScene(match, positions);
    match.ball.x = fx(0.5);
    match.ball.y = fy(0.5);
    match.score = { home: 2, away: 1 };
    match.shots = { home: 9, away: 5 };
    match.stats = { saves: 4, blocks: 2 }; // a real 9-5 match has stops, not zeroes
    match.clock = 0;
    match.winner = 'home';
    match.crowdExcite = 0.8;
    match.possession = { home: 58, away: 42 };
    // The goals behind the 2–1: Eko twice, Joko once — the card's
    // Man of the Match reads them, so Eko takes it with 2 goals.
    const eko = match.players.find((pl) => pl.name === 'Eko');
    const joko = match.players.find((pl) => pl.name === 'Joko');
    match.goals = [
      { team: 'home', scorer: eko },
      { team: 'away', scorer: joko },
      { team: 'home', scorer: eko },
    ];
    setPhase(match, 'fulltime');
    commentaryForFullTime(match);
    return match;
  }

  return null; // unknown shot: the caller falls back to normal play
}

export function parseShot() {
  const q = new URLSearchParams(window.location.search);
  const shot = q.get('shot');
  if (!shot) return null;
  const seed = Number.parseInt(q.get('seed') || '1', 10) || 1;
  return { shot, seed };
}

// Build a fresh match already posed for the shot (used by the page boot).
export function matchForShot(shot, seed) {
  const match = createMatch(seed);
  return stageShot(match, shot, seed) ? match : createMatch(seed);
}
