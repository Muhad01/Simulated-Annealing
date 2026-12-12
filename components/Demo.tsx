"use client";
import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import {
  DEFAULT_SA, HC_PATIENCE, MAP_H, MAP_W,
  evaluate, initHC, initSA, makeMap, randomRoute, rng, stepHC, stepSA, totalLevels,
  type HCState, type Move, type Pt, type SAParams, type SAState, type Zone,
} from "@/lib/sa";

const S = 60; // px per km
const SA_FRAMES = 230; // a default-size SA run takes about this many animation frames
const FRAME_BUDGET_MS = 12; // max compute per frame, so the page stays responsive on big runs
const RANDOM_FRAMES_PER_LEG = 6;
const LEG_EVALS_PER_SEC = 8e6; // rough speed, measured on a laptop, for the time estimate

type Method = "random" | "hc" | "sa";
type Tab = Method | "compare";
const METHODS: Method[] = ["random", "hc", "sa"];
const NAME: Record<Method, string> = { random: "Random start", hc: "Hill climbing", sa: "Simulated annealing" };
const SHORT: Record<Method, string> = { random: "Random", hc: "Hill climbing", sa: "SA" };
const COLOR: Record<Method, string> = { random: "#c9b29b", hc: "#8a6a4f", sa: "#ea580c" };

type Settings = SAParams & { n: number; patience: number };
type Key = keyof Settings;
// Demo default α is slower than the slide value (0.995) so SA gets enough tries to beat hill climbing.
const DEFAULTS: Settings = { ...DEFAULT_SA, alpha: 0.9999, n: 25, patience: HC_PATIENCE };

const FIELDS: { key: Key; label: string; hint: string; group: Method | "map" }[] = [
  { key: "T0", label: "T₀ (start temperature)", hint: "any number above the stop temperature", group: "sa" },
  { key: "alpha", label: "α (cooling rate)", hint: "between 0 and 1, e.g. 0.995", group: "sa" },
  { key: "tMin", label: "Stop when T <", hint: "above 0 and below T₀", group: "sa" },
  { key: "patience", label: "Patience", hint: "fails in a row before stopping, 1 or more", group: "hc" },
  { key: "n", label: "Number of stops", hint: "whole number, 3 – 200", group: "map" },
];

const toTexts = (c: Settings) => Object.fromEntries(FIELDS.map((f) => [f.key, String(c[f.key])])) as Record<Key, string>;

// Checks the visible fields. Hidden fields use the settings already applied.
function validate(t: Record<Key, string>, applied: Settings, visible: Set<Key>) {
  const text = (k: Key) => (visible.has(k) ? t[k] : String(applied[k]));
  const v = Object.fromEntries(FIELDS.map((f) => [f.key, text(f.key).trim() === "" ? NaN : Number(text(f.key))])) as Settings;
  const e: Partial<Record<Key, string>> = {};
  const ok = (x: number) => Number.isFinite(x);
  if (!ok(v.T0) || v.T0 <= 0) e.T0 = "Must be a number above 0.";
  if (!ok(v.alpha) || v.alpha <= 0 || v.alpha >= 1) e.alpha = "Must be between 0 and 1 (not equal).";
  if (!ok(v.tMin) || v.tMin <= 0) e.tMin = "Must be a number above 0.";
  else if (ok(v.T0) && v.tMin >= v.T0) e.tMin = "Must be below T₀.";
  if (!Number.isInteger(v.patience) || v.patience < 1) e.patience = "Must be a whole number, 1 or more.";
  if (!Number.isInteger(v.n) || v.n < 3 || v.n > 200) e.n = "Must be a whole number from 3 to 200.";
  return { values: v, errors: e, valid: Object.keys(e).length === 0 };
}

function formatSeconds(sec: number) {
  if (sec < 1) return "under a second";
  if (sec < 90) return `about ${Math.round(sec)} s`;
  if (sec < 5400) return `about ${Math.round(sec / 60)} min`;
  return `about ${(sec / 3600).toFixed(1)} h`;
}

// Each run picks its 2-Opt moves and acceptance draws with a new random seed, so runs differ.
const newSeed = () => Math.floor(Math.random() * 2 ** 32);

const signed = (x: number) => `${x >= 0 ? "+" : "−"}${Math.abs(x).toFixed(2)}`;
const fmtT = (t: number) => (t >= 100 ? t.toFixed(0) : t >= 1 ? t.toFixed(1) : t.toPrecision(2));

function SADecision({ last }: { last: SAState["last"] }) {
  if (!last) return <>Waiting to start.</>;
  return (
    <>
      Δ = <b>{signed(last.delta)}</b>, T = <b>{fmtT(last.T)}</b>,{" "}
      {last.delta < 0 ? <>shorter, so P = 1</> : <>P = e<sup>−Δ/T</sup> = <b>{last.p.toFixed(3)}</b></>}
      {" "}→ <b className={last.accepted ? "ok" : "no"}>{last.accepted ? "accepted" : "rejected"}</b>
    </>
  );
}

function HCDecision({ last }: { last: HCState["last"] }) {
  if (!last) return <>Waiting to start.</>;
  return (
    <>
      Δ = <b>{signed(last.delta)}</b> → <b className={last.accepted ? "ok" : "no"}>{last.accepted ? "accepted (shorter)" : "rejected (not shorter)"}</b>
    </>
  );
}

function formatMs(ms: number) {
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(2)} s`;
}

function compact(n: number) {
  return n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}k` : String(Math.round(n));
}

// Runs `step(k)` in chunks until `target` units are done or `budgetMs` is used up. Returns [done, ms spent].
function runBudget(target: number, budgetMs: number, step: (k: number) => boolean): [boolean, number] {
  const t0 = performance.now();
  let n = 0;
  let done = false;
  while (!done && n < target) {
    const k = Math.min(250, target - n);
    done = step(k);
    n += k;
    if (performance.now() - t0 > budgetMs) break;
  }
  return [done, performance.now() - t0];
}

type Run = {
  key: string;
  pts: Pt[];
  zones: Zone[];
  start: number[];
  sa: SAState;
  hc: HCState;
  rSA: () => number;
  rHC: () => number;
  saMs: number;
  hcMs: number;
  legs: number; // random route: how many legs are drawn
  frame: number;
};

function RouteMap({ pts, zones, tour, color, dashed, edges = [], rider, lambda, title, caption }: {
  pts: Pt[]; zones: Zone[]; tour: number[]; color: string; dashed?: boolean; edges?: number[][];
  rider?: Pt | null; lambda: number; title?: string; caption?: React.ReactNode;
}) {
  const pointsAttr = tour.map((i) => `${pts[i].x * S},${pts[i].y * S}`).join(" ");
  return (
    <div className="map-box">
      {title && <div className="map-title"><i style={{ background: color }} />{title}</div>}
      <svg viewBox={`0 0 ${MAP_W * S} ${MAP_H * S}`} role="img" aria-label={`${title ?? "Delivery"} route map`}>
        <defs>
          <pattern id="g2" width={S} height={S} patternUnits="userSpaceOnUse">
            <path d={`M${S} 0H0V${S}`} fill="none" stroke="#f4e9db" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width={MAP_W * S} height={MAP_H * S} rx="12" fill="url(#g2)" />
        {zones.map((z, i) => (
          <g key={i}>
            <circle cx={z.x * S} cy={z.y * S} r={z.r * S} fill="#ea580c" opacity={0.06 + Math.min(lambda, 3) * 0.03} />
            <text x={z.x * S} y={z.y * S - z.r * S + 14} textAnchor="middle" fontSize="11" fill="#c2410c" opacity="0.8">traffic</text>
          </g>
        ))}
        <motion.polyline
          points={pointsAttr} fill="none" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round"
          stroke={color} strokeDasharray={dashed ? "6 4" : undefined}
          animate={{ points: pointsAttr }} transition={{ duration: 0 }}
        />
        {edges.map(([a, b], k) => (
          <line key={k} x1={pts[a].x * S} y1={pts[a].y * S} x2={pts[b].x * S} y2={pts[b].y * S}
            stroke="#2a1e14" strokeWidth="4" strokeLinecap="round" opacity="0.85" />
        ))}
        {pts.map((p, i) =>
          i === 0 ? (
            <g key={i}>
              <rect x={p.x * S - 11} y={p.y * S - 11} width="22" height="22" rx="5" fill="#2a1e14" />
              <text x={p.x * S} y={p.y * S + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#fffaf3">D</text>
            </g>
          ) : (
            <circle key={i} cx={p.x * S} cy={p.y * S} r="6" fill="#fff" stroke="#2a1e14" strokeWidth="1.8" />
          ),
        )}
        {rider && <circle cx={rider.x * S} cy={rider.y * S} r="8" fill="#ea580c" stroke="#fff" strokeWidth="3" />}
      </svg>
      {caption && <div className="map-caption">{caption}</div>}
    </div>
  );
}

export default function Demo() {
  const [seed, setSeed] = useState(7);
  const [lambda, setLambda] = useState(1);
  const [texts, setTexts] = useState(() => toTexts(DEFAULTS));
  const [cfg, setCfg] = useState<Settings>(DEFAULTS);
  const [tab, setTab] = useState<Tab>("sa");
  const [picked, setPicked] = useState<Record<Method, boolean>>({ random: true, hc: true, sa: true });
  const [running, setRunning] = useState(false);
  const [, setTick] = useState(0);

  const compare = tab === "compare";
  const active: Method[] = compare ? METHODS.filter((m) => picked[m]) : [tab];
  const has = (m: Method) => active.includes(m);
  const visible = new Set(FIELDS.filter((f) => f.group === "map" || has(f.group as Method)).map((f) => f.key));

  const N = cfg.n;
  const params: SAParams = { T0: cfg.T0, alpha: cfg.alpha, tMin: cfg.tMin };
  const levels = totalLevels(params);
  const totalMoves = levels; // one 2-Opt try per temperature step
  const check = validate(texts, cfg, visible);

  // Map, routes and search state are rebuilt in the same render whenever the inputs change,
  // so the map and the routes on it always have the same number of stops.
  const key = JSON.stringify([seed, lambda, cfg]);
  const runRef = useRef<Run | null>(null);
  if (!runRef.current || runRef.current.key !== key) {
    const { pts, zones } = makeMap(N, seed);
    const start = randomRoute(N, rng(seed * 31 + 1));
    runRef.current = {
      key, pts, zones, start,
      sa: initSA(start, pts, zones, lambda, params), hc: initHC(start, pts, zones, lambda, cfg.patience),
      rSA: rng(seed + 5), rHC: rng(seed + 99), saMs: 0, hcMs: 0, legs: N + 1, frame: 0,
    };
  }
  const R = runRef.current;
  const { pts, zones, start } = R;

  const reset = (m: Method) => {
    if (m === "sa") { R.sa = initSA(start, pts, zones, lambda, params); R.rSA = rng(newSeed()); R.saMs = 0; }
    if (m === "hc") { R.hc = initHC(start, pts, zones, lambda, cfg.patience); R.rHC = rng(newSeed()); R.hcMs = 0; }
    if (m === "random") { R.legs = 0; R.frame = 0; }
  };

  const isDone = (m: Method) => (m === "sa" ? R.sa.done : m === "hc" ? R.hc.done : R.legs >= N + 1);
  const hasRun = (m: Method) => (m === "sa" ? R.sa.step > 0 : m === "hc" ? R.hc.attempts > 0 : true);

  // The run only depends on inputs that are locked while it is running.
  useEffect(() => {
    if (!running) return;
    let id = 0;
    const loop = () => {
      const searching = active.filter((m) => m !== "random" && !isDone(m));
      const budget = FRAME_BUDGET_MS / Math.max(1, searching.length);
      const saTarget = Math.max(1, Math.ceil(Math.min(totalMoves, 1e9) / SA_FRAMES));
      // Each method runs at its own pace so its animation is visible; the chart's x-axis is moves tried,
      // so the comparison does not depend on pace.
      const hcTarget = Math.max(12, Math.ceil(cfg.patience / 35));
      for (const m of searching) {
        if (m === "sa") R.saMs += runBudget(saTarget, budget, (k) => stepSA(R.sa, k, pts, zones, lambda, R.rSA, params).done)[1];
        if (m === "hc") R.hcMs += runBudget(hcTarget, budget, (k) => stepHC(R.hc, k, pts, zones, lambda, R.rHC).done)[1];
      }
      if (has("random") && R.legs < N + 1 && ++R.frame % RANDOM_FRAMES_PER_LEG === 0) R.legs++;
      setTick((t) => t + 1);
      if (active.every(isDone)) setRunning(false);
      else id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [running, R]);

  const run = () => {
    active.forEach(reset);
    setRunning(true);
  };

  const onField = (k: Key, value: string) => {
    const next = { ...texts, [k]: value };
    setTexts(next);
    const c = validate(next, cfg, visible);
    if (c.valid) setCfg(c.values);
  };

  const s = R.sa;
  const h = R.hc;
  const routeOf = (m: Method) => (m === "sa" ? (s.done ? s.best : s.route) : m === "hc" ? h.route : start);
  const evalOf = (m: Method) => (hasRun(m) ? evaluate(m === "sa" ? s.best : routeOf(m), pts, zones, lambda) : null);
  const movesOf = (m: Method) => (m === "sa" ? s.step : m === "hc" ? h.attempts : 0);
  const msOf = (m: Method) => (m === "sa" ? R.saMs : m === "hc" ? R.hcMs : 0);
  const randomE = evaluate(start, pts, zones, lambda);

  // Single view: the route on the map, the latest accepted 2-Opt move, and the rider for the random route.
  const single = compare ? null : tab;
  const tour = [0, ...routeOf(single ?? "random"), 0];
  const move: Move | null = running && single === "sa" ? s.lastMove : running && single === "hc" ? h.lastMove : null;
  // The 2-Opt move reversed route[i..j] = tour[i+1..j+1]; the two new edges are at its ends.
  const newEdges = move ? [[tour[move.i], tour[move.i + 1]], [tour[move.j + 1], tour[move.j + 2]]] : [];
  const drawn = single === "random" ? tour.slice(0, R.legs + 1) : tour;
  const rider = single === "random" && R.legs <= N ? pts[drawn[drawn.length - 1]] : null;

  // Compare view: each map shows its own live route, latest 2-Opt move and status.
  const mapFor = (m: Method) => {
    const t = [0, ...routeOf(m), 0];
    const mv = running ? (m === "sa" ? s.lastMove : m === "hc" ? h.lastMove : null) : null;
    const edges = mv ? [[t[mv.i], t[mv.i + 1]], [t[mv.j + 1], t[mv.j + 2]]] : [];
    const d = m === "random" ? t.slice(0, R.legs + 1) : t;
    const rd = m === "random" && R.legs <= N ? pts[d[d.length - 1]] : null;
    const caption =
      m === "sa" ? <>Step {s.step.toLocaleString()} / {levels.toLocaleString()} · <SADecision last={s.last} /></>
      : m === "hc" ? <>Try {h.attempts.toLocaleString()} · fails {h.fails}/{cfg.patience} · <HCDecision last={h.last} /></>
      : <>Stop {Math.min(R.legs, N)} / {N} · no search, just the shuffled order</>;
    return { tour: d, edges, rider: rd, caption };
  };
  let drivenKm = 0;
  for (let k = 1; k < drawn.length; k++) drivenKm += Math.hypot(pts[drawn[k - 1]].x - pts[drawn[k]].x, pts[drawn[k - 1]].y - pts[drawn[k]].y);

  // Chart: cost against 2-Opt moves tried, one line per method.
  const CW = 360, CH = 170, PADL = 4, PADB = 16;
  const lines: { m: Method; pts: { x: number; c: number }[]; faint?: boolean }[] = [];
  const chartMethods = active.filter((m) => m !== "random" || compare);
  let xMax = 1;
  if (has("sa")) xMax = Math.max(xMax, totalMoves);
  if (has("hc")) xMax = Math.max(xMax, h.attempts);
  for (const m of chartMethods) {
    if (m === "sa") {
      const p = s.history.map((e) => ({ x: e.step, c: e.cost }));
      if (hasRun("sa")) p.push({ x: movesOf("sa"), c: s.cost });
      if (compare) {
        // Current cost jumps around while T is high, so show it faintly behind the best-so-far line.
        const b = s.history.map((e) => ({ x: e.step, c: e.best }));
        if (hasRun("sa")) b.push({ x: movesOf("sa"), c: s.bestCost });
        lines.push({ m, pts: p, faint: true }, { m, pts: b });
      } else lines.push({ m, pts: p });
    } else if (m === "hc") {
      // Hill climbing's cost only changes on improvements, so draw it as steps.
      const p: { x: number; c: number }[] = [];
      h.history.forEach((e, k) => { if (k) p.push({ x: e.moves, c: h.history[k - 1].cost }); p.push({ x: e.moves, c: e.cost }); });
      if (hasRun("hc")) p.push({ x: h.attempts, c: h.cost });
      lines.push({ m, pts: p });
    } else lines.push({ m, pts: [{ x: 0, c: randomE.cost }, { x: xMax, c: randomE.cost }] });
  }
  const allC = [randomE.cost, ...lines.flatMap((l) => l.pts.map((p) => p.c))];
  const maxC = Math.max(...allC);
  const minC = Math.min(...allC) * 0.95;
  const cx = (x: number) => PADL + (x / xMax) * (CW - PADL - 2);
  const cy = (c: number) => CH - PADB - ((c - minC) / (maxC - minC || 1)) * (CH - PADB - 12);
  const thin = <T,>(arr: T[]) => {
    const every = Math.max(1, Math.floor(arr.length / 400));
    return arr.filter((_, k) => k % every === 0 || k === arr.length - 1);
  };
  const tempLine = single === "sa"
    ? thin(s.history).map((e) => `${cx(e.step).toFixed(1)},${(CH - PADB - ((Math.log10(e.T) - Math.log10(cfg.tMin)) / (Math.log10(cfg.T0) - Math.log10(cfg.tMin))) * (CH - PADB - 12)).toFixed(1)}`).join(" ")
    : "";

  const runLabel = compare
    ? running ? "Comparing..." : "Run comparison"
    : running ? { sa: "Annealing...", hc: "Climbing...", random: "Driving..." }[tab]
    : { sa: "Run simulated annealing", hc: "Run hill climbing", random: "Drive random route" }[tab];
  const canRun = !running && active.length >= (compare ? 2 : 1);

  return (
    <div className="demo">
      <div>
        <div className="controls" role="tablist" aria-label="What to show" style={{ marginTop: 0, marginBottom: 14 }}>
          {([...METHODS, "compare"] as Tab[]).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} className={`tab ${tab === t ? "on" : ""}`}
              onClick={() => setTab(t)} disabled={running}>
              {tab === t && <motion.span layoutId="tab-pill" className="tab-pill" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
              <span className="tab-label">{t === "compare" ? "Compare" : NAME[t]}</span>
            </button>
          ))}
        </div>

        {compare && (
          <div className="picks" role="group" aria-label="Methods to compare">
            <span className="muted">Compare:</span>
            {METHODS.map((m) => (
              <label key={m} className={`pick ${picked[m] ? "on" : ""}`}>
                <input type="checkbox" checked={picked[m]} disabled={running}
                  onChange={(e) => setPicked((p) => ({ ...p, [m]: e.target.checked }))} />
                <i style={{ background: COLOR[m] }} />
                {NAME[m]}
              </label>
            ))}
            {active.length < 2 && <small className="bad">Pick at least two.</small>}
          </div>
        )}

        <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
        {compare ? (
          <div className="maps-grid">
            {active.map((m) => {
              const e = evalOf(m);
              const v = mapFor(m);
              return (
                <RouteMap key={m} pts={pts} zones={zones} tour={v.tour} color={COLOR[m]} dashed={m === "random"}
                  edges={v.edges} rider={v.rider} caption={v.caption}
                  lambda={lambda} title={`${NAME[m]}${e ? ` · ${e.dist.toFixed(1)} km` : ""}`} />
              );
            })}
          </div>
        ) : (
          <RouteMap pts={pts} zones={zones} tour={drawn} color={COLOR[tab as Method]} dashed={tab === "random"}
            edges={newEdges} rider={rider} lambda={lambda} />
        )}
        </motion.div>

        <div className="controls">
          <button className="btn" onClick={run} disabled={!canRun}>{runLabel}</button>
          {running && <button className="btn ghost" onClick={() => setRunning(false)}>Stop</button>}
          <button className="btn ghost" onClick={() => setSeed((x) => x + 1)} disabled={running}>New stops</button>
          {/* λ only matters to methods that minimize Cost = distance + λ·traffic. */}
          {(has("hc") || has("sa")) && (
            <label className="slider">
              λ = {lambda.toFixed(1)}
              <input type="range" min="0" max="3" step="0.5" value={lambda} disabled={running}
                onChange={(e) => setLambda(Number(e.target.value))} aria-label="Traffic weight lambda" />
            </label>
          )}
        </div>

        {(single === "sa" || single === "hc") && (
          <p className="muted" style={{ fontSize: "0.85rem", marginTop: 10 }}>
            <span style={{ display: "inline-block", width: 18, height: 4, background: "#2a1e14", borderRadius: 2, verticalAlign: "middle", marginRight: 6 }} />
            Dark edges: the two new edges made by the latest accepted 2-Opt move
            {move ? ` (reversed stops ${move.i + 1}–${move.j + 1}).` : "."}
          </p>
        )}

        <div className="settings">
          <div className="settings-head">
            <strong>Settings</strong>
            <button className="btn ghost" style={{ padding: "4px 12px", fontSize: "0.8rem" }} disabled={running}
              onClick={() => { setCfg(DEFAULTS); setTexts(toTexts(DEFAULTS)); }}>
              Reset to default values
            </button>
          </div>
          {(["sa", "hc", "map"] as const).filter((g) => g === "map" || has(g)).map((g) => (
            <div key={g} className="settings-group">
              <div className="settings-label">{g === "map" ? "Map" : NAME[g]}</div>
              <div className="settings-grid">
                {FIELDS.filter((f) => f.group === g).map((f) => {
                  const err = check.errors[f.key];
                  return (
                    <label className="field" key={f.key}>
                      <span>{f.label}</span>
                      <input type="number" step="any" inputMode="decimal" value={texts[f.key]} disabled={running}
                        aria-invalid={!!err} onChange={(e) => onField(f.key, e.target.value)} />
                      <small className={err ? "bad" : ""}>{err ?? f.hint}</small>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
          <p className="muted" style={{ fontSize: "0.82rem", marginTop: 8 }}>
            {!check.valid ? (
              <b style={{ color: "var(--orange-deep)" }}>Fix the highlighted value. Until then the demo keeps the last valid settings.</b>
            ) : has("sa") ? (
              <>
                SA: {levels.toLocaleString()} temperature steps, one 2-Opt try each,
                {" "}{formatSeconds((totalMoves * (N + 1)) / LEG_EVALS_PER_SEC)} to run (rough estimate).
                {totalMoves * (N + 1) > 2e9 && " That is a long run; you can press Stop at any time."}
                {cfg.alpha < 0.9 && " With α this small, T drops so fast that SA behaves almost like hill climbing."}
              </>
            ) : (
              "Simulated annealing settings appear when simulated annealing is selected."
            )}
          </p>
        </div>
      </div>

      <motion.div key={tab} style={{ display: "flex", flexDirection: "column", gap: 10 }}
        initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.35, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}>
        {!compare && (
          <div className="stats">
            {single === "sa" && <>
              <div className="stat"><small>Temperature</small><strong>{s.T >= 1 ? s.T.toFixed(0) : s.T.toPrecision(2)}</strong></div>
              <div className="stat"><small>Step</small><strong>{s.step.toLocaleString()} / {levels.toLocaleString()}</strong></div>
              <div className="stat"><small>Uphill moves kept</small><strong>{s.uphill.toLocaleString()}</strong></div>
              <div className="stat"><small>Best cost</small><strong>{s.bestCost.toFixed(1)}</strong></div>
            </>}
            {single === "hc" && <>
              <div className="stat"><small>2-Opt tries</small><strong>{h.attempts.toLocaleString()}</strong></div>
              <div className="stat"><small>Improvements</small><strong>{h.improvements}</strong></div>
              <div className="stat"><small>Fails in a row</small><strong>{h.fails.toLocaleString()} / {cfg.patience.toLocaleString()}</strong></div>
              <div className="stat"><small>Current cost</small><strong>{h.cost.toFixed(1)}</strong></div>
            </>}
            {single === "random" && <>
              <div className="stat"><small>Stops visited</small><strong>{Math.min(R.legs, N)} / {N}</strong></div>
              <div className="stat"><small>Driven so far</small><strong>{drivenKm.toFixed(1)} km</strong></div>
              <div className="stat"><small>Full route</small><strong>{randomE.dist.toFixed(1)} km</strong></div>
              <div className="stat"><small>Cost</small><strong>{randomE.cost.toFixed(1)}</strong></div>
            </>}
          </div>
        )}

        <div className="stat wide">
          {single === "random" ? (
            <>
              <small>No search</small>
              <p className="muted" style={{ marginTop: 6, fontSize: "0.92rem" }}>
                The random start is just a shuffled order of stops. Hill climbing and simulated annealing both begin
                from this exact route and improve it with 2-Opt moves.
              </p>
            </>
          ) : (
            <>
              <small>Cost vs 2-Opt moves tried{single === "sa" ? " (light line: temperature, log scale)" : ""}</small>
              <svg viewBox={`0 0 ${CW} ${CH}`} style={{ width: "100%", marginTop: 6 }} role="img" aria-label="Cost over moves tried">
                <line x1={PADL} x2={CW} y1={CH - PADB} y2={CH - PADB} stroke="#eedfcc" />
                {tempLine && <polyline points={tempLine} fill="none" stroke="#f5c9a5" strokeWidth="2" />}
                {lines.map((l) => (
                  <polyline key={l.m + (l.faint ? "-faint" : "")} opacity={l.faint ? 0.25 : 1} points={thin(l.pts).map((p) => `${cx(p.x).toFixed(1)},${cy(p.c).toFixed(1)}`).join(" ")}
                    fill="none" stroke={COLOR[l.m]} strokeWidth="2.2" strokeDasharray={l.m === "random" ? "5 4" : undefined} />
                ))}
                <text x={PADL} y={CH - 3} fontSize="10" fill="#76614f">0</text>
                <text x={CW - 2} y={CH - 3} textAnchor="end" fontSize="10" fill="#76614f">{compact(xMax)} moves</text>
              </svg>
              {compare && (
                <div className="legend">
                  {chartMethods.map((m) => <span key={m}><i style={{ background: COLOR[m] }} />{m === "sa" ? "SA best so far (faint: current)" : NAME[m]}</span>)}
                </div>
              )}
            </>
          )}
        </div>

        {(single === "sa" || single === "hc") && (
          <div className="stat wide decision">
            <small>Latest 2-Opt try <span className="no-caps">{single === "sa" ? "(Metropolis rule: accept if shorter, else with P = e^(−Δ/T))" : "(accept only if shorter)"}</span></small>
            <div>{single === "sa" ? <SADecision last={s.last} /> : <HCDecision last={h.last} />}</div>
          </div>
        )}
        {compare && <>
        <div className="stat wide">
          <small>Comparison (λ = {lambda.toFixed(1)})</small>
          <div style={{ overflowX: "auto" }}>
          <table className={`results-table${compare ? " tight" : ""}`}>
            <thead>
              <tr><th>Method</th><th>{compare ? "Km" : "Distance"}</th><th>Cost</th>{compare && <><th>Moves</th><th>Time</th><th>Shorter</th></>}</tr>
            </thead>
            <tbody>
              {(compare ? active : METHODS).map((m) => {
                const e = evalOf(m);
                return (
                  <tr key={m}>
                    <td><i style={{ background: COLOR[m] }} />{compare ? SHORT[m] : NAME[m]}</td>
                    <td>{e ? (compare ? e.dist.toFixed(1) : `${e.dist.toFixed(1)} km`) : "—"}</td>
                    <td>{e ? e.cost.toFixed(1) : "—"}</td>
                    {compare && <>
                      <td>{m === "random" ? "0" : e ? compact(movesOf(m)) : "—"}</td>
                      <td>{m === "random" ? "—" : e ? formatMs(msOf(m)) : "—"}</td>
                      <td>{m === "random" ? "—" : e ? `${(((randomE.dist - e.dist) / randomE.dist) * 100).toFixed(1)}%` : "—"}</td>
                    </>}
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </div>

        <p className="muted" style={{ fontSize: "0.82rem" }}>
          Runs in your browser. Both searches use the same 2-Opt move from the same random start.
          {has("sa") && ` SA: T₀ = ${cfg.T0}, α = ${cfg.alpha}, stop at T < ${cfg.tMin}, one 2-Opt try per temperature step.`}
          {has("hc") && ` Hill climbing: keep only improvements, stop after ${cfg.patience} failed tries in a row.`}
          {" "}Every run picks its moves with a new random seed, so results change from run to run.
          {" "}Distances appear after you run each method.
        </p>
        </>}
      </motion.div>
    </div>
  );
}
