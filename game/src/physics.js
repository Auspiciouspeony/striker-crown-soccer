// physics.js — movement, ball control, kicks, tackles and bounces.
// One job: how things move and collide on the pitch.
import { CONFIG, TEAMS } from './config.js';
import { goalMouth } from './world.js';

export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// Move a player by a direction vector for dt seconds, respecting stamina.
// Dribbling the ball is slower than running free, so a chaser can close in.
export function movePlayer(pl, dx, dy, dt, wantSprint) {
  const tired = pl.stamina < 25;
  let speed = CONFIG.walkSpeed;
  pl.sprinting = false;
  if (wantSprint && (dx !== 0 || dy !== 0) && pl.stamina > 1) {
    speed = CONFIG.sprintSpeed;
    pl.sprinting = true;
    pl.stamina = Math.max(0, pl.stamina - CONFIG.staminaDrain * dt);
  } else {
    pl.stamina = Math.min(CONFIG.staminaMax, pl.stamina + CONFIG.staminaRegen * dt);
  }
  if (tired) speed *= CONFIG.tiredSpeedFactor;
  if (pl.hasBall) speed *= CONFIG.dribbleSpeedFactor;
  const len = Math.hypot(dx, dy);
  if (len > 0) {
    pl.x += (dx / len) * speed * dt;
    pl.y += (dy / len) * speed * dt;
    pl.faceX = dx / len;
    pl.faceY = dy / len;
  }
  keepOnPitch(pl);
}

// Players stay inside the pitch (goal mouths included: they may run
// a little behind the line to chase a ball, but not through the net).
export function keepOnPitch(pl) {
  const p = CONFIG.pitch;
  const r = CONFIG.playerRadius;
  const mouth = {
    top: p.y + p.h / 2 - CONFIG.goalMouth / 2,
    bottom: p.y + p.h / 2 + CONFIG.goalMouth / 2,
  };
  pl.x = clamp(pl.x, p.x - CONFIG.goalDepth + r * 0.4, p.x + p.w + CONFIG.goalDepth - r * 0.4);
  pl.y = clamp(pl.y, p.y + r, p.y + p.h - r);
  // Behind the goal line, only inside the mouth is open ground.
  if (pl.x < p.x || pl.x > p.x + p.w) {
    if (pl.y < mouth.top + r || pl.y > mouth.bottom - r) {
      pl.x = pl.x < p.x + p.w / 2 ? p.x + r * 0.4 : p.x + p.w - r * 0.4;
    }
  }
}

// Separate overlapping players so they cannot stand inside each other.
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = CONFIG.playerRadius * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

// Give the ball to a player: it rides just ahead of them while they run.
export function takeBall(ball, pl) {
  if (ball.owner) ball.owner.hasBall = false;
  ball.owner = pl;
  ball.lastTouch = pl;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  pl.hasBall = true;
}

export function looseBall(ball) {
  if (ball.owner) ball.owner.hasBall = false;
  ball.owner = null;
}

// Strike the ball from `from` toward (tx, ty) at `speed`. The ball rises
// a little on hard shots so a shot reads as a shot, not a pass.
// The kick stamps the ball so a keeper reads each shot once (see ai.js).
export function kickBall(ball, from, tx, ty, speed, now) {
  const dx = tx - from.x;
  const dy = ty - from.y;
  const len = Math.hypot(dx, dy) || 1;
  looseBall(ball);
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.vz = speed > 560 ? 90 + (speed - 560) * 0.35 : 0;
  ball.looseUntil = now + 0.35;
  ball.lastTouch = from;
  ball.shotStamp = now;
  ball.shotSpeed = speed; // how hard this kick was: a save/block only counts on a real shot
}

// A defender's steal: only when close to the carrier and off cooldown.
// No tackles during the kickoff protection window after a restart.
export function tryTackle(match, defender, carrier) {
  if (match.time < (match.protectUntil || 0)) return false;
  if (match.time - defender.tackleAt < CONFIG.tackleCooldown) return false;
  if (dist(defender.x, defender.y, carrier.x, carrier.y) > CONFIG.controlRadius + 12) return false;
  defender.tackleAt = match.time;
  // A sprinting press wins the ball more often; a tired one less.
  const chance = defender.sprinting ? 0.48 : 0.32;
  if (match.rand() < chance) {
    takeBall(match.ball, defender);
    return true;
  }
  return false;
}

// Distance from a point to a segment: used for fast-ball keeper catches.
function segDist(x1, y1, x2, y2, px, py) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2;
  t = clamp(t, 0, 1);
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return Math.hypot(px - cx, py - cy);
}

// Step the loose ball: friction, wall bounces, goal detection, landing.
export function stepBall(match, dt) {
  const ball = match.ball;
  const p = CONFIG.pitch;
  if (ball.owner) {
    // Dribble: the ball rides ahead of its carrier.
    const o = ball.owner;
    ball.x = o.x + o.faceX * CONFIG.dribbleOffset;
    ball.y = o.y + o.faceY * CONFIG.dribbleOffset;
    ball.z = 0;
    return null;
  }
  const prevX = ball.x;
  const prevY = ball.y;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const damp = Math.exp(-CONFIG.ballFriction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (Math.hypot(ball.vx, ball.vy) < 6) {
    ball.vx = 0;
    ball.vy = 0;
  }
  // Height: rise then fall back to the grass.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 520 * dt; // gravity for the visual arc
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  // A keeper smothers a fast ball even when it jumps past him between
  // frames: catch on the segment the ball just travelled, before the
  // goal-line check can score it in the same frame. Only for genuinely
  // fast balls: a slow roller is picked up by the normal pickup check.
  // A keeper never re-catches his own clearance inside its grace window.
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  for (const pl of match.players) {
    if (pl.role !== 'keeper') continue;
    if (ballSpeed < 420) continue;
    if (match.time < ball.looseUntil && ball.lastTouch === pl) continue;
    if (segDist(prevX, prevY, ball.x, ball.y, pl.x, pl.y) < CONFIG.controlRadius) {
      takeBall(ball, pl);
      return null;
    }
  }
  // An outfielder throws a leg at a fast ball heading for his goal:
  // a real block. Only inside the defending third, only on genuine
  // shots, and each defender reads each shot once (per shotStamp),
  // so a shot is not blocked by a wall of rolls. A block deflects
  // the ball loose instead of catching it, and counts in match.stats.
  if (ballSpeed > 420 && ball.shotSpeed >= CONFIG.shootMinSpeed) {
    const attackingRight = ball.vx > 0;
    const defendingTeam = attackingRight ? 'away' : 'home';
    const goalX = attackingRight ? p.x + p.w : p.x;
    if (Math.abs(ball.x - goalX) < 280) {
      // Only the defender nearest the ball's path gets to throw a leg:
      // one read per shot, so blocks stay occasional, not a wall.
      let blocker = null;
      let blockerD = Infinity;
      for (const pl of match.players) {
        if (pl.team !== defendingTeam || pl.role === 'keeper') continue;
        if (pl.lastBlockStamp === ball.shotStamp) continue;
        const d = segDist(prevX, prevY, ball.x, ball.y, pl.x, pl.y);
        if (d < CONFIG.controlRadius + 6 && d < blockerD) {
          blocker = pl;
          blockerD = d;
        }
      }
      if (blocker) {
        blocker.lastBlockStamp = ball.shotStamp;
        if (match.rand() < 0.3) {
          ball.vx = -ball.vx * 0.22 + (match.rand() - 0.5) * 120;
          ball.vy = (match.rand() - 0.5) * 320;
          ball.vz = 30;
          ball.looseUntil = match.time + 0.2;
          match.stats.blocks += 1;
        }
      }
    }
  }
  // Top and bottom touchlines: the ball bounces back into play.
  if (ball.y < p.y + CONFIG.ballRadius) {
    ball.y = p.y + CONFIG.ballRadius;
    ball.vy = Math.abs(ball.vy) * 0.72;
  }
  if (ball.y > p.y + p.h - CONFIG.ballRadius) {
    ball.y = p.y + p.h - CONFIG.ballRadius;
    ball.vy = -Math.abs(ball.vy) * 0.72;
  }
  // Goal lines: a goal when the ball crosses inside the mouth.
  for (const teamId of ['home', 'away']) {
    const mouth = goalMouth(teamId);
    const r = CONFIG.ballRadius;
    if (teamId === 'home') {
      // Home attacks right: crossing the right line scores for home.
      if (ball.x > p.x + p.w + CONFIG.goalDepth - r && ball.y > mouth.yTop && ball.y < mouth.yBottom) {
        return 'home';
      }
      if (ball.x > p.x + p.w - r && (ball.y <= mouth.yTop || ball.y >= mouth.yBottom)) {
        ball.x = p.x + p.w - r;
        ball.vx = -Math.abs(ball.vx) * 0.72;
      }
    } else {
      if (ball.x < p.x - CONFIG.goalDepth + r && ball.y > mouth.yTop && ball.y < mouth.yBottom) {
        return 'away';
      }
      if (ball.x < p.x + r && (ball.y <= mouth.yTop || ball.y >= mouth.yBottom)) {
        ball.x = p.x + r;
        ball.vx = Math.abs(ball.vx) * 0.72;
      }
    }
  }
  // A ball that rolls into the net slows to a stop inside it.
  if (ball.x < p.x - CONFIG.goalDepth + 10 || ball.x > p.x + p.w + CONFIG.goalDepth - 10) {
    ball.vx *= Math.exp(-4 * dt);
  }
  return null;
}

// Who can pick up a loose ball? The closest player inside control range,
// unless the ball was just kicked (a short grace period lets it travel).
// A keeper may always claim a shot: the grace period must not let a
// close-range shot fly through him untouched.
export function pickupCandidate(match) {
  const ball = match.ball;
  if (ball.owner) return null;
  let best = null;
  let bestD = Infinity;
  for (const pl of match.players) {
    if (match.time < pl.kickCooldownUntil) continue;
    if (match.time < ball.looseUntil && pl.role !== 'keeper') continue;
    const d = dist(pl.x, pl.y, ball.x, ball.y);
    if (d < CONFIG.controlRadius && d < bestD) {
      best = pl;
      bestD = d;
    }
  }
  return best;
}
