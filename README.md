# Simulated Annealing for Last-Mile Delivery Routing

CS-370 Artificial Intelligence (Local Search) group presentation, built as an interactive website.

A single delivery rider leaves a depot, makes evening drop-offs, and returns, all during peak-hour traffic. Checking every possible order is impossible (N! routes), so we use **Simulated Annealing (SA)** to find a short, traffic-aware loop.

## What the site covers

1. **Optimization algorithm:** the real-world problem, why brute force fails (25 stops ≈ 1.6 × 10²⁵ orderings), and how SA escapes local optima.
2. **Problem formulation:** route representation, the 2-Opt neighbor move, the cost function, and the cooling schedule.
3. **Results:** a 25-stop simulated test run comparing random, hill climbing, and SA.
4. **Live demo:** SA running in the browser on a random map with traffic zones.
5. **Q&A:** common questions about λ, α, and the choice of move.

## Problem formulation

**State.** A route `[D, C1, C2, ..., CN, D]` that starts and ends at the depot `D`.

**Neighbor (2-Opt).** Pick a segment of the route and reverse it, for example `D → C1 → C2 → C3 → C4 → D` becomes `D → C1 → C4 → C3 → C2 → D`. This removes paths that cross each other.

**Cost (minimize).**

```
Cost(S) = Σ Distance(Ci, Ci+1) + λ · TrafficPenalty
```

The first term is total road distance, including the return to `D`. The penalty adds cost for congested segments, and λ sets how much traffic counts compared to distance.

**Cooling schedule.**

| Parameter | Value | Role |
|---|---|---|
| T₀ | 1000 | Hot enough early on to accept worse routes and escape bad loops |
| α | 0.995 | Each step, T ← α · T |
| Stop | T < 0.1 | The route has settled |

## Sample results (25 stops, simulated)

| Method | Distance | Notes |
|---|---|---|
| Random route | 68.4 km | ~135 min |
| Hill climbing | 47.2 km | Stuck in a local optimum |
| Simulated annealing | 39.1 km | ~72 min, found in 0.18 s |

SA's route is **42.8% shorter** than the random one. These numbers come from a simulated test run, not live courier data.

## Live demo

The demo runs the same algorithm in your browser: T₀ = 1000, α = 0.995, stop at T < 0.1, with 60 2-Opt attempts at each temperature step. Each map is randomly generated, so its distances differ from the sample results above. Use the λ slider to see the route steer around traffic zones, and switch views to compare the random start, hill climbing, and SA. Under "Try your own values" you can change T₀, α, the stop temperature, the 2-Opt tries per temperature, hill climbing's patience, and the number of stops; "Reset to slide values" restores the defaults.

## Run locally

Requires Node.js 18 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## Tech

Next.js (App Router), React, TypeScript, Framer Motion. The SA logic is in [`lib/sa.ts`](lib/sa.ts).

## Project structure

```
app/          page layout, global styles
components/   sections, animations, and the live demo
lib/sa.ts     simulated annealing, 2-Opt, hill climbing, cost function
```
