import Nav from "@/components/Nav";
import HeroMap from "@/components/HeroMap";
import Reveal from "@/components/Reveal";
import Steps from "@/components/Steps";
import Factorial from "@/components/Factorial";
import TwoOptFlip from "@/components/TwoOptFlip";
import CoolingCurve from "@/components/CoolingCurve";
import Demo from "@/components/Demo";
import Results from "@/components/Results";
import QA from "@/components/QA";
import MotionRoot from "@/components/MotionRoot";

// Add group member names here; the footer lists them.
const TEAM: string[] = [];

export default function Page() {
  return (
    <MotionRoot>
      <Nav />
      <main id="top">
        <section className="hero">
          <div className="wrap hero-grid">
            <Reveal>
              <div className="eyebrow">CS-370 Artificial Intelligence · Local Search</div>
              <h1>
                Smarter last-mile routes with <em>simulated annealing</em>
              </h1>
              <p className="lead">
                One rider, a stack of evening drop-offs, and peak-hour traffic. We use simulated annealing
                to find a short delivery loop without checking every possible order.
              </p>
              <div className="tags">
                <span className="tag">2-Opt neighborhood</span>
                <span className="tag">Traffic-aware cost</span>
                <span className="tag">T₀ = 1000 · α = 0.995</span>
              </div>
              <div className="hero-cta">
                <a className="btn" href="#demo">Try it live →</a>
                <a className="btn ghost" href="#formulation">How it works</a>
              </div>
            </Reveal>
            <Reveal delay={0.2}>
              <HeroMap />
            </Reveal>
          </div>
        </section>

        <section id="algorithm" className="alt">
          <div className="wrap">
            <Reveal>
              <div className="eyebrow"><span className="num">1</span> Optimization algorithm</div>
              <h2>The problem, and why we chose SA</h2>
            </Reveal>
            <div className="grid3">
              <Reveal className="card" delay={0}>
                <div className="icon" aria-hidden>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="5" cy="18" r="3" /><circle cx="19" cy="18" r="3" /><path d="M5 18h4l3-7h4l3 7M12 11 10 6H7" /></svg>
                </div>
                <h3>The problem</h3>
                <p className="muted">One rider making evening food and parcel drops across a neighborhood. Peak-hour bottlenecks. The goal: less fuel and less time.</p>
              </Reveal>
              <Reveal className="card" delay={0.12}>
                <div className="icon" aria-hidden>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 20h18M6 16v-3M11 16V9M16 16V4" /></svg>
                </div>
                <h3>Why local search?</h3>
                <p className="muted">With N stops there are N! possible visiting orders. For a full day of deliveries that is far too many to check one by one.</p>
              </Reveal>
              <Reveal className="card" delay={0.24}>
                <div className="icon" aria-hidden>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3c2 3 5 5 5 9a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-8z" /></svg>
                </div>
                <h3>Why simulated annealing?</h3>
                <p className="muted">It can climb out of local optima (bad traffic loops), so it usually ends much closer to the shortest route than greedy search. It does not guarantee the best one.</p>
              </Reveal>
            </div>

            <div className="fact">
              <Reveal>
                <h3 style={{ fontSize: "1.5rem" }}>Brute force does not scale</h3>
                <p className="muted" style={{ marginTop: 10 }}>
                  25 stops already give 25! ≈ 1.6 × 10²⁵ visiting orders (half that many distinct loops,
                  since a loop costs the same driven either way). At a billion routes per second,
                  checking every order would take roughly 490 million years.
                </p>
              </Reveal>
              <Reveal delay={0.15}>
                <Factorial />
              </Reveal>
            </div>

            <Reveal>
              <h3 style={{ fontSize: "1.5rem", marginTop: 64 }}>How it works</h3>
            </Reveal>
            <Steps />
          </div>
        </section>

        <section id="formulation">
          <div className="wrap">
            <Reveal>
              <div className="eyebrow"><span className="num">2</span> Problem formulation</div>
              <h2>Route setup and the 2-Opt move</h2>
            </Reveal>
            <div className="grid2">
              <Reveal className="card">
                <h3>State: a route</h3>
                <p className="muted">An ordered list that starts and ends at the depot D.</p>
                <div className="route-chips">
                  {["D", "C1", "C2", "…", "CN", "D"].map((k, i, a) => (
                    <span key={i} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span className={`chip ${k === "D" ? "depot" : ""}`}>{k}</span>
                      {i < a.length - 1 && <span className="arrow">→</span>}
                    </span>
                  ))}
                </div>
                <h3 style={{ marginTop: 26 }}>Neighbor: 2-Opt flip</h3>
                <p className="muted">Pick a slice of the route and reverse it. This removes paths that cross each other.</p>
                <TwoOptFlip />
              </Reveal>
              <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                <Reveal className="card" delay={0.1}>
                  <h3>Cost to minimize</h3>
                  <div className="formula">
                    Cost(S) = Σ<sub>i=1</sub><sup>N</sup> Distance(C<sub>i</sub>, C<sub>i+1</sub>) + λ · TrafficPenalty
                  </div>
                  <p className="muted">
                    The first term is total road distance between consecutive stops, including the trip back to D.
                    The penalty adds cost for congested road segments. λ sets how much traffic counts compared to distance.
                  </p>
                </Reveal>
                <Reveal className="card" delay={0.2}>
                  <h3>Cooling schedule</h3>
                  <div className="param-list">
                    <div className="param"><b>T₀ = 1000</b><span className="muted">Hot enough at the start to accept some worse routes and escape bad loops.</span></div>
                    <div className="param"><b>α = 0.995</b><span className="muted">Each step, T ← α · T, so it cools slowly.</span></div>
                    <div className="param"><b>T &lt; 0.1</b><span className="muted">Stop. The route has settled.</span></div>
                  </div>
                  <CoolingCurve />
                </Reveal>
              </div>
            </div>
          </div>
        </section>

        <section id="demo" className="alt">
          <div className="wrap">
            <Reveal>
              <div className="eyebrow">Try it</div>
              <h2>Watch it anneal</h2>
              <p className="lead">
                25 random stops and a few traffic zones. Press run and watch the route go from chaotic
                to a clean loop as the temperature drops. Raise λ to see it steer around traffic.
              </p>
            </Reveal>
            <Reveal delay={0.1}>
              <Demo />
            </Reveal>
          </div>
        </section>

        <section id="results">
          <div className="wrap">
            <Reveal>
              <div className="eyebrow"><span className="num">3</span> Sample simulation results</div>
              <h2>Test run with 25 stops</h2>
            </Reveal>
            <div className="grid2">
              <Reveal className="card">
                <h3>High T (early)</h3>
                <p className="muted">Lots of uphill moves are accepted. This is where the big crossovers get untangled.</p>
              </Reveal>
              <Reveal className="card" delay={0.12}>
                <h3>Low T (late)</h3>
                <p className="muted">Almost only improvements are kept. Greedy refinement settles into a tight loop.</p>
              </Reveal>
            </div>
            <Results />
            <p className="note">Simulated test run, not live courier data.</p>
          </div>
        </section>

        <section id="qa" className="alt">
          <div className="wrap" style={{ maxWidth: 820 }}>
            <Reveal>
              <div className="eyebrow">Questions</div>
              <h2>Common questions</h2>
            </Reveal>
            <QA />
          </div>
        </section>
      </main>
      <footer>
        <div className="wrap">
          <span>CS-370 Artificial Intelligence · Local Search group presentation</span>
          {TEAM.length > 0 && <span>{TEAM.join(" · ")}</span>}
        </div>
      </footer>
    </MotionRoot>
  );
}
