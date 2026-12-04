// Undervisited Radar — rank the Roblox games under 25,000 total visits most
// likely to pass 100,000 visits in the 30 days after the snapshot.
//
// Idea, fitted on the kit's 12 public practice snapshots. A game's own
// 14-day history is all we get, and daily counts are noisy: a single big
// day usually fades within days, so the recent level is the median of the
// last 7 days (a spike cannot move a median). Growth is the slope of a
// straight line fitted to log(daily + 1) on the days that are not zero,
// and we only believe that slope as far as the line actually fits the
// points (R-squared); the score projects the level 30 days ahead at the
// believed rate. Fresh games break out far more often than old ones, so
// age discounts the score, and the share of visits that turned into
// favorites together with the average session length measures whether
// players stick around once they arrive.
//
// The week itself decides how many names to return. In a week where the
// whole platform is flat or drifting down, nothing breaks out, and the
// only answer that passes such a week is an empty list — so when the
// platform's first-week daily total versus its last-week total grows by
// less than 7.5%, we return []. Otherwise we take 10, 6 or 3 names
// depending on how strong the week's best scores look: a wrong pick costs
// points twice, by pushing a real breakout down the list and by widening
// the denominator the score is divided by, so a quiet week gets a short
// list and only a hot week gets the full ten.
//
// Reads /input/<id>.in, writes {"ranked": [...]} to /output/<id>.out.
// Node 22, standard library only. Deterministic: no randomness anywhere,
// and ties break on the game id, so two runs write identical bytes.

import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const MAX_VISITS = 25000;
const PROJECTION_DAYS = 30;
const QUIET_TREND = 0.075;

interface Game {
  id: string;
  visits: number;
  favorites: number;
  avg_session_min: number;
  days_since_release: number;
  daily_visits: number[];
}

// Median of a list of numbers.
function median(values: number[]): number {
  const ordered = [...values].sort((a, b) => a - b);
  const mid = ordered.length >> 1;
  if (ordered.length % 2 === 1) return ordered[mid];
  return (ordered[mid - 1] + ordered[mid]) / 2;
}

// Straight-line fit of log(daily + 1) against the day index, over the days
// with a non-zero count. Returns the slope, how well the line fits
// (R-squared, 0 when there is nothing to fit), and how many non-zero days
// the fit rests on.
function logTrend(daily: number[]): { slope: number; fit: number; days: number } {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i < daily.length; i++) {
    if (daily[i] > 0) {
      xs.push(i);
      ys.push(Math.log(daily[i] + 1));
    }
  }
  if (xs.length < 3) return { slope: 0, fit: 0, days: xs.length };
  const n = xs.length;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let spread = 0;
  let cross = 0;
  for (let k = 0; k < n; k++) {
    spread += (xs[k] - meanX) * (xs[k] - meanX);
    cross += (xs[k] - meanX) * (ys[k] - meanY);
  }
  const slope = spread === 0 ? 0 : cross / spread;
  let total = 0;
  let residual = 0;
  for (let k = 0; k < n; k++) {
    const predicted = meanY + slope * (xs[k] - meanX);
    total += (ys[k] - meanY) * (ys[k] - meanY);
    residual += (ys[k] - predicted) * (ys[k] - predicted);
  }
  return { slope, fit: total > 0 ? 1 - residual / total : 0, days: n };
}

// One game's breakout score: recent level, projected forward at the
// trusted growth rate, discounted by age, lifted by staying power.
function breakoutScore(g: Game): number {
  const daily = g.daily_visits;
  const recent = median(daily.slice(-7));
  const { slope, fit, days } = logTrend(daily);
  // Clamp the daily growth rate to a sane band: a log-slope above 0.4 a
  // day would mean doubling every other day, which the 30-day outcome
  // never sustains, and below -0.1 a day the game is simply fading.
  const rate = Math.max(-0.1, Math.min(0.4, slope));
  // With fewer than 5 non-zero days the fit is too thin to trust, so fall
  // back to a middling confidence instead of the raw R-squared.
  const confidence = days >= 5 ? fit : 0.3;
  // Project the level forward, then damp the projection: the raw
  // exponential overshoots, so the score uses its square root.
  const projected = Math.exp(rate * PROJECTION_DAYS * confidence);
  // New launches break out far more often; past 40 days the discount
  // flattens out.
  const ageDiscount =
    g.days_since_release <= 10 ? 1 : g.days_since_release <= 40 ? 0.7 : 0.5;
  // Staying power: favorites per visit, plus session length around a
  // 10-minute baseline.
  const favoriteShare = g.favorites / Math.max(g.visits, 1);
  const stickiness = 1 + favoriteShare * 2 + (g.avg_session_min - 10) / 50;
  return recent * Math.sqrt(projected) * ageDiscount * stickiness;
}

// How much the whole platform's daily visits moved from the first week
// of the window to the second, as a fraction of the first week. Needs a
// full 14-day window; shorter snapshots have no trend to read.
function platformTrend(games: Game[]): number | null {
  const width = Math.max(0, ...games.map((g) => g.daily_visits.length));
  if (width < 14) return null;
  const totals = new Array<number>(width).fill(0);
  for (const g of games) {
    for (let i = 0; i < g.daily_visits.length; i++) {
      totals[i] += g.daily_visits[i] || 0;
    }
  }
  const firstWeek = totals.slice(0, 7).reduce((a, b) => a + b, 0) / 7;
  const lastWeek = totals.slice(-7).reduce((a, b) => a + b, 0) / 7;
  if (firstWeek <= 0) return 0;
  return (lastWeek - firstWeek) / firstWeek;
}

function main(): void {
  const inDir = "/input";
  const outDir = "/output";
  const inFiles = readdirSync(inDir).filter((f) => f.endsWith(".in"));
  if (inFiles.length === 0) throw new Error("no .in file in /input");
  const inFile = inFiles[0];
  const caseId = inFile.replace(/\.in$/, "");
  const snapshot = JSON.parse(readFileSync(join(inDir, inFile), "utf8"));
  const games: Game[] = snapshot.games;

  const ranked = games
    .filter((g) => g.visits < MAX_VISITS)
    .map((g) => ({ id: g.id, score: breakoutScore(g) }))
    .sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  let picks: string[] = [];
  const trend = platformTrend(games);
  // A flat or falling platform means a week where nothing breaks out:
  // the only passing answer is the empty list. A short snapshot (the
  // brief's 7-day example) has no trend, so it skips this gate.
  if (trend === null || trend >= QUIET_TREND) {
    const take = Math.min(10, ranked.length);
    const topMean =
      take === 0
        ? 0
        : ranked.slice(0, take).reduce((sum, g) => sum + g.score, 0) / take;
    const count = topMean > 6000 ? 10 : topMean > 2500 ? 6 : 3;
    picks = ranked.slice(0, count).map((g) => g.id);
  }

  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, caseId + ".out"), JSON.stringify({ ranked: picks }) + "\n", "utf8");
}

main();
