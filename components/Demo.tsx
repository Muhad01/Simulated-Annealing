"use client";
import { motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  MAP_H, MAP_W, T0, T_MIN, TOTAL_LEVELS, MOVES_PER_T,
  evaluate, hillClimb, initSA, makeMap, randomRoute, rng, stepSA, type SAState,
} from "@/lib/sa";

const N = 25;
const S = 60; // px per km
const LEVELS_PER_FRAME = 8;

type View = "sa" | "hc" | "random";

export default function Demo() {
  const [seed, setSeed] = useState(7);
  const [lambda, setLambda] = useState(1);
  const [view, setView] = useState<View>("sa");
  const [running, setRunning] = useState(false);
  const [, setTick] = useState(0);

  const { pts, zones } = useMemo(() => makeMap(N, seed), [seed]);
  const start = useMemo(() => randomRoute(N, rng(seed * 31 + 1)), [seed]);
  const hc = useMemo(() => hillClimb(start, pts, zones, lambda, seed + 99), [start, pts, zones, lambda, seed]);

  const sa = useRef<SAState>(initSA(start, pts, zones, lambda));
  const r = useRef(rng(seed + 5));

  // Any change to the map or lambda starts a fresh run.
  useEffect(() => {
    sa.current = initSA(start, pts, zones, lambda);
    r.current = rng(seed + 5);
    setRunning(false);
    setTick((t) => t + 1);
  }, [start, pts, zones, lambda, seed]);

  useEffect(() => {
    if (!running) return;
    let id = 0;
    const loop = () => {
      stepSA(sa.current, LEVELS_PER_FRAME, pts, zones, lambda, r.current);
      setTick((t) => t + 1);
      if (sa.current.done) setRunning(false);
      else id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [running, pts, zones, lambda]);

  const s = sa.current;
  const shown = view === "sa" ? (s.done ? s.best : s.route) : view === "hc" ? hc : start;
  const tour = [0, ...shown, 0];
  const pointsAttr = tour.map((i) => `${pts[i].x * S},${pts[i].y * S}`).join(" ");

  const randomE = evaluate(start, pts, zones, lambda);
  const hcE = evaluate(hc, pts, zones, lambda);
  const saE = evaluate(s.best, pts, zones, lambda);

  const run = () => {
    if (s.done || s.step > 0) {
      sa.current = initSA(start, pts, zones, lambda);
      r.current = rng(seed + 5);
    }
    setView("sa");
    setRunning(true);
  };

  // Cost and temperature over time.
  const CW = 360, CH = 150;
  const maxC = Math.max(...s.history.map((h) => h.cost), 1);
  const minC = Math.min(hcE.cost, ...s.history.map((h) => h.cost)) * 0.95;
  const cx = (k: number) => (k / TOTAL_LEVELS) * CW;
  const cy = (c: number) => CH - 8 - ((c - minC) / (maxC - minC || 1)) * (CH - 20);
  const ty = (t: number) => CH - 8 - ((Math.log10(t) - Math.log10(T_MIN)) / (Math.log10(T0) - Math.log10(T_MIN))) * (CH - 20);
  const every = Math.max(1, Math.floor(s.history.length / 300));
  const costLine = s.history.filter((_, k) => k % every === 0 || k === s.history.length - 1).map((h, k, arr) => {
    const step = k === arr.length - 1 ? s.history.length - 1 : k * every;
    return `${cx(step).toFixed(1)},${cy(h.cost).toFixed(1)}`;
  }).join(" ");
  const tempLine = s.history.filter((_, k) => k % every === 0).map((h, k) => `${cx(k * every).toFixed(1)},${ty(h.T).toFixed(1)}`).join(" ");

  return (
    <div className="demo">
      <div>
        <div className="map-box">
          <svg viewBox={`0 0 ${MAP_W * S} ${MAP_H * S}`} role="img" aria-label="Delivery map with the current route">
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
              stroke={view === "sa" ? "#ea580c" : view === "hc" ? "#8a6a4f" : "#c9b29b"}
              strokeDasharray={view === "random" ? "5 5" : undefined}
              animate={{ points: pointsAttr }}
              transition={{ duration: running ? 0 : 0.6, ease: "easeInOut" }}
            />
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
          </svg>
        </div>
        <div className="controls">
          <button className="btn" onClick={run} disabled={running}>
            {running ? "Annealing..." : s.done ? "Run again" : "Run simulated annealing"}
          </button>
          <button className="btn ghost" onClick={() => setSeed((x) => x + 1)} disabled={running}>New stops</button>
          <label className="slider">
            λ = {lambda.toFixed(1)}
            <input type="range" min="0" max="3" step="0.5" value={lambda} disabled={running}
              onChange={(e) => setLambda(Number(e.target.value))} aria-label="Traffic weight lambda" />
          </label>
        </div>
        <div className="controls" role="group" aria-label="Which route to show">
          {(["random", "hc", "sa"] as View[]).map((v) => (
            <button key={v} className={`btn ${view === v ? "" : "ghost"}`} style={{ padding: "6px 14px", fontSize: "0.85rem" }}
              onClick={() => setView(v)} disabled={running && v !== "sa"}>
              {v === "random" ? "Random start" : v === "hc" ? "Hill climbing" : "Simulated annealing"}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="stats">
          <div className="stat"><small>Temperature</small><strong>{s.T >= 1 ? s.T.toFixed(0) : s.T.toFixed(2)}</strong></div>
          <div className="stat"><small>Step</small><strong>{s.step} / {TOTAL_LEVELS}</strong></div>
          <div className="stat"><small>Uphill moves kept</small><strong>{s.uphill.toLocaleString()}</strong></div>
          <div className="stat"><small>Best cost</small><strong>{s.bestCost.toFixed(1)}</strong></div>
        </div>
        <div className="stat wide">
          <small>Cost (orange) and temperature, log scale (light)</small>
          <svg viewBox={`0 0 ${CW} ${CH}`} style={{ width: "100%", marginTop: 6 }} role="img" aria-label="Cost over time">
            <polyline points={tempLine} fill="none" stroke="#f5c9a5" strokeWidth="2" />
            <line x1="0" x2={CW} y1={cy(hcE.cost)} y2={cy(hcE.cost)} stroke="#8a6a4f" strokeDasharray="4 4" strokeWidth="1" />
            <text x={CW - 2} y={cy(hcE.cost) - 4} textAnchor="end" fontSize="10" fill="#8a6a4f">hill climbing</text>
            <polyline points={costLine} fill="none" stroke="#ea580c" strokeWidth="2" />
          </svg>
        </div>
        <div className="stat wide">
          <small>Route distance (λ = {lambda.toFixed(1)})</small>
          <table style={{ width: "100%", marginTop: 6, fontSize: "0.95rem", borderCollapse: "collapse" }}>
            <tbody>
              {[
                ["Random start", randomE],
                ["Hill climbing", hcE],
                ["Simulated annealing", s.step > 0 ? saE : null],
              ].map(([label, e]) => (
                <tr key={label as string}>
                  <td style={{ padding: "3px 0" }}>{label as string}</td>
                  <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                    {e ? `${(e as typeof saE).dist.toFixed(1)} km` : "—"}
                  </td>
                  <td style={{ textAlign: "right", color: "var(--muted)", fontVariantNumeric: "tabular-nums", width: 110 }}>
                    {e ? `cost ${(e as typeof saE).cost.toFixed(1)}` : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted" style={{ fontSize: "0.82rem" }}>
          Runs in your browser: T₀ = 1000, α = 0.995, stop at T &lt; 0.1, {MOVES_PER_T} 2-Opt tries per temperature step.
          Map and traffic zones are randomly generated.
        </p>
      </div>
    </div>
  );
}
