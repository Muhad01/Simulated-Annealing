// Simulated Annealing for a single-rider delivery loop.
// Stop 0 is the depot D. A route is a permutation of the customer indices 1..N;
// the full tour is [D, ...route, D].

export type Pt = { x: number; y: number };
export type Zone = { x: number; y: number; r: number };

export const MAP_W = 10; // km
export const MAP_H = 6.5; // km

export const T0 = 1000;
export const ALPHA = 0.995;
export const T_MIN = 0.1;
export const MOVES_PER_T = 60; // 2-Opt attempts at each temperature level

// Small seeded PRNG so a given seed always gives the same map.
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeMap(n: number, seed: number) {
  const r = rng(seed);
  const pts: Pt[] = [{ x: MAP_W / 2, y: MAP_H / 2 }];
  for (let i = 0; i < n; i++) {
    pts.push({ x: 0.4 + r() * (MAP_W - 0.8), y: 0.4 + r() * (MAP_H - 0.8) });
  }
  const zones: Zone[] = [];
  for (let i = 0; i < 3; i++) {
    zones.push({ x: 1.5 + r() * (MAP_W - 3), y: 1.2 + r() * (MAP_H - 2.4), r: 0.8 + r() * 0.6 });
  }
  return { pts, zones };
}

function inZone(x: number, y: number, zones: Zone[]) {
  for (const z of zones) if ((x - z.x) ** 2 + (y - z.y) ** 2 < z.r * z.r) return true;
  return false;
}

// Distance of one leg, plus how many km of it run through congested zones.
function leg(a: Pt, b: Pt, zones: Zone[]) {
  const d = Math.hypot(a.x - b.x, a.y - b.y);
  const samples = 8;
  let inside = 0;
  for (let s = 0; s < samples; s++) {
    const t = (s + 0.5) / samples;
    if (inZone(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, zones)) inside++;
  }
  return { d, p: (d * inside) / samples };
}

export function evaluate(route: number[], pts: Pt[], zones: Zone[], lambda: number) {
  let dist = 0;
  let penalty = 0;
  let prev = 0;
  for (let i = 0; i <= route.length; i++) {
    const next = i < route.length ? route[i] : 0;
    const l = leg(pts[prev], pts[next], zones);
    dist += l.d;
    penalty += l.p;
    prev = next;
  }
  return { dist, penalty, cost: dist + lambda * penalty };
}

export function randomRoute(n: number, r: () => number) {
  const route = Array.from({ length: n }, (_, i) => i + 1);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [route[i], route[j]] = [route[j], route[i]];
  }
  return route;
}

// 2-Opt move: reverse the slice route[i..j].
export function twoOpt(route: number[], r: () => number) {
  let i = Math.floor(r() * route.length);
  let j = Math.floor(r() * route.length);
  if (i === j) j = (j + 1) % route.length;
  if (i > j) [i, j] = [j, i];
  const next = route.slice();
  while (i < j) {
    [next[i], next[j]] = [next[j], next[i]];
    i++;
    j--;
  }
  return next;
}

// Greedy hill climbing with the same move: accept only improvements,
// stop after `patience` failed attempts in a row.
export function hillClimb(start: number[], pts: Pt[], zones: Zone[], lambda: number, seed: number, patience = 400) {
  const r = rng(seed);
  let route = start;
  let cost = evaluate(route, pts, zones, lambda).cost;
  let fails = 0;
  while (fails < patience) {
    const cand = twoOpt(route, r);
    const c = evaluate(cand, pts, zones, lambda).cost;
    if (c < cost) {
      route = cand;
      cost = c;
      fails = 0;
    } else fails++;
  }
  return route;
}

export type SAState = {
  route: number[];
  cost: number;
  best: number[];
  bestCost: number;
  T: number;
  step: number;
  uphill: number;
  history: { cost: number; T: number }[];
  done: boolean;
};

export function initSA(start: number[], pts: Pt[], zones: Zone[], lambda: number): SAState {
  const cost = evaluate(start, pts, zones, lambda).cost;
  return { route: start, cost, best: start, bestCost: cost, T: T0, step: 0, uphill: 0, history: [{ cost, T: T0 }], done: false };
}

// Run `levels` temperature levels. Mutates and returns the state.
export function stepSA(s: SAState, levels: number, pts: Pt[], zones: Zone[], lambda: number, r: () => number) {
  for (let k = 0; k < levels && !s.done; k++) {
    for (let m = 0; m < MOVES_PER_T; m++) {
      const cand = twoOpt(s.route, r);
      const c = evaluate(cand, pts, zones, lambda).cost;
      const delta = c - s.cost;
      if (delta < 0 || r() < Math.exp(-delta / s.T)) {
        if (delta > 0) s.uphill++;
        s.route = cand;
        s.cost = c;
        if (c < s.bestCost) {
          s.best = cand;
          s.bestCost = c;
        }
      }
    }
    s.T *= ALPHA;
    s.step++;
    s.history.push({ cost: s.cost, T: s.T });
    if (s.T < T_MIN) s.done = true;
  }
  return s;
}

export const TOTAL_LEVELS = Math.ceil(Math.log(T_MIN / T0) / Math.log(ALPHA));
