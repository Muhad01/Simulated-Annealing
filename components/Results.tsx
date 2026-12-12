"use client";
import { animate, motion, useInView } from "framer-motion";
import { useEffect, useRef, useState } from "react";

const rows = [
  { label: "Random", km: 68.4, note: "~135 min", color: "#c9b29b" },
  { label: "Hill climbing", km: 47.2, note: "stuck in a local optimum", color: "#8a6a4f" },
  { label: "Simulated annealing", km: 39.1, note: "~72 min", color: "#ea580c" },
];

function CountUp({ to, decimals = 1 }: { to: number; decimals?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const c = animate(0, to, { duration: 1.6, ease: [0.22, 1, 0.36, 1], onUpdate: setV });
    return () => c.stop();
  }, [inView, to]);
  return <span ref={ref}>{v.toFixed(decimals)}</span>;
}

export default function Results() {
  return (
    <div className="grid2" style={{ alignItems: "center" }}>
      <div className="bars">
        {rows.map((r, i) => (
          <div className="bar-row" key={r.label}>
            <span style={{ fontWeight: 600, fontSize: "0.95rem" }}>{r.label}</span>
            <div>
              <div className="bar-track">
                <motion.div
                  className="bar" style={{ background: r.color }}
                  initial={{ width: 0 }} whileInView={{ width: `${(r.km / 68.4) * 100}%` }} viewport={{ once: true }}
                  transition={{ delay: i * 0.25, duration: 1, ease: [0.22, 1, 0.36, 1] }}
                >
                  {r.km} km
                </motion.div>
              </div>
              <small className="muted">{r.note}</small>
            </div>
          </div>
        ))}
      </div>
      <div className="card" style={{ textAlign: "center" }}>
        <div className="big-num"><CountUp to={42.8} />%</div>
        <p style={{ marginTop: 8, fontSize: "1.1rem" }}>shorter than the random route</p>
        <p className="muted" style={{ marginTop: 4 }}>found in <b style={{ color: "var(--ink)" }}>0.18 seconds</b></p>
      </div>
    </div>
  );
}
