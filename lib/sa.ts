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
export type SAParams = { T0: number; alpha: number; tMin: number };
export const DEFAULT_SA: SAParams = { T0, alpha: ALPHA, tMin: T_MIN };

// Number of temperature levels until T drops below tMin.
export function totalLevels(p: SAParams) {
  return Math.ceil(Math.log(p.tMin / p.T0) / Math.log(p.alpha));
}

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


export type Move = { i: number; j: number }; // positions in the route, 0-based

// 2-Opt move: reverse the slice route[i..j]. Returns the new route and which slice was reversed.
export function twoOpt(route: number[], r: () => number) {
  let i = Math.floor(r() * route.length);
  let j = Math.floor(r() * route.length);
  if (i === j) j = (j + 1) % route.length;
  if (i > j) [i, j] = [j, i];
  const move: Move = { i, j };
  const next = route.slice();
  while (i < j) {
    [next[i], next[j]] = [next[j], next[i]];
    i++;
    j--;
  }
  return { route: next, move };
}

// Greedy hill climbing with the same 2-Opt move: accept only improvements,
// stop after `patience` failed attempts in a row.
export const HC_PATIENCE = 400;

export type HCState = {
  route: number[];
  cost: number;
  attempts: number;
  improvements: number;
  fails: number;
  patience: number;
  lastMove: Move | null;
  last: { delta: number; accepted: boolean } | null; // latest 2-Opt try
  history: { moves: number; cost: number }[]; // cost after each improvement, with tries so far
  done: boolean;
};

export function initHC(start: number[], pts: Pt[], zones: Zone[], lambda: number, patience = HC_PATIENCE): HCState {
  const cost = evaluate(start, pts, zones, lambda).cost;
  return { route: start, cost, attempts: 0, improvements: 0, fails: 0, patience, lastMove: null, last: null, history: [{ moves: 0, cost }], done: false };
}

// Try `tries` 2-Opt moves. Mutates and returns the state.
export function stepHC(s: HCState, tries: number, pts: Pt[], zones: Zone[], lambda: number, r: () => number) {
  for (let k = 0; k < tries && !s.done; k++) {
    const cand = twoOpt(s.route, r);
    const c = evaluate(cand.route, pts, zones, lambda).cost;
    s.attempts++;
    s.last = { delta: c - s.cost, accepted: c < s.cost };
    if (c < s.cost) {
      s.route = cand.route;
      s.cost = c;
      s.fails = 0;
      s.improvements++;
      s.lastMove = cand.move;
      s.history.push({ moves: s.attempts, cost: c });
    } else if (++s.fails >= s.patience) s.done = true;
  }
  return s;
}

export function hillClimb(start: number[], pts: Pt[], zones: Zone[], lambda: number, seed: number, patience = HC_PATIENCE) {
  const s = initHC(start, pts, zones, lambda, patience);
  const r = rng(seed);
  while (!s.done) stepHC(s, 1000, pts, zones, lambda, r);
  return s.route;
}

export type SAState = {
  route: number[];
  cost: number;
  best: number[];
  bestCost: number;
  T: number;
  step: number; // 2-Opt tries so far; T is cooled once after each
  uphill: number;
  lastMove: Move | null;
  // Latest 2-Opt try: cost change, temperature, acceptance probability e^(-delta/T), and the outcome.
  last: { delta: number; T: number; p: number; accepted: boolean } | null;
  history: { step: number; cost: number; best: number; T: number }[]; // thinned to stay under HISTORY_MAX points
  stride: number;
  done: boolean;
};

const HISTORY_MAX = 1000;

export function initSA(start: number[], pts: Pt[], zones: Zone[], lambda: number, p: SAParams = DEFAULT_SA): SAState {
  const cost = evaluate(start, pts, zones, lambda).cost;
  return {
    route: start, cost, best: start, bestCost: cost, T: p.T0, step: 0, uphill: 0, lastMove: null, last: null,
    history: [{ step: 0, cost, best: cost, T: p.T0 }], stride: 1, done: false,
  };
}

// Try up to `maxMoves` 2-Opt moves. After each try, cool T by alpha; stop once T < tMin. Mutates and returns the state.
export function stepSA(s: SAState, maxMoves: number, pts: Pt[], zones: Zone[], lambda: number, r: () => number, p: SAParams = DEFAULT_SA) {
  for (let k = 0; k < maxMoves && !s.done; k++) {
    const cand = twoOpt(s.route, r);
    const c = evaluate(cand.route, pts, zones, lambda).cost;
    const delta = c - s.cost;
    const prob = delta < 0 ? 1 : Math.exp(-delta / s.T);
    const accepted = delta < 0 || r() < prob;
    s.last = { delta, T: s.T, p: prob, accepted };
    if (accepted) {
      if (delta > 0) s.uphill++;
      s.route = cand.route;
      s.cost = c;
      s.lastMove = cand.move;
      if (c < s.bestCost) {
        s.best = cand.route;
        s.bestCost = c;
      }
    }
    s.T *= p.alpha;
    s.step++;
    if (s.T < p.tMin) s.done = true;
    if (s.step % s.stride === 0 || s.done) {
      s.history.push({ step: s.step, cost: s.cost, best: s.bestCost, T: s.T });
      if (s.history.length > HISTORY_MAX) {
        s.history = s.history.filter((_, i) => i % 2 === 0 || i === s.history.length - 1);
        s.stride *= 2;
      }
    }
  }
  return s;
}

export const TOTAL_LEVELS = totalLevels(DEFAULT_SA);
