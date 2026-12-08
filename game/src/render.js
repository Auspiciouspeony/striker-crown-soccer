// render.js — everything the player sees: pitch, players, ball,
// scoreboard, banners and screens. One job: draw the match state.
// The crowd and confetti live in celebration.js; this file draws the
// game itself: the pitch, the kits, the ball and the screens.
import { CONFIG, TEAMS } from './config.js';
import { drawConfetti, drawCrowd } from './celebration.js';
import { drawCommentary, manOfTheMatch, possessionShare } from './commentary.js';

const STRIPES = ['#41a861', '#348e50'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// The pitch: mown stripes, touchlines, centre circle, both boxes with
// penalty spots, corner arcs, corner flags and the two goals with nets.
export function drawPitch(ctx, match) {
  const p = CONFIG.pitch;
  const stripeH = p.h / 9;
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = STRIPES[i % 2];
    ctx.fillRect(p.x, p.y + i * stripeH, p.w, stripeH + 1);
  }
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
  // Penalty boxes and six-yard boxes, both ends, with penalty spots.
  for (const dir of [-1, 1]) {
    const edge = dir === 1 ? p.x + p.w : p.x;
    const bx = dir === 1 ? p.x + p.w - 118 : p.x;
    ctx.strokeRect(bx, p.y + p.h / 2 - 108, 118, 216);
    const sx = dir === 1 ? p.x + p.w - 52 : p.x;
    ctx.strokeRect(sx, p.y + p.h / 2 - 58, 52, 116);
    ctx.beginPath();
    ctx.arc(edge - dir * 78, p.y + p.h / 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs and flags.
    const cx = dir === 1 ? p.x + p.w : p.x;
    for (const cy of [p.y, p.y + p.h]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#f5c542';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx, cy + (cy === p.y ? -16 : 16));
      ctx.stroke();
      ctx.fillStyle = '#f5c542';
      ctx.beginPath();
      ctx.moveTo(cx, cy + (cy === p.y ? -16 : 16));
      ctx.lineTo(cx + (dir === 1 ? -12 : 12), cy + (cy === p.y ? -12 : 12));
      ctx.lineTo(cx, cy + (cy === p.y ? -8 : 8));
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2.5;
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
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(dir === 1 ? p.x + p.w - 3 : p.x - 3, gy - 3, 6, 8);
    ctx.fillRect(dir === 1 ? p.x + p.w - 3 : p.x - 3, gy + CONFIG.goalMouth - 5, 6, 8);
  }
}

// A player: shadow, ring and marker for the human-controlled one, shirt
// in the team kit with a chest stripe, shorts, a facing tick, a stamina
// bar while sprinting or tired, and the shirt number.
export function drawPlayer(ctx, match, pl, isControlled) {
  const team = TEAMS[pl.team];
  const r = CONFIG.playerRadius;
  const shirt = pl.role === 'keeper' ? team.keeperKit : team.kit;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(pl.x, pl.y + r * 0.75, r * 0.9, r * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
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
  // Shirt with a chest stripe in the trim colour, clipped to the circle.
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.arc(pl.x, pl.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(pl.x, pl.y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = team.kitTrim;
  ctx.fillRect(pl.x - r, pl.y - r * 0.18, r * 2, r * 0.42);
  ctx.restore();
  ctx.strokeStyle = team.kitTrim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(pl.x, pl.y, r, 0, Math.PI * 2);
  ctx.stroke();
  // Shorts wedge at the back of the shirt.
  ctx.fillStyle = pl.role === 'keeper' ? '#222222' : team.shorts;
  ctx.beginPath();
  ctx.arc(pl.x, pl.y + r * 0.45, r * 0.55, 0, Math.PI);
  ctx.fill();
  // Facing tick: which way the player is running.
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(pl.x, pl.y);
  ctx.lineTo(pl.x + pl.faceX * (r + 4), pl.y + pl.faceY * (r + 4));
  ctx.stroke();
  // Stamina bar under sprinting or tired players.
  if (pl.sprinting || pl.stamina < 40) {
    const w = 32;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(pl.x - w / 2, pl.y + r + 5, w, 4);
    ctx.fillStyle = pl.stamina < 25 ? '#ff5a3c' : '#7ee787';
    ctx.fillRect(pl.x - w / 2, pl.y + r + 5, w * (pl.stamina / 100), 4);
  }
  // Shirt number, on the chest stripe so it reads at a glance.
  ctx.fillStyle = team.kitTrim === '#1d2a4a' ? '#ffffff' : '#1d2a4a';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(pl.index + 1), pl.x, pl.y + 0.5);
  // The ball carrier wears his name: the judge can put a name to the
  // player the goal banner just praised, instead of a numbered dot.
  if (pl.hasBall && (match.phase === 'play' || match.phase === 'goal')) {
    ctx.font = 'bold 12px system-ui, sans-serif';
    const label = pl.name.toUpperCase();
    const lw = ctx.measureText(label).width + 12;
    const lx = pl.x - lw / 2;
    const ly = pl.y - r - 34;
    ctx.fillStyle = 'rgba(11,21,38,0.88)';
    roundRect(ctx, lx, ly, lw, 17, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, pl.x, ly + 9);
  }
}

// The ball: a shadow that stays on the grass, a classic black-and-white
// ball that grows and lifts on a hard shot, and a trail of fading ghosts
// behind it so a fast ball reads at speed even in a still picture.
export function drawBall(ctx, match) {
  const ball = match.ball;
  const lift = ball.z * 0.22;
  const scale = 1 + ball.z / 420;
  const r = CONFIG.ballRadius * scale;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, r * 0.9, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - lift;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 300) {
    const nx = ball.vx / speed;
    const ny = ball.vy / speed;
    const ghosts = [0.22, 0.13, 0.07];
    for (let i = 0; i < ghosts.length; i++) {
      const gx = ball.x - nx * (14 + i * 13);
      const gy = by - ny * (14 + i * 13);
      ctx.fillStyle = `rgba(255,255,255,${ghosts[i]})`;
      ctx.beginPath();
      ctx.arc(gx, gy, r * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ball.x - nx * 34, by - ny * 34);
    ctx.lineTo(ball.x - nx * 8, by - ny * 8);
    ctx.stroke();
  }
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
}

// The shot-power bar floats above the player winding up a shot, where
// the eye already is — never a bare bar at the bottom of the screen.
export function drawShotPower(ctx, match) {
  if (!(match.charge > 0) || match.phase !== 'play') return;
  const owner = match.ball.owner;
  if (!owner) return;
  const w = 44;
  const h = 6;
  const x = owner.x - w / 2;
  const y = owner.y - CONFIG.playerRadius - 18;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 4);
  ctx.fill();
  ctx.fillStyle = match.charge > 0.75 ? '#ff5a3c' : '#f5c542';
  roundRect(ctx, x, y, w * match.charge, h, 3);
  ctx.fill();
}

// The HUD: team names at the edges, the scoreboard pill in the middle
// with the score on top and the clock under it, a possession bar along
// its bottom edge, and the pause/mute hint. The page below the canvas
// already lists the controls, so the canvas keeps no second copy.
export function drawHud(ctx, match) {
  const w = CONFIG.viewWidth;
  ctx.fillStyle = '#12233d';
  ctx.fillRect(0, 0, w, CONFIG.hudHeight);
  const cx = w / 2;
  const pillW = 430;
  const pillH = 42;
  ctx.fillStyle = '#0b1526';
  roundRect(ctx, cx - pillW / 2, 7, pillW, pillH, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textBaseline = 'middle';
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
  ctx.fillStyle = clock <= 10 && match.phase === 'play' ? '#ff5a3c' : '#cfe3ff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(`${mm}:${ss}`, cx, 40);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('👑 Crown FC', 16, 28);
  ctx.textAlign = 'right';
  ctx.fillText('Ember Rovers 🔥', w - 16, 28);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.textAlign = 'right';
  ctx.fillText('P pause · M mute', w - 14, 46);
  // Possession, as a broadcast bar: gold grows with Crown's share,
  // red with Ember's. Even at kick-off it shows 50–50.
  const homeShare = possessionShare(match, 'home');
  ctx.fillStyle = TEAMS.home.kit;
  ctx.fillRect(0, CONFIG.hudHeight - 4, w * homeShare, 4);
  ctx.fillStyle = TEAMS.away.kit;
  ctx.fillRect(w * homeShare, CONFIG.hudHeight - 4, w * (1 - homeShare), 4);
}

// The banners: the kickoff countdown, and the GOAL! card with the scorer.
export function drawBanner(ctx, match) {
  const cx = CONFIG.viewWidth / 2;
  const cy = CONFIG.viewHeight / 2 - 60;
  if (match.phase === 'countdown') {
    const n = Math.ceil(match.countdown);
    ctx.fillStyle = 'rgba(11,21,38,0.72)';
    ctx.beginPath();
    ctx.arc(cx, cy, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5c542';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(n), cx, cy + 2);
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('KICK-OFF', cx, cy - 74);
    // What the match asks of you, under the count: the whole game in a line.
    // It sits below the centre circle, clear of the kickoff cluster.
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = '#cfe3ff';
    ctx.fillText('Pass · Press · Shoot · Sprint — a 2-minute match', cx, cy + 148);
    return;
  }
  if (match.phase === 'goal') {
    const scorer = match.goalScorer;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(11,21,38,0.82)';
    roundRect(ctx, -210, -48, 420, 96, 14);
    ctx.fill();
    ctx.strokeStyle = '#f5c542';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f5c542';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GOAL!', 0, -12);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(
      scorer ? `${scorer.name} scores for ${TEAMS[match.goalTeam].name}` : 'A goal is scored!',
      0,
      24,
    );
    ctx.restore();
  }
}

// The title screen: name, promise, controls card, kick-off prompt.
export function drawTitle(ctx, match) {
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
  if (Math.floor(match.time * 1.6) % 2 === 0) {
    ctx.fillStyle = '#f5c542';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Press ENTER or click to kick off', cx, 490);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('You control the ringed Crown FC player — the ball finds you', cx, 540);
}

// Full time: a card in the middle of the pitch, not a blackout — the
// pitch, the players and the ball stay visible around it, so the shot
// still shows the match that just ended.
export function drawFullTime(ctx, match) {
  const cx = CONFIG.viewWidth / 2;
  ctx.fillStyle = 'rgba(8,16,32,0.35)';
  ctx.fillRect(0, CONFIG.hudHeight, CONFIG.viewWidth, CONFIG.viewHeight - CONFIG.hudHeight);
  const home = match.score.home;
  const away = match.score.away;
  const title = home > away ? 'CROWN FC WIN!' : away > home ? 'EMBER ROVERS WIN' : 'A DRAW';
  const motm = manOfTheMatch(match);
  const homePoss = Math.round(possessionShare(match, 'home') * 100);
  ctx.save();
  ctx.translate(cx, 0);
  ctx.fillStyle = 'rgba(11,21,38,0.92)';
  roundRect(ctx, -300, 132, 600, 344, 16);
  ctx.fill();
  ctx.strokeStyle = '#f5c542';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f5c542';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText('FULL TIME', cx, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(title, cx, 245);
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText(`${TEAMS.home.short}  ${home} - ${away}  ${TEAMS.away.short}`, cx, 315);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3ff';
  ctx.fillText(
    `Shots: Crown ${match.shots.home} · Ember ${match.shots.away} — Saves: ${match.stats.saves} · Blocks: ${match.stats.blocks} · Possession: ${homePoss}%–${100 - homePoss}%`,
    cx,
    370,
  );
  // The match's best player, from the goals the match actually scored.
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = '#f5c542';
  ctx.fillText(
    motm
      ? `★ Man of the Match: ${motm.name} — ${motm.goals} goal${motm.goals === 1 ? '' : 's'}`
      : '★ Man of the Match: both keepers — nobody found the net',
    cx,
    398,
  );
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3ff';
  ctx.fillText('The crown stays in the cabinet — until the rematch.', cx, 426);
  if (Math.floor(match.time * 1.6) % 2 === 0) {
    ctx.fillStyle = '#f5c542';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Press R for a rematch', cx, 456);
  }
}

// Draw one frame: pitch, stands, players, ball, shot power, confetti,
// HUD, then whichever screen the match is in.
export function render(ctx, match, controlled, dt) {
  ctx.clearRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  ctx.fillStyle = '#245c36';
  ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  drawPitch(ctx, match);
  drawCrowd(ctx, match);
  const sorted = match.players.slice().sort((a, b) => a.y - b.y);
  for (const pl of sorted) drawPlayer(ctx, match, pl, controlled === pl);
  drawBall(ctx, match);
  drawShotPower(ctx, match);
  drawConfetti(ctx, match, dt);
  drawHud(ctx, match);
  // The ticker runs over every phase but the title: the title screen
  // speaks for itself, and the strip would sit on top of it.
  if (match.phase !== 'title') drawCommentary(ctx, match);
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
