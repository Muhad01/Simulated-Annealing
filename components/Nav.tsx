"use client";
import { motion, useScroll, useSpring } from "framer-motion";

const links = [
  ["#algorithm", "Algorithm"],
  ["#formulation", "Formulation"],
  ["#demo", "Live demo"],
  ["#results", "Results"],
  ["#qa", "Q&A"],
];

export default function Nav() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 25 });
  return (
    <nav className="nav">
      <div className="wrap">
        <a className="brand" href="#top">
          CS-370 <span>·</span> Simulated Annealing
        </a>
        <ul>
          {links.map(([href, label]) => (
            <li key={href}>
              <a href={href}>{label}</a>
            </li>
          ))}
        </ul>
      </div>
      <motion.div className="progress" style={{ scaleX }} />
    </nav>
  );
}
