// world.js — the match state: teams, players, ball, score, clock.
// One job: build a fresh match and run kickoffs, goals and full time.
import { CONFIG, TEAMS, FORMATION, PLAYER_NAMES } from './config.js';
import { mulberry32 } from './random.js';

export function makePlayer(teamId, index, x, y) {
  return {
    team: teamId,
    index,
    name: PLAYER_NAMES[teamId][index],
    role: FORMATION[index].role,
    x,
    y,
    vx: 0,
    vy: 0,
    faceX: TEAMS[teamId].attackDir,
    faceY: 0,
    stamina: CONFIG.staminaMax,
    sprinting: false,
    hasBall: false,
    tackleAt: -10, // last steal attempt (match seconds)
    kickCooldownUntil: 0,
    diveVx: 0,
    diveVy: 0,
    diveUntil: 0,
  };
}

// Where a formation spot lands on the pitch for a team.
export function formationSpot(teamId, index, ballX = null) {
  const p = CONFIG.pitch;
  const spot = FORMATION[index];
  const dir = TEAMS[teamId].attackDir;
  // x is measured from the team's own goal line.
  const fx = dir === 1 ? spot.x : 1 - spot.x;
  let x = p.x + fx * p.w;
  const y = p.y + spot.y * p.h;
  // Midfielders and strikers drift toward the ball's lane a little.
  if (ballX !== null && spot.role !== 'keeper') {
    const ballFx = (ballX - p.x) / p.w;
    const pull = (ballFx - fx) * 0.22;
    x += pull * p.w * 0.4;
  }
  return { x, y };
}

export function createMatch(seed = 20261207) {
  const rand = mulberry32(seed);
  const p = CONFIG.pitch;
  const players = [];
  for (const teamId of ['home', 'away']) {
    for (let i = 0; i < 5; i++) {
      const spot = formationSpot(teamId, i);
      players.push(makePlayer(teamId, i, spot.x, spot.y));
    }
  }
  const match = {
    seed,
    rand,
    players,
    ball: {
      x: p.x + p.w / 2,
      y: p.y + p.h / 2,
      vx: 0,
      vy: 0,
      z: 0, // shot height: the ball "rises" visually when struck hard
      vz: 0,
      owner: null, // the player dribbling it, or null when loose
      lastTouch: null,
      looseUntil: 0,
    },
    score: { home: 0, away: 0 },
    shots: { home: 0, away: 0 },
    stats: { saves: 0, blocks: 0 }, // keeper saves and outfield blocks of fast balls
    clock: CONFIG.matchSeconds, // seconds remaining
    time: 0, // seconds elapsed (drives cooldowns and animations)
    protectUntil: 0, // no tackles before this match time (after kickoffs)
    phase: 'title', // title | countdown | play | goal | fulltime
    phaseT: 0, // seconds spent in this phase
    countdown: CONFIG.countdownSeconds,
    kickoffTeam: 'home',
    goalScorer: null,
    goalTeam: null,
    crowdExcite: 0.25, // 0 calm .. 1 roaring
    confetti: [],
    message: null,
    messageT: 0,
    paused: false,
    winner: null,
  };
  return match;
}

// Reset everyone to kickoff spots; the named team takes the kickoff.
export function kickoff(match, teamId) {
  const p = CONFIG.pitch;
  match.kickoffTeam = teamId;
  for (const pl of match.players) {
    const spot = formationSpot(pl.team, pl.index);
    pl.x = spot.x;
    pl.y = spot.y;
    pl.vx = 0;
    pl.vy = 0;
    pl.faceX = TEAMS[pl.team].attackDir;
    pl.faceY = 0;
    pl.hasBall = false;
    pl.stamina = CONFIG.staminaMax;
    pl.diveUntil = 0;
  }
  // The kickoff striker starts on the ball at the centre spot.
  const taker = match.players.find((pl) => pl.team === teamId && pl.role === 'striker');
  taker.x = p.x + p.w / 2 - TEAMS[teamId].attackDir * 24;
  taker.y = p.y + p.h / 2;
  match.ball.x = p.x + p.w / 2;
  match.ball.y = p.y + p.h / 2;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.z = 0;
  match.ball.vz = 0;
  match.ball.owner = taker;
  match.ball.lastTouch = taker;
  match.ball.looseUntil = 0;
  taker.hasBall = true;
  // Kickoff protection: nobody can be tackled for a beat after the
  // restart, so a kickoff is not stolen before anyone has touched it.
  // kickoff() runs before the countdown, so the window covers the
  // countdown plus 1.6s of open play.
  match.protectUntil = match.time + CONFIG.countdownSeconds + 1.6;
  match.confetti = [];
  match.goalScorer = null;
  match.goalTeam = null;
}

export function setPhase(match, phase) {
  match.phase = phase;
  match.phaseT = 0;
  if (phase === 'countdown') match.countdown = CONFIG.countdownSeconds;
}

// A goal was scored by `teamId` (the team that attacked that goal).
export function registerGoal(match, teamId, scorer) {
  match.score[teamId] += 1;
  match.goalTeam = teamId;
  match.goalScorer = scorer;
  match.crowdExcite = 1;
  match.ball.owner = null;
  match.ball.vx = 0;
  match.ball.vy = 0;
  // Confetti bursts from the goal that was just scored.
  const goalX = TEAMS[teamId].attackDir === 1
    ? CONFIG.pitch.x + CONFIG.pitch.w
    : CONFIG.pitch.x;
  const goalY = CONFIG.pitch.y + CONFIG.pitch.h / 2;
  const colors = ['#f5c542', '#ffffff', TEAMS[teamId].kit, '#7ec8ff', '#ff8a5c'];
  for (let i = 0; i < 130; i++) {
    const a = match.rand() * Math.PI * 2;
    const sp = 60 + match.rand() * 260;
    match.confetti.push({
      x: goalX,
      y: goalY,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 80,
      life: 1.4 + match.rand() * 1.2,
      age: 0,
      color: colors[i % colors.length],
      size: 3 + match.rand() * 4,
      spin: match.rand() * 6 - 3,
    });
  }
  setPhase(match, 'goal');
}

export function goalMouth(teamId) {
  // The goal `teamId` attacks: its mouth on the pitch edge.
  const p = CONFIG.pitch;
  const x = TEAMS[teamId].attackDir === 1 ? p.x + p.w : p.x;
  return {
    x,
    yTop: p.y + p.h / 2 - CONFIG.goalMouth / 2,
    yBottom: p.y + p.h / 2 + CONFIG.goalMouth / 2,
  };
}
