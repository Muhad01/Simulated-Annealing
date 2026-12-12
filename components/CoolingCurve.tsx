"use client";
import { motion } from "framer-motion";
import { ALPHA, T0, T_MIN, TOTAL_LEVELS } from "@/lib/sa";

// T = T0 * alpha^k on a log scale, from 1000 down to 0.1.
const W = 320, H = 150, PAD = 28;
const y = (t: number) => PAD + ((Math.log10(T0) - Math.log10(t)) / (Math.log10(T0) - Math.log10(T_MIN) + 0.3)) * (H - PAD * 1.6);
const x = (k: number) => PAD + (k / TOTAL_LEVELS) * (W - PAD * 1.4);
const pts: string[] = [];
for (let k = 0; k <= TOTAL_LEVELS; k += 20) pts.push(`${x(k).toFixed(1)},${y(T0 * ALPHA ** k).toFixed(1)}`);

export default function CoolingCurve() {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", marginTop: 8 }} role="img" aria-label="Temperature falling from 1000 to 0.1">
      {[1000, 10, 0.1].map((t) => (
        <g key={t}>
          <line x1={PAD} x2={W - 10} y1={y(t)} y2={y(t)} stroke="#f1e4d3" strokeDasharray={t === T_MIN ? "0" : "3 4"} />
          <text x={PAD - 6} y={y(t) + 3} textAnchor="end" fontSize="9" fill="#76614f">{t}</text>
        </g>
      ))}
      <text x={PAD + 6} y={y(T_MIN) - 5} fontSize="9" fill="#c2410c">stop: T &lt; 0.1</text>
      <motion.polyline
        points={pts.join(" ")} fill="none" stroke="#ea580c" strokeWidth="2.5" strokeLinecap="round"
        initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }}
        transition={{ duration: 1.8, ease: "easeInOut" }}
      />
      <text x={PAD} y={H - 4} fontSize="9" fill="#76614f">step 0</text>
      <text x={W - 12} y={H - 4} textAnchor="end" fontSize="9" fill="#76614f">step {TOTAL_LEVELS}</text>
    </svg>
  );
}
