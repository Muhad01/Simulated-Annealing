"use client";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";

const before = ["D", "C1", "C2", "C3", "C4", "D "];
const after = ["D", "C1", "C4", "C3", "C2", "D "];
const hot = new Set(["C2", "C3", "C4"]);

// Mini-map: stops placed so the "before" order crosses itself and the "after" order does not.
const pos: Record<string, [number, number]> = {
  D: [40, 120], "D ": [40, 120], C1: [30, 40], C2: [150, 120], C3: [170, 55], C4: [100, 15],
};
const line = (order: string[]) => order.map((k, i) => `${i ? "L" : "M"}${pos[k][0]} ${pos[k][1]}`).join(" ");

export default function TwoOptFlip() {
  const [flipped, setFlipped] = useState(false);
  useEffect(() => {
    const id = setInterval(() => setFlipped((f) => !f), 2600);
    return () => clearInterval(id);
  }, []);
  const order = flipped ? after : before;

  return (
    <div>
      <div className="route-chips" aria-live="polite">
        {order.map((k, i) => (
          <motion.div key={k} layout transition={{ type: "spring", stiffness: 260, damping: 24 }} style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div className={`chip ${k.trim() === "D" ? "depot" : hot.has(k) ? "hot" : ""}`}>{k.trim()}</div>
            {i < order.length - 1 && <span className="arrow">→</span>}
          </motion.div>
        ))}
      </div>
      <p className="muted" style={{ fontSize: "0.9rem" }}>
        {flipped ? "After: C2–C3–C4 reversed to C4–C3–C2." : "Before: the highlighted slice is about to be reversed."}
      </p>
      <svg viewBox="0 0 200 152" style={{ width: "100%", maxWidth: 320, marginTop: 14 }} role="img" aria-label="Crossing path vs clean loop">
        <motion.path
          d={line(order)} fill="none" strokeWidth="2.5" strokeLinejoin="round"
          animate={{ d: line(order), stroke: flipped ? "#ea580c" : "#b8a089" }}
          transition={{ duration: 0.7, ease: "easeInOut" }}
        />
        {Object.entries(pos).filter(([k]) => k !== "D ").map(([k, [x, y]]) => (
          <g key={k}>
            {k === "D" ? (
              <rect x={x - 9} y={y - 9} width="18" height="18" rx="4" fill="#2a1e14" />
            ) : (
              <circle cx={x} cy={y} r="9" fill={hot.has(k) ? "#fde9d7" : "#fff"} stroke="#2a1e14" strokeWidth="1.5" />
            )}
            <text x={x} y={y + 3.5} textAnchor="middle" fontSize="9" fontWeight="700" fill={k === "D" ? "#fffaf3" : "#2a1e14"}>{k}</text>
          </g>
        ))}
        <motion.g animate={{ opacity: flipped ? 0 : 1 }}>
          <circle cx="70.3" cy="66.9" r="8" fill="none" stroke="#c2410c" strokeDasharray="2 2" />
          <text x="100" y="148" textAnchor="middle" fontSize="10" fill="#c2410c">paths cross (circled)</text>
        </motion.g>
      </svg>
    </div>
  );
}
