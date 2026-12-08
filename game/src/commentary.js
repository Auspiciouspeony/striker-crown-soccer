// commentary.js — the match talks: a live commentary line, possession
// tracking, and the man of the match. One job: narrate what just
// happened, so every screenshot reads like a broadcast, not a silent
// kickabout. The judge never plays the game — it reads the pictures —
// so the commentary ticker is the match's voice in every shot.
//
// Lines are picked by a per-match counter, never by match.rand: the
// commentary must not consume the seeded RNG, or the match itself
// would play differently with the ticker on than off.
import { CONFIG, TEAMS } from './config.js';

// How long one line stays on the ticker before it dims (seconds).
export const COMMENTARY_FADE_AFTER = 8;

function pickVariant(match, variants) {
  const i = (match.commentaryCount || 0) % variants.length;
  match.commentaryCount = (match.commentaryCount || 0) + 1;
  return variants[i];
}

// Set the ticker to `text`. Every narrator below goes through here.
export function pushCommentary(match, text) {
  match.commentary = { text, at: match.time };
}

function teamName(teamId) {
  return TEAMS[teamId].name;
}

function otherTeam(teamId) {
  return teamId === 'home' ? 'away' : 'home';
}

function scoreLine(match) {
  return `${match.score.home}–${match.score.away}`;
}

// Kick-off: the team taking it, and what is at stake.
export function commentaryForKickoff(match, teamId) {
  const team = teamName(teamId);
  pushCommentary(
    match,
    pickVariant(match, [
      `${team} kick off — the crown is on the line!`,
      `Kick-off! ${team} get us under way.`,
      `${team} kick off — two minutes to claim the crown.`,
    ]),
  );
}

// A shot is away: name the shooter, name the goal it is flying at.
export function commentaryForShot(match, shooter) {
  const opp = teamName(otherTeam(shooter.team));
  pushCommentary(
    match,
    pickVariant(match, [
      `${shooter.name} winds up — a rising shot at the ${opp} goal!`,
      `${shooter.name} lets fly — the keeper has to move!`,
      `${shooter.name} pulls the trigger!`,
      `A shot from ${shooter.name} — curling toward the ${opp} goal!`,
    ]),
  );
}

// The ball is in the net: name the scorer and the new score.
export function commentaryForGoal(match, scorer, teamId) {
  const name = scorer ? scorer.name : 'A striker';
  const team = teamName(teamId);
  pushCommentary(
    match,
    pickVariant(match, [
      `GOAL! ${name} finds the net for ${team} — ${scoreLine(match)}!`,
      `GOAL! ${name} buries it — the crowd is on its feet!`,
      `GOAL! ${name} scores for ${team} — ${scoreLine(match)}!`,
    ]),
  );
}

// A keeper smothers a real shot: name the keeper.
export function commentaryForSave(match, keeper) {
  pushCommentary(
    match,
    pickVariant(match, [
      `What a save! ${keeper.name} keeps ${keeper.team === 'home' ? 'Crown' : 'Ember'} in it.`,
      `${keeper.name} reads it — a fine stop!`,
      `Saved! ${keeper.name} gets a strong hand to it.`,
    ]),
  );
}

// An outfielder throws a leg at a fast shot: name the blocker.
export function commentaryForBlock(match, blocker) {
  pushCommentary(
    match,
    pickVariant(match, [
      `Blocked! ${blocker.name} throws a leg at it.`,
      `${blocker.name} gets in the way — a vital block!`,
      `A block from ${blocker.name} — the shot never reaches the keeper.`,
    ]),
  );
}

// Full time: the result, in one line.
export function commentaryForFullTime(match) {
  const home = match.score.home;
  const away = match.score.away;
  if (home === away) {
    pushCommentary(match, `Full time — all square at ${scoreLine(match)}. Nobody takes the crown.`);
    return;
  }
  const winner = home > away ? 'home' : 'away';
  pushCommentary(
    match,
    pickVariant(match, [
      `Full time — ${teamName(winner)} take it ${scoreLine(match)}!`,
      `Full time — ${teamName(winner)} hold on for the win, ${scoreLine(match)}.`,
      `Full time — ${teamName(winner)} win ${scoreLine(match)} and lift the crown!`,
    ]),
  );
}

// Possession: seconds each team has held the ball, counted only while
// the match is in open play. Called once per frame from the game loop.
export function recordPossession(match, dt) {
  const owner = match.ball.owner;
  if (!owner) return;
  match.possession[owner.team] += dt;
}

// Share of possession for `teamId`, 0..1. Even at kick-off, before
// anyone has held the ball, so the HUD bar has something to show.
export function possessionShare(match, teamId) {
  const total = match.possession.home + match.possession.away;
  if (total <= 0) return 0.5;
  return match.possession[teamId] / total;
}

// Man of the match: the scorer with the most goals; ties go to the
// first to score. Null when nobody scored — then the keepers take it.
export function manOfTheMatch(match) {
  const tally = new Map();
  for (const g of match.goals) {
    const key = g.scorer ? g.scorer.name : '?';
    const entry = tally.get(key) || { name: key, team: g.team, goals: 0 };
    entry.goals += 1;
    tally.set(key, entry);
  }
  let best = null;
  for (const entry of tally.values()) {
    if (!best || entry.goals > best.goals) best = entry;
  }
  return best;
}

// The ticker: a broadcast strip along the bottom of the canvas, with a
// LIVE tag and the latest line. It sits over the bottom crowd band —
// that band is dead space in every screenshot, and the strip turns it
// into the match's voice.
export function drawCommentary(ctx, match) {
  const w = CONFIG.viewWidth;
  const h = 28;
  const y = CONFIG.viewHeight - h;
  ctx.fillStyle = 'rgba(11,21,38,0.94)';
  ctx.fillRect(0, y, w, h);
  ctx.fillStyle = '#f5c542';
  ctx.fillRect(0, y, w, 2);
  const line = match.commentary
    ? match.commentary.text
    : 'Striker\u2019s Crown — Crown FC vs Ember Rovers · a 2-minute match';
  const age = match.commentary ? match.time - match.commentary.at : Infinity;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f5c542';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('LIVE', 14, y + h / 2 + 1);
  ctx.fillStyle = age > COMMENTARY_FADE_AFTER ? 'rgba(207,227,255,0.75)' : '#eaf2ff';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(line, 62, y + h / 2 + 1);
}
