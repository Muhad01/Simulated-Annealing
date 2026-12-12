"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";

const items = [
  {
    q: "Why use lambda (λ)?",
    a: "Lambda weights traffic against raw distance and puts the two on a comparable scale. A higher λ makes the rider avoid busy roads even if the detour is a bit longer. A lower λ goes for the shortest distance.",
  },
  {
    q: "What happens if α is too small?",
    a: "If α is too small (say 0.5), the temperature drops too fast. The search loses its early exploration and behaves like greedy hill climbing, so it gets trapped in a local optimum.",
  },
  {
    q: "Why not just try every route?",
    a: "With N stops and a fixed depot there are N! visiting orders (N!/2 distinct loops, since each can be driven either way). For 25 stops that is about 1.6 × 10²⁵ orders. Checking a billion per second would still take around 490 million years.",
  },
  {
    q: "Why 2-Opt as the neighbor move?",
    a: "A 2-Opt move deletes two edges and reconnects the route by reversing the stops between them. On a straight-line map, two crossing edges can always be uncrossed this way to make the route shorter, so the move fixes the most common flaw in a bad route cheaply.",
  },
  {
    q: "Does simulated annealing actually use the 2-Opt move?",
    a: "Yes. Every candidate route SA tries is a 2-Opt move: pick two positions in the route and reverse the stops between them. Hill climbing uses the same move. The only difference is the acceptance rule: hill climbing keeps a move only if it is shorter, while SA can also keep a longer one with probability e^(−Δ/T). In the live demo, the dark edges on the map are the two new edges created by the latest accepted 2-Opt move.",
  },
];

export default function QA() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="qa">
      {items.map((it, i) => (
        <div className="qa-item" key={it.q}>
          <button onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}>
            {it.q}
            <motion.span className="plus" animate={{ rotate: open === i ? 45 : 0 }}>+</motion.span>
          </button>
          <AnimatePresence initial={false}>
            {open === i && (
              <motion.div
                initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              >
                <p className="qa-body">{it.a}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}
    </div>
  );
}
