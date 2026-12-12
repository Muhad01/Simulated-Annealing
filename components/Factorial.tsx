"use client";
import { motion } from "framer-motion";

// N! for a few route sizes, shown on a log scale.
const rows: [number, string, number][] = [
  [5, "120", 2.08],
  [10, "3.6 million", 6.56],
  [15, "1.3 trillion", 12.12],
  [20, "2.4 × 10¹⁸", 18.39],
  [25, "1.6 × 10²⁵", 25.19],
];

export default function Factorial() {
  return (
    <div className="fact-rows">
      {rows.map(([n, label, lg], i) => (
        <div className="fact-row" key={n}>
          <span className="mono">N = {n}</span>
          <motion.div
            className="fact-bar"
            style={{ width: `${(lg / 25.19) * 100}%`, opacity: 0.35 + (i / rows.length) * 0.65 }}
            initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }}
            transition={{ delay: i * 0.15, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          />
          <span className="fact-val">{label}</span>
        </div>
      ))}
      <p className="muted" style={{ fontSize: "0.85rem", marginTop: 6 }}>Possible orderings (log scale).</p>
    </div>
  );
}
