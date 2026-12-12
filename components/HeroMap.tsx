"use client";
import { motion } from "framer-motion";

// Stops listed in the order of the clean loop; index 0 is the depot.
const P = [
  [200, 250], [90, 230], [55, 160], [80, 85], [150, 50],
  [230, 70], [300, 40], [350, 110], [330, 190], [270, 225],
];
const tangled = [0, 5, 2, 8, 1, 6, 3, 9, 4, 7, 0];
const clean = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
const path = (order: number[]) => order.map((i, k) => `${k ? "L" : "M"}${P[i][0]} ${P[i][1]}`).join(" ");

export default function HeroMap() {
  return (
    <svg className="hero-map" viewBox="0 0 400 300" role="img" aria-label="A tangled delivery route straightening into a clean loop">
      <defs>
        <pattern id="grid" width="25" height="25" patternUnits="userSpaceOnUse">
          <path d="M25 0H0V25" fill="none" stroke="#f1e4d3" strokeWidth="1" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="400" height="300" rx="22" fill="url(#grid)" />
      <circle cx="210" cy="150" r="46" fill="#ea580c" opacity="0.08" />
      <circle cx="120" cy="120" r="32" fill="#ea580c" opacity="0.07" />

      <motion.path
        d={path(tangled)} fill="none" stroke="#c9b29b" strokeWidth="1.6" strokeDasharray="4 5"
        initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 1, 0.35] }}
        transition={{ duration: 2.4, times: [0, 0.2, 0.6, 1] }}
      />
      <motion.path
        d={path(clean)} fill="none" stroke="#ea580c" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
        transition={{ duration: 2.2, delay: 1.4, ease: "easeInOut" }}
      />

      {P.map(([x, y], i) =>
        i === 0 ? null : (
          <motion.circle
            key={i} cx={x} cy={y} r="7" fill="#fff" stroke="#2a1e14" strokeWidth="2"
            initial={{ scale: 0 }} animate={{ scale: 1 }}
            transition={{ delay: 0.1 + i * 0.07, type: "spring", stiffness: 300, damping: 15 }}
            style={{ transformOrigin: `${x}px ${y}px` }}
          />
        ),
      )}
      <motion.rect
        x="188" y="238" width="24" height="24" rx="6" fill="#2a1e14"
        initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 14 }}
        style={{ transformOrigin: "200px 250px" }}
      />
      <text x="200" y="255" textAnchor="middle" fontSize="12" fontWeight="700" fill="#fffaf3">D</text>

      <motion.circle
        r="6" fill="#ea580c" stroke="#fff" strokeWidth="2.5"
        initial={{ opacity: 0, cx: P[0][0], cy: P[0][1] }}
        animate={{ opacity: 1, cx: clean.map((i) => P[i][0]), cy: clean.map((i) => P[i][1]) }}
        transition={{ delay: 3.7, duration: 9, repeat: Infinity, ease: "linear", opacity: { delay: 3.6, duration: 0.3 } }}
      />
    </svg>
  );
}
