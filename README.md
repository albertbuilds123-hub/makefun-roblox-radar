# Undervisited Radar: Rank the Next Roblox Breakout

[![Competition](https://make.fun/badge/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4.svg)](https://make.fun/bounty/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4)
[![Rank](https://make.fun/badge/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4/albertbuilds123-hub/makefun-roblox-radar/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4)
[![Reward](https://make.fun/badge/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4/albertbuilds123-hub/makefun-roblox-radar/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4)

An entry for the [Undervisited Radar: Rank the Next Roblox Breakout](https://make.fun/bounty/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4) bounty on [make.fun](https://make.fun/r/t6bk768d) — $500, 15 paid places, 1st $151.

`main.ts` (Node 22, standard library only) reads one JSON snapshot of Roblox game records from `/input/<id>.in` and writes a ranked shortlist of at most 10 game ids to `/output/<id>.out`: the games under 25,000 total visits most likely to pass 100,000 visits within the 30 days after the snapshot.

## How it ranks

Each eligible game gets a score from its own 14-day history:

- **Recent level** — the median of the last 7 daily visits. Daily counts are noisy and one-day spikes fade within days, so a median (not a mean, not the last day) is the level a spike cannot lift.
- **Growth** — the slope of log(daily+1) over the non-zero days, trusted only as far as that log-line fits (R²). The score projects the level forward 30 days at that trusted rate.
- **Age** — young games get a bonus (new launches break out far more often than old ones).
- **Staying power** — the share of visits that became favorites, plus average session length.

Then the week's kind decides how many to pick, because a wrong pick costs points by pushing real breakouts down and widening the denominator:

- **Platform drift** — when the whole platform's daily visits are flat or falling (first-week vs last-week trend below +7.5%), nothing breaks out, so the answer is an **empty list** (the only way to pass a no-breakout week).
- Otherwise the pick count follows how hot the week's top scores run: viral weeks take 10, normal weeks 6, quiet weeks 3.

Short snapshots (the brief's 7-day example) skip the drift test, since a 7-day window cannot be split into two weeks.

## Verification

Checked with the kit's own checker on all 13 public examples (the brief's example plus the 12 practice snapshots): **13/13 pass** — ex1 scores 1.00, the three quiet weeks 0.47/0.47/0.53, the three normal weeks 0.42/0.49/0.43, the three viral weeks 0.66/0.78/0.81, and the three no-breakout weeks 1.00 each (empty lists). Runs in ~150 ms per snapshot (cap 2 s) and is deterministic: two runs write byte-identical output.

## Usage

```sh
node main.ts
```
