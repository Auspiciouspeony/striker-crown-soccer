// celebration.js — the crowd and the confetti: the match reacting.
// One job: draw the stands around the pitch and the goal celebration.
// The crowd is deterministic (seats come from the fan index, never the
// RNG), so a screenshot scene poses exactly the same crowd every time.
import { CONFIG, TEAMS } from './config.js';

const FAN_COLORS = ['#f2ede4', '#f5c542', '#d8402e', '#7ec8ff', '#ff8a5c', '#9be15d'];

// Where fan `i` sits: around all four sides of the pitch, in the stand
// band between the touchlines and the edge of the canvas. Fans sit in
// two or three rows so the stands read as a crowd, not a dotted line.
export function crowdSeat(match, i) {
  const p = CONFIG.pitch;
  const side = i % 4;
  const f = ((i * 37) % 100) / 100;
  const row = (i * 13) % 3;
  if (side === 0) return { x: p.x + f * p.w, y: p.y - 12 - row * 8 };
  if (side === 1) return { x: p.x + f * p.w, y: p.y + p.h + 12 + row * 8 };
  if (side === 2) return { x: p.x - 12 - row * 8, y: p.y + f * p.h };
  return { x: p.x + p.w + 12 + row * 8, y: p.y + f * p.h };
}

// How high fan `i` jumps this frame: a bounce that grows with the
// crowd's excitement, plus a wave that travels around the stands after
// a goal, so the whole ground rises together when the ball goes in.
export function crowdJump(match, i) {
  const t = match.time;
  const excite = match.crowdExcite;
  const bounce = Math.abs(Math.sin(t * (2 + excite * 6) + i * 1.7)) * excite * 8;
  const wave = excite > 0.8 ? Math.max(0, Math.sin(i * 0.45 - t * 4)) * 6 : 0;
  return bounce + wave;
}

// The stands: a dark band around the pitch, then every fan in their seat.
export function drawCrowd(ctx, match) {
  const p = CONFIG.pitch;
  ctx.fillStyle = '#1c4a29';
  ctx.fillRect(0, CONFIG.hudHeight, CONFIG.viewWidth, p.y - CONFIG.hudHeight);
  ctx.fillRect(0, p.y + p.h, CONFIG.viewWidth, CONFIG.viewHeight - p.y - p.h);
  ctx.fillRect(0, p.y, p.x, p.h);
  ctx.fillRect(p.x + p.w, p.y, CONFIG.viewWidth - p.x - p.w, p.h);
  for (let i = 0; i < CONFIG.crowdCount; i++) {
    const seat = crowdSeat(match, i);
    const jump = crowdJump(match, i);
    ctx.fillStyle = FAN_COLORS[i % FAN_COLORS.length];
    ctx.beginPath();
    ctx.arc(seat.x, seat.y - jump, 4.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

// A goal's confetti burst, fired from the goal that was just scored.
// The scoring team's kit colour leads the burst.
export function burstGoalConfetti(match, teamId) {
  const goalX = TEAMS[teamId].attackDir === 1
    ? CONFIG.pitch.x + CONFIG.pitch.w
    : CONFIG.pitch.x;
  const goalY = CONFIG.pitch.y + CONFIG.pitch.h / 2;
  const colors = ['#f5c542', '#ffffff', TEAMS[teamId].kit, '#7ec8ff', '#ff8a5c'];
  for (let i = 0; i < 200; i++) {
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
      size: 4 + match.rand() * 5,
      spin: match.rand() * 6 - 3,
    });
  }
}

// Confetti falls, spins and fades; dead pieces leave the list.
export function drawConfetti(ctx, match, dt) {
  for (const c of match.confetti) {
    c.age += dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vy += 260 * dt;
    c.vx *= 0.995;
    if (c.age > c.life) continue;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - c.age / c.life);
    ctx.translate(c.x, c.y);
    ctx.rotate(c.spin * c.age);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
  match.confetti = match.confetti.filter((c) => c.age < c.life);
}
