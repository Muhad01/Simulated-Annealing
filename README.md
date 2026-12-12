# Simulated Annealing for Last-Mile Delivery Routing

CS-370 Artificial Intelligence (Local Search) group presentation, built as an interactive website.

A single delivery rider leaves a depot, makes evening drop-offs, and returns, all during peak-hour traffic. Checking every possible order is impossible (N! orders for N stops), so we use **Simulated Annealing (SA)** to find a short, traffic-aware loop.

## What the site covers

1. **Optimization algorithm:** the real-world problem, why brute force fails (25 stops give 25! ≈ 1.6 × 10²⁵ visiting orders), and how SA escapes local optima.
2. **Problem formulation:** route representation, the 2-Opt neighbor move, the cost function, and the cooling schedule.
3. **Live demo:** random start, hill climbing and SA running in the browser, one at a time or side by side.
4. **Results:** a 25-stop simulated test run from our slides, comparing random, hill climbing, and SA.
5. **Q&A:** common questions about λ, α, brute force, and the 2-Opt move.

## Problem formulation

**State.** A route `[D, C1, C2, ..., CN, D]` that starts and ends at the depot `D`. With N stops there are N! visiting orders, or N!/2 distinct loops, since a loop costs the same driven either way.

**Neighbor (2-Opt).** Delete two edges and reconnect the route by reversing the stops between them, for example `D → C1 → C2 → C3 → C4 → D` becomes `D → C1 → C4 → C3 → C2 → D`. On a straight-line map, two crossing edges can always be uncrossed this way to make the route shorter.

**Cost (minimize).**

```
Cost(S) = Σ Distance(Ci, Ci+1) + λ · TrafficPenalty
```

The first term is total road distance, including the return to `D`. The penalty adds cost for congested segments, and λ sets how much traffic counts compared to distance.

**Acceptance rule (Metropolis).** Let Δ be the new cost minus the current cost. A shorter route (Δ < 0) is always accepted. A longer one is accepted with probability `P = e^(−Δ/T)`, so worse moves are common while T is high and rare as it cools.

**Cooling schedule.** One 2-Opt try per temperature step, then `T ← α · T`, until T drops below the stop value.

| Parameter | Slides | Demo default | Role |
|---|---|---|---|
| T₀ | 1000 | 1000 | Hot enough early on to accept worse routes and escape bad loops |
| α | 0.995 | 0.9999 | Cooling rate: each step, T ← α · T |
| Stop | T < 0.1 | T < 0.1 | The route has settled |
| Steps | 1,838 | 92,099 | Number of 2-Opt tries (one per temperature step) |

**Why the demo uses α = 0.9999.** With the slide value α = 0.995, SA gets only 1,838 tries. A typical 2-Opt move changes the cost by about 3, and T stays above 10 until step 919, so roughly the first half of the run accepts almost every move (a random walk). Over 30 test maps that gave an average cost of 44.1 for SA versus 39.8 for hill climbing. Cooling more slowly gives SA time to explore and then settle: at α = 0.999 SA won on 25 of 30 maps, and at α = 0.9999 on 9 of 10. The slide value can still be typed into the demo's settings.

## Live demo

Everything in the demo is computed live in the browser by the algorithms in [`lib/sa.ts`](lib/sa.ts). Nothing is pre-recorded.

**Tabs**

- **Random start:** a rider drives the shuffled starting route stop by stop. It does no search; hill climbing and SA both begin from this exact route.
- **Hill climbing:** tries random 2-Opt moves and keeps only those that make the route shorter. It stops after a set number of failed tries in a row (the "patience").
- **Simulated annealing:** the full algorithm above, with temperature, step count, uphill moves kept, and best cost shown live.
- **Compare:** tick two or three methods and run them side by side from the same start. Each gets its own animated map, and they share one cost-vs-moves chart and a results table (distance, cost, moves tried, compute time, % shorter than random). For SA the chart shows best-so-far as a solid line and the current cost faintly behind it.

**Seeing the algorithm work**

- The two dark edges on the map are the new edges created by the latest accepted 2-Opt move.
- A "Latest 2-Opt try" box under the chart shows each decision, for example `Δ = +0.57, T = 14.9, P = e^(−Δ/T) = 0.962 → accepted`. Hill climbing shows `Δ = +10.08 → rejected (not shorter)`.
- Every run picks its moves with a new random seed, so results change from run to run. The map and the random start stay the same until you press **New stops**.

**Settings**

The fields shown follow the selected method: SA settings appear only when SA is selected, hill climbing's patience only when hill climbing is selected.

| Setting | Accepts |
|---|---|
| T₀ | any number above the stop temperature |
| α | between 0 and 1 (not equal) |
| Stop when T < | above 0 and below T₀ |
| Hill climbing patience | whole number, 1 or more |
| Number of stops | whole number, 3 – 200 |

Invalid values are flagged and not applied; the demo keeps the last valid settings. The settings panel estimates how long an SA run will take, long runs can be stopped at any time, and **Reset to default values** restores the defaults. The **λ** slider appears only for hill climbing and SA, the methods that minimize the cost function.

## Sample results (25 stops, simulated)

These numbers come from our slides, not from the live demo, so they don't change between visits.

| Method | Distance | Notes |
|---|---|---|
| Random route | 68.4 km | ~135 min |
| Hill climbing | 47.2 km | Stuck in a local optimum |
| Simulated annealing | 39.1 km | ~72 min, found in 0.18 s |

SA's route is **42.8% shorter** than the random one. This is a simulated test run, not live courier data.

## How we checked it

- **Acceptance rule:** over 200 runs, the observed acceptance rate of uphill moves matched the predicted `e^(−Δ/T)` in every probability band (for example predicted 0.502, observed 0.508).
- **Random start:** a Fisher–Yates shuffle. 10,000 routes were all valid (every stop exactly once), and all 24 orders of a 4-stop route appeared equally often (chi² = 21.9, below the 35.2 limit at 95%).
- **Distance:** recomputing the default map's random route independently gives the same 103.498 km the site shows (25 stops plus the return leg).
- **Sources:** the acceptance rule follows Metropolis et al. (1953) as adapted by Kirkpatrick, Gelatt and Vecchi (1983); the 2-Opt move and the (n−1)!/2 tour count follow standard TSP references.

## Run locally

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## Tech

Next.js (App Router), React, TypeScript, Framer Motion. The algorithms are in [`lib/sa.ts`](lib/sa.ts) and the demo is [`components/Demo.tsx`](components/Demo.tsx).

## Project structure

```
app/          page layout, global styles
components/   sections, animations, and the live demo
lib/sa.ts     simulated annealing, 2-Opt, hill climbing, cost function, random start
```
