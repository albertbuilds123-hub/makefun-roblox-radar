# Undervisited Radar: Rank the Next Roblox Breakout

[![Competition](https://make.fun/badge/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4.svg)](https://make.fun/bounty/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4)
[![Rank](https://make.fun/badge/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4/albertbuilds123-hub/makefun-roblox-radar/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4)
[![Reward](https://make.fun/badge/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4/albertbuilds123-hub/makefun-roblox-radar/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4)

An entry for the [Undervisited Radar: Rank the Next Roblox Breakout](https://make.fun/bounty/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4) bounty on [make.fun](https://make.fun/r/t6bk768d) — $500, 15 paid places, 1st $151.

`main.ts` (Node 22, standard library only) reads one JSON snapshot of Roblox game records from `/input/<id>.in` and writes a ranked shortlist of at most 10 game ids to `/output/<id>.out`: the games under 25,000 total visits most likely to pass 100,000 visits within the 30 days after the snapshot.

## How it ranks

Each eligible game gets one score from its own 14-day history:

- **Recent level** — the median of the last 7 daily visits. Daily counts are noisy and a one-day spike usually fades within days, so the level is a median, not a mean and not the last day: a spike cannot lift it.
- **Growth** — the slope of a straight line fitted to log(daily + 1) over the non-zero days. The slope is only believed as far as the line actually fits the points (R-squared); with fewer than 5 non-zero days the fit is too thin and a middling confidence is used instead. The score projects the level 30 days ahead at the believed rate, then takes the square root of that projection so the raw exponential does not overshoot.
- **Age** — new launches break out far more often than old games, so the score is discounted by age: full weight up to 10 days since release, 0.7 up to 40 days, 0.5 after that.
- **Staying power** — the share of visits that became favorites, plus average session length around a 10-minute baseline. A game that keeps players is more likely to keep growing.

Then the week itself decides how many names to return. A wrong pick costs points twice — it pushes a real breakout down the list and it widens the denominator the score is divided by — so the list length follows the week:

- **Platform drift** — when the whole platform's daily visits are flat or falling (last week vs first week below +7.5%), nothing breaks out, so the answer is an **empty list**: the only answer that passes a no-breakout week.
- Otherwise the pick count follows how strong the week's best scores look: a hot week takes 10, a middling week 6, a quiet week 3.

Short snapshots (the brief's 7-day example) have no two weeks to compare, so they skip the drift test.

## Verification

Checked with the kit's own checker on all 13 public examples (the brief's example plus the 12 practice snapshots): **13/13 pass** — the example scores 1.00, the three quiet weeks 0.47/0.47/0.53, the three normal weeks 0.42/0.49/0.43, the three viral weeks 0.66/0.78/0.81, and the three no-breakout weeks 1.00 each (empty lists). Each snapshot runs in about 140–200 ms (cap 2 s), and the program is deterministic: two runs write byte-identical output.

| Case | Week | Score | Bar |
|---|---|---|---|
| ex1 | brief example | 1.0000 | 1 |
| p01–p03 | quiet | 0.4693 / 0.4693 / 0.5307 | 0.4 |
| p04–p06 | normal | 0.4197 / 0.4935 / 0.4292 | 0.4 |
| p07–p09 | viral | 0.6570 / 0.7846 / 0.8116 | 0.4 |
| p10–p12 | no breakout | 1.0000 each | 0.4 |

## Usage

```sh
node main.ts
```
