// render.js — everything the player sees: pitch, players, ball, crowd,
// scoreboard, banners and screens. One job: draw the match state.
import { CONFIG, TEAMS } from './config.js';

const STRIPES = ['#3da35d', '#379254'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx, match) {
  const p = CONFIG.pitch;
  // Mown stripes.
  const stripeH = p.h / 9;
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = STRIPES[i % 2];
    ctx.fillRect(p.x, p.y + i * stripeH, p.w, stripeH + 1);
  }
  // Surround.
  ctx.fillStyle = '#2c7a44';
  ctx.fillRect(0, CONFIG.hudHeight, CONFIG.viewWidth, 12);
  ctx.fillRect(0, p.y + p.h, CONFIG.viewWidth, CONFIG.viewHeight - p.y - p.h);
  // Touchlines and markings.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(p.x, p.y, p.w, p.h);
  ctx.beginPath();
  ctx.moveTo(p.x + p.w / 2, p.y);
  ctx.lineTo(p.x + p.w / 2, p.y + p.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(p.x + p.w / 2, p.y + p.h / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(p.x + p.w / 2, p.y + p.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const dir of [-1, 1]) {
    const edge = dir === 1 ? p.x + p.w : p.x;
    const bx = dir === 1 ? p.x + p.w - 118 : p.x;
    ctx.strokeRect(bx, p.y + p.h / 2 - 108, 118, 216);
    const sx = dir === 1 ? p.x + p.w - 52 : p.x;
    ctx.strokeRect(sx, p.y + p.h / 2 - 58, 52, 116);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(edge - dir * 78, p.y + p.h / 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    const cx = dir === 1 ? p.x + p.w : p.x;
    for (const cy of [p.y, p.y + p.h]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // Goals: white posts, net behind the line, open mouth.
  for (const dir of [-1, 1]) {
    const gx = dir === 1 ? p.x + p.w : p.x - CONFIG.goalDepth;
    const gy = p.y + p.h / 2 - CONFIG.goalMouth / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx, gy, CONFIG.goalDepth, CONFIG.goalMouth);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeRect(gx, gy, CONFIG.goalDepth, CONFIG.goalMouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (CONFIG.goalDepth / 5) * i, gy);
      ctx.lineTo(gx + (CONFIG.goalDepth / 5) * i, gy + CONFIG.goalMouth);
      ctx.stroke();
    }
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(gx, gy + (CONFIG.goalMouth / 6) * i);
      ctx.lineTo(gx + CONFIG.goalDepth, gy + (CONFIG.goalMouth / 6) * i);
      ctx.stroke();
    }
    // Posts.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(dir === 1 ? p.x + p.w - 3 : p.x - 3, gy - 3, 6, 8);
    ctx.fillRect(dir === 1 ? p.x + p.w - 3 : p.x - 3, gy + CONFIG.goalMouth - 5, 6, 8);
  }
}

function drawCrowd(ctx, match) {
  const p = CONFIG.pitch;
  const t = match.time;
  const excite = match.crowdExcite;
  for (let i = 0; i < CONFIG.crowdCount; i++) {
    // Deterministic seats around the pitch from the crowd index.
    const side = i % 4;
    const f = ((i * 37) % 100) / 100;
    let x;
    let y;
    if (side === 0) {
      x = p.x + f * p.w;
      y = p.y - 14 - ((i * 13) % 3) * 7;
    } else if (side === 1) {
      x = p.x + f * p.w;
      y = p.y + p.h + 14 + ((i * 13) % 3) * 7;
    } else if (side === 2) {
      x = p.x - 14 - ((i * 11) % 3) * 7;
      y = p.y + f * p.h;
    } else {
      x = p.x + p.w + 14 + ((i * 11) % 3) * 7;
      y = p.y + f * p.h;
    }
    const bounce = Math.abs(Math.sin(t * (2 + excite * 6) + i * 1.7)) * excite * 7;
    const palette = ['#f2ede4', '#f5c542', '#d8402e', '#7ec8ff', '#ff8a5c', '#9be15d'];
    ctx.fillStyle = palette[i % palette.length];
    ctx.beginPath();
    ctx.arc(x, y - bounce, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, match, pl, isControlled) {
  const team = TEAMS[pl.team];
  const r = CONFIG.playerRadius;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(pl.x, pl.y + r * 0.75, r * 0.9, r * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ring for the human-controlled player.
  if (isControlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(pl.x, pl.y, r + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(pl.x, pl.y - r - 12);
    ctx.lineTo(pl.x - 6, pl.y - r - 20);
    ctx.lineTo(pl.x + 6, pl.y - r - 20);
    ctx.closePath();
    ctx.fill();
  }
  // Body: shirt with trim ring, head, socks hint.
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(pl.x, pl.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.kitTrim;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = pl.role === 'keeper' ? '#222222' : team.shorts;
  ctx.beginPath();
  ctx.arc(pl.x, pl.y + r * 0.45, r * 0.55, 0, Math.PI);
  ctx.fill();
  // Face direction tick.
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(pl.x, pl.y);
  ctx.lineTo(pl.x + pl.faceX * (r + 4), pl.y + pl.faceY * (r + 4));
  ctx.stroke();
  // Stamina bar under sprinting or tired players.
  if (pl.sprinting || pl.stamina < 40) {
    const w = 30;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(pl.x - w / 2, pl.y + r + 5, w, 4);
    ctx.fillStyle = pl.stamina < 25 ? '#ff5a3c' : '#7ee787';
    ctx.fillRect(pl.x - w / 2, pl.y + r + 5, w * (pl.stamina / 100), 4);
  }
  // Shirt number.
  ctx.fillStyle = team.kitTrim === '#1d2a4a' ? '#ffffff' : '#1d2a4a';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(pl.index + 1), pl.x, pl.y + 0.5);
}

function drawBall(ctx, match) {
  const ball = match.ball;
  const lift = ball.z * 0.22; // a rising shot reads bigger and higher
  const scale = 1 + ball.z / 420;
  const r = CONFIG.ballRadius * scale;
  // Shadow stays on the grass.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, r * 0.9, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - lift;
  // Classic black-and-white ball.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c1c1c';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#1c1c1c';
  ctx.beginPath();
  ctx.arc(ball.x, by, r * 0.34, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + match.time * 0.4;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * r * 0.72, by + Math.sin(a) * r * 0.72, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
  // Speed streak when the ball flies.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 420) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ball.x - (ball.vx / speed) * 26, by - (ball.vy / speed) * 26);
    ctx.lineTo(ball.x - (ball.vx / speed) * 6, by - (ball.vy / speed) * 6);
    ctx.stroke();
  }
}

function drawConfetti(ctx, match, dt) {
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

function drawHud(ctx, match) {
  const w = CONFIG.viewWidth;
  ctx.fillStyle = '#12233d';
  ctx.fillRect(0, 0, w, CONFIG.hudHeight);
  ctx.fillStyle = '#f5c542';
  ctx.fillRect(0, CONFIG.hudHeight - 3, w, 3);
  const cx = w / 2;
  // Scoreboard pill.
  const pillW = 430;
  const pillH = 42;
  ctx.fillStyle = '#0b1526';
  roundRect(ctx, cx - pillW / 2, 7, pillW, pillH, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  // Home (left), clock (centre), away (right).
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS.home.kit;
  ctx.fillText(`${TEAMS.home.short}`, cx - 78, 23);
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS.away.kit;
  ctx.fillText(`${TEAMS.away.short}`, cx + 78, 23);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText(`${match.score.home} - ${match.score.away}`, cx, 23);
  const clock = Math.max(0, Math.ceil(match.clock));
  const mm = String(Math.floor(clock / 60)).padStart(2, '0');
  const ss = String(clock % 60).padStart(2, '0');
  // Clock sits under the score, in its own strip of the pill.
  ctx.fillStyle = clock <= 10 && match.phase === 'play' ? '#ff5a3c' : '#cfe3ff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(`${mm}:${ss}`, cx, 40);
  // Team names at the edges.
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('👑 Crown FC', 16, 28);
  ctx.textAlign = 'right';
  ctx.fillText('Ember Rovers 🔥', w - 16, 28);
  // Shot charge bar while the human winds up a shot: under the pitch,
  // clear of the scoreboard clock (it used to cover the clock digits).
  if (match.charge > 0 && match.phase === 'play') {
    const bw = 180;
    const by = CONFIG.viewHeight - 24;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    roundRect(ctx, cx - bw / 2, by, bw, 8, 4);
    ctx.fill();
    ctx.fillStyle = match.charge > 0.75 ? '#ff5a3c' : '#f5c542';
    roundRect(ctx, cx - bw / 2, by, bw * match.charge, 8, 4);
    ctx.fill();
  }
  // Pause / mute hints, tucked under the pitch so they never cover a name.
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.textAlign = 'right';
  ctx.fillText('P pause · M mute', w - 14, CONFIG.viewHeight - 8);
}

function drawBanner(ctx, match) {
  const cx = CONFIG.viewWidth / 2;
  const cy = CONFIG.viewHeight / 2 - 60;
  if (match.phase === 'countdown') {
    const n = Math.ceil(match.countdown);
    ctx.fillStyle = 'rgba(11,21,38,0.72)';
    ctx.beginPath();
    ctx.arc(cx, cy, 64, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5c542';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(n), cx, cy + 2);
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('KICK-OFF', cx, cy - 92);
    return;
  }
  if (match.phase === 'goal') {
    const scorer = match.goalScorer;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(11,21,38,0.82)';
    roundRect(ctx, -230, -52, 460, 104, 14);
    ctx.fill();
    ctx.strokeStyle = '#f5c542';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f5c542';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GOAL!', 0, -14);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(
      scorer ? `${scorer.name} scores for ${TEAMS[match.goalTeam].name}` : 'A goal is scored!',
      0,
      26,
    );
    ctx.restore();
  }
}

function drawTitle(ctx, match) {
  const cx = CONFIG.viewWidth / 2;
  ctx.fillStyle = 'rgba(8,16,32,0.66)';
  ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f5c542';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText("STRIKER'S CROWN", cx, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('A five-a-side arcade soccer match', cx, 240);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3ff';
  ctx.fillText('Crown FC  vs  Ember Rovers  ·  2-minute match  ·  first to the crown', cx, 272);
  // Controls card.
  ctx.fillStyle = 'rgba(11,21,38,0.9)';
  roundRect(ctx, cx - 260, 310, 520, 132, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(245,197,66,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('HOW TO PLAY', cx, 334);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#dbe7ff';
  ctx.fillText('WASD / arrows — move    ·    Shift — sprint (stamina)', cx, 362);
  ctx.fillText('Space (hold) — charge a shot    ·    X / click — pass', cx, 388);
  ctx.fillText('Click anywhere — shoot toward the mouse', cx, 414);
  // Blinking prompt.
  if (Math.floor(match.time * 1.6) % 2 === 0) {
    ctx.fillStyle = '#f5c542';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Press ENTER or click to kick off', cx, 490);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('You control the ringed Crown FC player — the ball finds you', cx, 540);
}

function drawFullTime(ctx, match) {
  const cx = CONFIG.viewWidth / 2;
  ctx.fillStyle = 'rgba(8,16,32,0.72)';
  ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  const home = match.score.home;
  const away = match.score.away;
  const title = home > away ? 'CROWN FC WIN!' : away > home ? 'EMBER ROVERS WIN' : 'A DRAW';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f5c542';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText('FULL TIME', cx, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(title, cx, 205);
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText(`${TEAMS.home.short}  ${home} - ${away}  ${TEAMS.away.short}`, cx, 275);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3ff';
  ctx.fillText(
    `Shots: Crown ${match.shots.home}  ·  Ember ${match.shots.away}  ·  Saves: ${match.stats.saves}  ·  Blocks: ${match.stats.blocks}`,
    cx,
    330,
  );
  ctx.fillText('The crown stays in the cabinet — until the rematch.', cx, 358);
  if (Math.floor(match.time * 1.6) % 2 === 0) {
    ctx.fillStyle = '#f5c542';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Press R for a rematch', cx, 430);
  }
}

export function render(ctx, match, controlled, dt) {
  ctx.clearRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  // Backdrop.
  ctx.fillStyle = '#245c36';
  ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  drawPitch(ctx, match);
  drawCrowd(ctx, match);
  // Players, sorted so lower ones draw over higher ones.
  const sorted = match.players.slice().sort((a, b) => a.y - b.y);
  for (const pl of sorted) drawPlayer(ctx, match, pl, controlled === pl);
  drawBall(ctx, match);
  drawConfetti(ctx, match, dt);
  drawHud(ctx, match);
  if (match.phase === 'countdown' || match.phase === 'goal') drawBanner(ctx, match);
  if (match.phase === 'title') drawTitle(ctx, match);
  if (match.phase === 'fulltime') drawFullTime(ctx, match);
  if (match.paused && match.phase === 'play') {
    ctx.fillStyle = 'rgba(8,16,32,0.55)';
    ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED', CONFIG.viewWidth / 2, CONFIG.viewHeight / 2);
  }
}
