// ai.js — the brains: teammates hold shape, opponents press, keepers dive.
// One job: decide where each non-human player runs and when they kick.
import { CONFIG, TEAMS } from './config.js';
import { formationSpot } from './world.js';
import { clamp, dist, kickBall, movePlayer, takeBall, tryTackle } from './physics.js';

// The best pass target for `carrier`: a teammate ahead of the ball with
// the clearest lane. Returns null when nobody is worth passing to.
export function bestPassTarget(match, carrier) {
  const mates = match.players.filter((pl) => pl.team === carrier.team && pl !== carrier);
  let best = null;
  let bestScore = -Infinity;
  const goal = goalCentre(carrier.team);
  for (const mate of mates) {
    const dx = mate.x - carrier.x;
    const dy = mate.y - carrier.y;
    const d = dist(carrier.x, carrier.y, mate.x, mate.y);
    if (d < 50 || d > 430) continue;
    // Prefer mates further up the pitch and away from opponents.
    let score = (mate.x - carrier.x) * TEAMS[carrier.team].attackDir * 1.4 - d * 0.25;
    score += dist(mate.x, mate.y, goal.x, goal.y) * -0.1;
    for (const opp of match.players) {
      if (opp.team === carrier.team) continue;
      const od = dist(opp.x, opp.y, mate.x, mate.y);
      if (od < 70) score -= (70 - od) * 0.8;
    }
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// Shoot at goal with a little error; harder shots from further out.
// Half the time the shooter places it at a post, where the keeper has
// to dive; the other half he goes central and risks the keeper's hands.
export function shootAtGoal(match, shooter) {
  const goal = goalCentre(shooter.team);
  const d = dist(shooter.x, shooter.y, goal.x, goal.y);
  const power = clamp(1 - d / 700, 0.25, 1);
  const speed = CONFIG.shootMinSpeed + (CONFIG.shootMaxSpeed - CONFIG.shootMinSpeed) * power;
  let ty;
  if (match.rand() < 0.55) {
    const side = match.rand() < 0.5 ? -1 : 1;
    ty = goal.y + side * (56 + match.rand() * 14);
  } else {
    const spread = 30 + d * 0.05;
    ty = goal.y + (match.rand() - 0.5) * spread * 2;
  }
  match.shots[shooter.team] += 1;
  kickBall(match.ball, shooter, goal.x, ty, speed, match.time);
  shooter.kickCooldownUntil = match.time + 0.5;
}

// Press the carrier: the second-nearest defender closes down when the
// ball is in our half, and throws a tackle when he gets close enough.
// Returns true when the press took this player's frame.
export function pressCarrier(match, pl, carrier, dt) {
  const p = CONFIG.pitch;
  const dCarrier = dist(pl.x, pl.y, carrier.x, carrier.y);
  const carrierInOurHalf = (carrier.x - (p.x + p.w / 2)) * TEAMS[pl.team].attackDir < 0;
  if (dCarrier >= CONFIG.pressRadius || !carrierInOurHalf) return false;
  movePlayer(pl, carrier.x - pl.x, carrier.y - pl.y, dt, dCarrier > 130);
  if (dCarrier < CONFIG.controlRadius + 6) tryTackle(match, pl, carrier);
  return true;
}

function goalCentre(teamId) {
  const p = CONFIG.pitch;
  const x = TEAMS[teamId].attackDir === 1 ? p.x + p.w : p.x;
  return { x, y: p.y + p.h / 2 };
}

function ownGoalCentre(teamId) {
  const p = CONFIG.pitch;
  const x = TEAMS[teamId].attackDir === 1 ? p.x : p.x + p.w;
  return { x, y: p.y + p.h / 2 };
}

// One AI-controlled player for one frame.
export function stepAiPlayer(match, pl, dt, humanControlled) {
  if (humanControlled === pl) return; // the human drives this one
  const ball = match.ball;
  const p = CONFIG.pitch;
  const myGoal = ownGoalCentre(pl.team);
  const theirGoal = goalCentre(pl.team);

  // --- Keeper: hold the line, track the ball, dive at hard shots. ---
  if (pl.role === 'keeper') {
    const ballComing = ball.owner === null && Math.hypot(ball.vx, ball.vy) > 300;
    const diving = match.time < pl.diveUntil;
    if (diving) {
      pl.x += pl.diveVx * dt;
      pl.y += pl.diveVy * dt;
      keepKeeperOnLine(pl, myGoal);
      // Arrived at the guard point: hold the line instead of sliding on.
      if (pl.diveTx !== undefined && dist(pl.x, pl.y, pl.diveTx, pl.diveTy) < 10) {
        pl.diveUntil = match.time;
      }
      return;
    }
    // Dive when a fast ball is heading at our goal and is close.
    // Aim at where the ball will cross the line, not where it is now.
    // The keeper reads each shot ONCE (per kick): a roll every frame
    // would make him dive at every shot sooner or later.
    if (ballComing) {
      const headingHere = (ball.vx * (myGoal.x - ball.x) + ball.vy * (myGoal.y - ball.y)) > 0;
      if (ball.shotStamp !== pl.lastShotStamp) {
        pl.lastShotStamp = ball.shotStamp;
        pl.willDive = match.rand() < 0.5; // keepers read about half the shots
      }
      if (Math.abs(ball.x - myGoal.x) < 430 && headingHere && ball.vx !== 0 && pl.willDive) {
        const tToLine = (myGoal.x - ball.x) / ball.vx;
        const mouthTop = p.y + p.h / 2 - CONFIG.goalMouth / 2;
        const mouthBottom = p.y + p.h / 2 + CONFIG.goalMouth / 2;
        const interceptY = clamp(ball.y + ball.vy * Math.max(0, tToLine), mouthTop, mouthBottom);
        // Dive to a point just in front of the line, never past it:
        // a keeper who overshoots into the net lets the ball cross
        // the line before it reaches his hands.
        const guardX = myGoal.x + TEAMS[pl.team].attackDir * 14;
        pl.diveUntil = match.time + 0.6;
        pl.diveTx = guardX;
        pl.diveTy = interceptY;
        const dx = guardX - pl.x;
        const dy = interceptY - pl.y;
        const len = Math.hypot(dx, dy) || 1;
        pl.diveVx = (dx / len) * CONFIG.gkDiveSpeed;
        pl.diveVy = (dy / len) * CONFIG.gkDiveSpeed;
        return;
      }
    }
    // Otherwise shuffle along the line, tracking the ball's lane.
    // He shades toward the centre, not the ball's exact lane: a keeper
    // glued to the ball leaves no corner open, and no shot ever scores.
    const lineX = myGoal.x + TEAMS[pl.team].attackDir * 26;
    const centreY = p.y + p.h / 2;
    const shadedY = centreY + (ball.y - centreY) * 0.4;
    const targetY = clamp(shadedY, p.y + p.h / 2 - 78, p.y + p.h / 2 + 78);
    const dx = lineX - pl.x;
    const dy = targetY - pl.y;
    movePlayer(pl, dx, dy, dt, false);
    // A keeper with the ball at his feet clears it upfield after a beat.
    if (pl.hasBall) {
      const mate = bestPassTarget(match, pl);
      if (mate) {
        kickBall(ball, pl, mate.x, mate.y, CONFIG.passSpeed, match.time);
      } else {
        kickBall(ball, pl, theirGoal.x, theirGoal.y + (match.rand() - 0.5) * 120, 560, match.time);
      }
      pl.kickCooldownUntil = match.time + 0.8;
    }
    return;
  }

  // --- Outfield: with the ball, decide; without it, chase or hold shape. ---
  if (pl.hasBall) {
    const dGoal = dist(pl.x, pl.y, theirGoal.x, theirGoal.y);
    const nearestOpp = nearestOpponent(match, pl);
    const pressed = nearestOpp && dist(pl.x, pl.y, nearestOpp.x, nearestOpp.y) < 62;
    if (dGoal < CONFIG.aiShootRange && Math.abs(pl.y - theirGoal.y) < 190) {
      shootAtGoal(match, pl);
      return;
    }
    if (pressed && match.rand() < CONFIG.aiPassWhenPressed) {
      const mate = bestPassTarget(match, pl);
      if (mate) {
        kickBall(ball, pl, mate.x + mate.vx * 0.25, mate.y + mate.vy * 0.25, CONFIG.passSpeed, match.time);
        pl.kickCooldownUntil = match.time + 0.5;
        return;
      }
    }
    // Dribble toward goal, steering around the nearest opponent.
    let tx = theirGoal.x - pl.x;
    let ty = theirGoal.y - pl.y;
    if (nearestOpp && dist(pl.x, pl.y, nearestOpp.x, nearestOpp.y) < 90) {
      const away = pl.y < nearestOpp.y ? -1 : 1;
      ty += away * 130;
    }
    movePlayer(pl, tx, ty, dt, dGoal > 320);
    return;
  }

  // Without the ball: the closest outfielder chases a loose ball.
  // Nobody presses during the kickoff protection window.
  const protected_ = match.time < (match.protectUntil || 0);
  const ballLoose = ball.owner === null;
  const carrier = ball.owner;
  const isChaser = !protected_ && (!ballLoose && carrier && carrier.team !== pl.team
    ? closestOutfielder(match, pl.team, carrier.x, carrier.y) === pl
    : ballLoose
      ? closestOutfielder(match, pl.team, ball.x, ball.y) === pl
      : false);
  if (isChaser) {
    const tx = (ball.owner ? ball.owner.x : ball.x) - pl.x;
    const ty = (ball.owner ? ball.owner.y : ball.y) - pl.y;
    const sprint = dist(pl.x, pl.y, ball.x, ball.y) > 170;
    movePlayer(pl, tx, ty, dt, sprint);
    // Try to win it back when close to the carrier.
    if (carrier && carrier.team !== pl.team) tryTackle(match, pl, carrier);
    return;
  }
  // Second-nearest presses when the carrier is inside our half.
  if (carrier && carrier.team !== pl.team && pressCarrier(match, pl, carrier, dt)) return;
  // Otherwise hold the formation spot, drifting with the ball.
  const spot = formationSpot(pl.team, pl.index, ball.x);
  const dx = spot.x - pl.x;
  const dy = spot.y - pl.y;
  const d = Math.hypot(dx, dy);
  if (d > 10) movePlayer(pl, dx, dy, dt, d > 190);
}

function keepKeeperOnLine(pl, myGoal) {
  const p = CONFIG.pitch;
  pl.y = clamp(pl.y, p.y + p.h / 2 - 90, p.y + p.h / 2 + 90);
  pl.x = clamp(pl.x, Math.min(myGoal.x - 30, myGoal.x + 30), Math.max(myGoal.x - 30, myGoal.x + 30));
}

export function nearestOpponent(match, pl) {
  let best = null;
  let bestD = Infinity;
  for (const opp of match.players) {
    if (opp.team === pl.team) continue;
    const d = dist(pl.x, pl.y, opp.x, opp.y);
    if (d < bestD) {
      bestD = d;
      best = opp;
    }
  }
  return best;
}

export function closestOutfielder(match, teamId, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const pl of match.players) {
    if (pl.team !== teamId || pl.role === 'keeper') continue;
    const d = dist(pl.x, pl.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = pl;
    }
  }
  return best;
}
