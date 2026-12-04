// Undervisited Radar: rank the Roblox games under 25,000 visits most likely
// to pass 100,000 visits within the 30 days after the snapshot.
//
// How it works (fitted on the kit's 12 public practice snapshots):
// Each eligible game gets a score from its own 14-day history. The daily
// counts are noisy and one-day spikes fade within days, so the recent level
// is the median of the last 7 days (a spike cannot lift a median). The
// growth rate is the slope of log(daily+1) over the non-zero days, trusted
// only as far as that log-line fits (R^2); the score projects the level
// forward 30 days at that trusted rate. Young games get a bonus (new
// launches break out far more often than old ones), and a game's share of
// visits that became favorites plus its session length measure staying
// power. The week's kind shows in the platform's own drift: when the whole
// platform is flat or falling, nothing breaks out, so the answer is an
// empty list (the only way to pass a no-breakout week). Otherwise the
// number of picks follows how hot the week's top scores run: viral weeks
// take 10, normal weeks 6, quiet weeks 3, because a wrong pick costs
// points by pushing real breakouts down and widening the denominator.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

type Game = {
  id: string;
  visits: number;
  favorites: number;
  avg_session_min: number;
  days_since_release: number;
  daily_visits: number[];
};

function median(a: number[]): number {
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function gameScore(g: Game): number {
  const d = g.daily_visits;
  const n = d.length;
  const nz = d.map((x, i) => (x > 0 ? i : -1)).filter((i) => i >= 0);
  let rate = 0;
  let r2 = 0;
  if (nz.length >= 3) {
    const xs = nz;
    const ys = nz.map((i) => Math.log(d[i] + 1));
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
    const my = ys.reduce((a, b) => a + b, 0) / ys.length;
    let den = 0;
    let num = 0;
    for (let k = 0; k < xs.length; k++) {
      den += (xs[k] - mx) * (xs[k] - mx);
      num += (xs[k] - mx) * (ys[k] - my);
    }
    rate = den ? num / den : 0;
    let ssTot = 0;
    let ssRes = 0;
    for (let k = 0; k < xs.length; k++) {
      ssTot += (ys[k] - my) * (ys[k] - my);
      const fit = my + rate * (xs[k] - mx);
      ssRes += (ys[k] - fit) * (ys[k] - fit);
    }
    r2 = ssTot > 0 ? 1 - ssRes / ssTot : 0;
  }
  const level = median(d.slice(-7));
  const r = Math.max(-0.1, Math.min(0.4, rate));
  const trust = nz.length >= 5 ? r2 : 0.3;
  const proj = Math.exp(r * 30 * trust);
  const ageF = g.days_since_release <= 10 ? 1 : g.days_since_release <= 40 ? 0.7 : 0.5;
  const fav = g.favorites / Math.max(g.visits, 1);
  const qual = 1 + fav * 2 + (g.avg_session_min - 10) / 50;
  return level * Math.sqrt(proj) * ageF * qual;
}

function main(): void {
  const inDir = "/input";
  const outDir = "/output";
  const files = readdirSync(inDir).filter((f) => f.endsWith(".in"));
  if (files.length === 0) throw new Error("no .in file in /input");
  const inFile = files[0];
  const id = inFile.replace(/\.in$/, "");
  const snap = JSON.parse(readFileSync(join(inDir, inFile), "utf8"));
  const games: Game[] = snap.games;

  const scored: [number, string][] = [];
  for (const g of games) {
    if (g.visits >= 25000) continue;
    scored.push([gameScore(g), g.id]);
  }
  scored.sort((a, b) => b[0] - a[0]);

  let picks: string[] = [];
  let quiet = false;
  // Platform drift needs a full 14-day window; shorter snapshots (the
  // brief's 7-day example) skip the quiet-week test entirely.
  const n = Math.max(0, ...games.map((g) => g.daily_visits.length));
  if (n >= 14) {
    const tot: number[] = new Array(n).fill(0);
    for (const g of games) {
      for (let i = 0; i < g.daily_visits.length; i++) tot[i] += g.daily_visits[i] || 0;
    }
    const first = tot.slice(0, 7).reduce((a, b) => a + b, 0) / 7;
    const last = tot.slice(-7).reduce((a, b) => a + b, 0) / 7;
    const trend = first > 0 ? (last - first) / first : 0;
    quiet = trend < 0.075;
  }
  if (!quiet) {
    const top10mean =
      scored.length === 0
        ? 0
        : scored.slice(0, 10).reduce((a, b) => a + b[0], 0) / Math.min(10, scored.length);
    const k = top10mean > 6000 ? 10 : top10mean > 2500 ? 6 : 3;
    picks = scored.slice(0, k).map(([, id]) => id);
  }
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, id + ".out"), JSON.stringify({ ranked: picks }) + "\n", "utf8");
}

main();
