"use client";
import { motion } from "framer-motion";

const steps = [
  ["Start with a random route", "Any valid loop that leaves the depot and comes back."],
  ["Try a neighbor", "Reverse one segment of the route (a 2-Opt move)."],
  ["Accept or reject", "Keep it if it is shorter. While T is high, sometimes keep a longer one too. As T drops, that gets rare."],
];

export default function Steps() {
  return (
    <div>
      <div className="steps">
        <motion.div
          className="steps-line"
          initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }}
          transition={{ duration: 1.4, ease: "easeInOut" }}
        />
        {steps.map(([title, text], i) => (
          <motion.div
            key={title} className="step"
            initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
            transition={{ delay: 0.3 + i * 0.35, duration: 0.6 }}
          >
            <div className="dot" />
            <h3>{i + 1}. {title}</h3>
            <p className="muted" style={{ marginTop: 6 }}>{text}</p>
          </motion.div>
        ))}
      </div>
      <motion.p
        className="loop-note"
        initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ delay: 1.5 }}
      >
        ...then cool T a little and repeat.
      </motion.p>
    </div>
  );
}
