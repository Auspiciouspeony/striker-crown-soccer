// main.js — the game loop and the match state machine.
// One job: wire input, AI, physics and rendering together, frame by frame.
import { CONFIG, TEAMS } from './config.js';
import { createMatch, kickoff, registerGoal, setPhase } from './world.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { render } from './render.js';
import { stepAiPlayer, bestPassTarget, shootAtGoal } from './ai.js';
import {
  clamp,
  dist,
  kickBall,
  movePlayer,
  pickupCandidate,
  separatePlayers,
  stepBall,
  takeBall,
  tryTackle,
} from './physics.js';
import { matchForShot, parseShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CONFIG.viewWidth;
canvas.height = CONFIG.viewHeight;

const input = new Input(canvas);
const sounds = new SoundBank();

const shot = parseShot();
// Demo (attract) mode: both teams are AI-driven, nobody needs the keys.
// ?demo=1 is handy for balance checks and for watching a match play itself.
const demoMode = new URLSearchParams(window.location.search).get('demo') === '1';
let match = shot ? matchForShot(shot.shot, shot.seed) : createMatch(20261207);
match.charge = match.charge || 0; // human shot-charge 0..1, drawn by the HUD; a staged shot may preset it
let chargeT = 0;
let controlled = null; // the home player the human drives
let shotMode = Boolean(shot); // frozen scene: render once, no loop input

// The human always drives the home outfielder nearest the ball.
function pickControlled() {
  let best = null;
  let bestD = Infinity;
  for (const pl of match.players) {
    if (pl.team !== 'home' || pl.role === 'keeper') continue;
    const d = dist(pl.x, pl.y, match.ball.x, match.ball.y);
    if (d < bestD) {
      bestD = d;
      best = pl;
    }
  }
  return best;
}

function startMatch() {
  kickoff(match, 'home');
  match.score = { home: 0, away: 0 };
  match.shots = { home: 0, away: 0 };
  match.clock = CONFIG.matchSeconds;
  match.time = 0;
  match.winner = null;
  setPhase(match, 'countdown');
  sounds.resume();
  sounds.whistlePeep();
}

function endMatch() {
  match.clock = 0;
  match.winner =
    match.score.home > match.score.away
      ? 'home'
      : match.score.away > match.score.home
        ? 'away'
        : 'draw';
  setPhase(match, 'fulltime');
  sounds.whistleFullTime();
}

function humanShoot(pl, power) {
  const goal = {
    x: CONFIG.pitch.x + CONFIG.pitch.w,
    y: CONFIG.pitch.y + CONFIG.pitch.h / 2,
  };
  // Aim at the mouse when it is over the pitch, else straight at goal.
  let tx = goal.x;
  let ty = goal.y + (match.rand() - 0.5) * 60;
  const m = input.mouse;
  if (m.x > CONFIG.pitch.x && m.x < CONFIG.pitch.x + CONFIG.pitch.w && m.y > CONFIG.pitch.y) {
    tx = m.x;
    ty = m.y;
  }
  const speed = CONFIG.shootMinSpeed + (CONFIG.shootMaxSpeed - CONFIG.shootMinSpeed) * power;
  match.shots.home += 1;
  kickBall(match.ball, pl, tx, ty, speed, match.time);
  pl.kickCooldownUntil = match.time + 0.5;
  sounds.kick(0.4 + power * 0.6);
}

function humanPass(pl) {
  const mate = bestPassTarget(match, pl);
  if (!mate) return;
  const lead = 0.22;
  kickBall(match.ball, pl, mate.x + mate.vx * lead, mate.y + mate.vy * lead, CONFIG.passSpeed, match.time);
  pl.kickCooldownUntil = match.time + 0.4;
  sounds.kick(0.3);
}

function stepHuman(dt) {
  if (!controlled) controlled = pickControlled();
  const pl = controlled;
  const mv = input.moveVector();
  movePlayer(pl, mv.x, mv.y, dt, input.sprint);
  // Charge a shot while Space (or right mouse) is held with the ball.
  if (pl.hasBall) {
    if (input.shootHeld) {
      chargeT = Math.min(CONFIG.shootChargeSeconds, chargeT + dt);
      match.charge = chargeT / CONFIG.shootChargeSeconds;
    } else if (chargeT > 0.08) {
      humanShoot(pl, match.charge);
      chargeT = 0;
      match.charge = 0;
    }
    if (input.passPressed) {
      humanPass(pl);
      chargeT = 0;
      match.charge = 0;
    }
  } else {
    chargeT = 0;
    match.charge = 0;
    // Press the carrier when close: a tackle attempt.
    const carrier = match.ball.owner;
    if (carrier && carrier.team !== 'home') {
      if (dist(pl.x, pl.y, carrier.x, carrier.y) < CONFIG.controlRadius + 8) {
        if (tryTackle(match, pl, carrier)) sounds.kick(0.2);
      }
    }
  }
  // Re-pick when the ball changes hands far away.
  if (!pl.hasBall && match.ball.owner && match.ball.owner.team === 'home') {
    controlled = pickControlled();
  }
}

function update(dt) {
  match.time += dt;
  match.phaseT += dt;
  match.crowdExcite = Math.max(0.2, match.crowdExcite - dt * 0.12);

  // Shot mode poses a frozen scene for the screenshots: the settle
  // frames only age the crowd/confetti, nobody moves or plays, so the
  // capture matches the staged positions exactly.
  if (shotMode) return;

  if (match.phase === 'title') {
    if (input.wasPressed('enter') || input.mouse.clicked) {
      sounds.click();
      startMatch();
    }
    // Idle sway: players wait in formation, ball on the spot.
    return;
  }

  if (match.phase === 'countdown') {
    match.countdown -= dt;
    if (match.countdown <= 0) setPhase(match, 'play');
    return;
  }

  if (match.phase === 'goal') {
    // The ball settles; the crowd roars; then the other team kicks off.
    stepBall(match, dt);
    if (match.phaseT >= CONFIG.goalCelebrateSeconds) {
      const conceding = match.goalTeam === 'home' ? 'away' : 'home';
      kickoff(match, conceding);
      setPhase(match, 'countdown');
    }
    return;
  }

  if (match.phase === 'fulltime') {
    if (input.wasPressed('r')) {
      sounds.click();
      startMatch();
    }
    return;
  }

  // --- play ---
  if (match.paused) return;
  match.clock -= dt;
  if (match.clock <= 0) {
    endMatch();
    return;
  }

  if (!demoMode) stepHuman(dt);
  for (const pl of match.players) {
    stepAiPlayer(match, pl, dt, demoMode ? null : controlled);
  }
  separatePlayers(match.players);

  // Pick up a loose ball.
  const prevOwner = match.ball.owner;
  const prevSpeed = Math.hypot(match.ball.vx, match.ball.vy);
  const taker = pickupCandidate(match);
  if (taker) {
    takeBall(match.ball, taker);
    if (taker.team === 'home' && taker !== controlled) controlled = taker;
  }

  // The keeper's dive can carry him into the ball: let a dive save count.
  const scored = stepBall(match, dt);
  // Count what stopped a fast loose ball: a keeper's hands or a block.
  // Only on a real shot: a keeper fielding a pass is not a save.
  const newOwner = match.ball.owner;
  if (!prevOwner && newOwner && prevSpeed > 300 && match.ball.shotSpeed >= CONFIG.shootMinSpeed) {
    if (newOwner.role === 'keeper') match.stats.saves += 1;
    else match.stats.blocks += 1;
  }
  if (scored) {
    const scorer = match.ball.lastTouch;
    sounds.goal();
    registerGoal(match, scored, scorer);
  } else if (match.ball.owner) {
    // A carrier who walks the ball over the line scores too.
    const p = CONFIG.pitch;
    const mouthTop = p.y + p.h / 2 - CONFIG.goalMouth / 2;
    const mouthBottom = p.y + p.h / 2 + CONFIG.goalMouth / 2;
    const inMouth = match.ball.y > mouthTop && match.ball.y < mouthBottom;
    if (inMouth && match.ball.x > p.x + p.w + 2) {
      sounds.goal();
      registerGoal(match, 'home', match.ball.owner);
    } else if (inMouth && match.ball.x < p.x - 2) {
      sounds.goal();
      registerGoal(match, 'away', match.ball.owner);
    }
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - frame.last) / 1000 || 0.016);
  frame.last = now;
  if (!shotMode) {
    if (input.wasPressed('p') && match.phase === 'play') {
      match.paused = !match.paused;
      sounds.click();
    }
    if (input.wasPressed('m')) {
      const muted = sounds.toggleMute();
      match.message = muted ? 'Muted' : 'Sound on';
      match.messageT = 0;
    }
  }
  update(dt);
  render(ctx, match, controlled, dt);
  input.endFrame();
  if (!shotMode) requestAnimationFrame(frame);
}
frame.last = 0;

// In shot mode the scene is already posed: render a few settled frames
// (confetti drifts, crowd bounces) and stop, so the capture is stable.
if (shotMode) {
  for (let i = 0; i < 24; i++) {
    update(1 / 60);
    render(ctx, match, match.ball.owner, 1 / 60);
  }
  window.__gameReady = true;
  document.title = `Striker's Crown — shot ${shot.shot}`;
} else {
  requestAnimationFrame(frame);
}

// Expose a little state for playtesting from the console / CDP.
window.__striker = {
  match: () => match,
  controlled: () => controlled,
  start: startMatch,
  input,
  sounds,
};
