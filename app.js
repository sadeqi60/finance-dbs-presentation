/* ==========================================================================
   Quantitative Finance Meets Deep Brain Stimulation — Feasibility Study
   Dynamically Interconnected 3-Pillar Visualizers (EVT · Options/Binomial · Games/Bandits)
   Self-contained, zero-build, GitHub Pages ready.
   ========================================================================== */

(function () {
  "use strict";

  const STAGE_W = 1360;
  const STAGE_H = 765;
  const SVGNS = "http://www.w3.org/2000/svg";

  const COL = {
    navy: "#0B1D3A",
    navyMid: "#1B3B6F",
    navySoft: "#E8EEF6",
    ink: "#131B26",
    slate: "#475569",
    muted: "#64748B",
    silver: "#CBD5E1",
    grid: "#E5EAF1",
    crimson: "#B81D33",
    crimsonSoft: "#FBF0F2",
    gold: "#9E6F12",
    goldBright: "#C9972C",
    goldSoft: "#FBF7EC",
    teal: "#146B6B",
    tealSoft: "#EEF7F7",
    white: "#FFFFFF",
  };

  function el(tag, attrs = {}, text) {
    const e = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v != null) e.setAttribute(k, String(v));
    }
    if (text != null) e.textContent = String(text);
    return e;
  }

  function add(parent, tag, attrs, text) {
    const e = el(tag, attrs, text);
    parent.appendChild(e);
    return e;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function lin(d0, d1, r0, r1) {
    const f = (v) => r0 + ((v - d0) / (d1 - d0 || 1)) * (r1 - r0);
    f.inv = (p) => d0 + ((p - r0) / (r1 - r0 || 1)) * (d1 - d0);
    return f;
  }

  function pathStr(pts) {
    return pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  }

  function seededRng(seed) {
    let s = seed >>> 0;
    const r = () => {
      s += 0x6D2B79F5;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    r.gauss = () => {
      let u = 0, v = 0;
      while (u === 0) u = r();
      while (v === 0) v = r();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    };
    return r;
  }

  // ── Shared Live Reactive State (Connects Slides 06, 08, 10, and 11) ──────
  const STATE = {
    amp: 2.0,
    alpha: 95,
    K: 1.35,
    wb: 1.0,
    wf: 0.7,
    we: 0.6,
    preset: "balanced",
  };

  const PRESETS = {
    balanced:   { wb: 1.0, wf: 0.7, we: 0.6, label: "Balanced" },
    efficacy:   { wb: 1.5, wf: 0.2, we: 0.2, label: "Efficacy" },
    dyskinesia: { wb: 1.0, wf: 1.6, we: 0.2, label: "Dyskinesia-Averse" },
    battery:    { wb: 1.0, wf: 0.4, we: 1.5, label: "Battery-Saver" },
  };

  // Shared physiological dose-response core (illustrative single-subject Percept profile)
  const PHYS = { smax: 7.5, a50: 2.1, k: 0.55, f0: 0.8, g: 2.4, aon: 2.6, amax: 5.0, tau: 2.0 };
  const sig = (a) => PHYS.smax / (1 + Math.exp(-(a - PHYS.a50) / PHYS.k));
  const dBeta = (a) => sig(a) - sig(0);
  const ftgVal = (a) => PHYS.f0 + PHYS.g * Math.max(0, a - PHYS.aon);
  const utilParts = (a, w = STATE) => {
    const ben = w.wb * dBeta(a);
    const side = w.wf * Math.max(0, ftgVal(a) - PHYS.tau);
    const en = 6 * w.we * Math.pow(a / PHYS.amax, 2);
    return { ben, side, en, u: ben - side - en };
  };
  const argmax = (arr, fn) => {
    let bi = 0, bv = -Infinity;
    arr.forEach((x, i) => { const v = fn(x, i); if (v > bv) { bv = v; bi = i; } });
    return bi;
  };

  // ── Shared Pillar 1 Math: EVT / GPD / VaR / CVaR / Breach Probability ────
  function evtMetrics(a, alphaPct = 95) {
    // Higher amplitude reduces mean β level and tail scale σ, and cuts cluster breach rate λ(a)
    const meanZ = 1.12 * Math.exp(-0.20 * a) + 0.18;
    const u0 = 1.65; // baseline P90 POT threshold
    const xi = 0.22; // positive GPD tail shape (heavy-tailed bursts)
    const sigma = 0.62 * Math.exp(-0.23 * a) + 0.12;
    const pExceedU = Math.min(0.65, 0.34 * Math.exp(-0.46 * a) + 0.025);
    const q = alphaPct / 100;
    const tailProb = Math.max(1e-4, 1 - q);
    // POT GPD quantile & Expected Shortfall (CVaR)
    const ratio = pExceedU / tailProb;
    const varA = ratio > 1
      ? u0 + (sigma / xi) * (Math.pow(ratio, xi) - 1)
      : Math.max(0.45, meanZ + 0.45 * sigma * Math.log(1 / tailProb));
    const cvarA = varA >= u0
      ? (varA + sigma - xi * u0) / (1 - xi)
      : varA + 0.35 * sigma;
    // Poisson cluster breach rate λ(a) per second → P(≥1 extreme breach in H = 10 s)
    const lam = 0.38 * Math.exp(-1.05 * a);
    const pBreach10 = 1 - Math.exp(-lam * 10);
    return { meanZ, u0, xi, sigma, varA, cvarA, lam, pBreach10 };
  }

  // ── Shared Pillar 2 Math: Log-OU + CRR Recombining Binomial Lattice ──────
  function latticeModel(a, K, steps = 12) {
    const kappa = 4.6 + 0.16 * a;
    const theta = 0.0 - 0.15 * a;
    const sigma = 1.44;
    const sStat = sigma / Math.sqrt(2 * kappa);
    const dt = 0.1; // 100 ms steps
    const phi = Math.exp(-kappa * dt);
    const dx = sStat * Math.sqrt(1 - phi * phi);
    const x0 = theta;

    const eu = Array(steps + 1).fill(0);
    const am = Array(steps + 1).fill(0);
    const tree = Array.from({ length: steps + 1 }, () => []);

    for (let k = 0; k <= steps; k++) {
      const x = x0 + (2 * k - steps) * dx;
      const S = Math.exp(x);
      const pay = Math.max(0, S - K);
      eu[k] = pay;
      am[k] = pay;
      tree[steps][k] = { S, x, am: pay, eu: pay, ex: pay > 0 };
    }
    for (let n = steps - 1; n >= 0; n--) {
      for (let k = 0; k <= n; k++) {
        const x = x0 + (2 * k - n) * dx;
        const S = Math.exp(x);
        const p = Math.max(0.06, Math.min(0.94, 0.5 + (kappa * (theta - x) * dt) / (2 * dx)));
        const holdEu = p * eu[k + 1] + (1 - p) * eu[k];
        const holdAm = p * am[k + 1] + (1 - p) * am[k];
        const exVal = Math.max(0, S - K);
        const isEx = exVal > holdAm + 1e-6;
        eu[k] = holdEu;
        am[k] = Math.max(exVal, holdAm);
        tree[n][k] = { S, x, am: am[k], eu: eu[k], ex: isEx };
      }
    }
    return { eu: eu[0], am: am[0], prem: Math.max(0, am[0] - eu[0]), dx, x0, tree };
  }

  // ── Shared Pillar 3 Math: 7-Rule Consensus + Bandit Regret ───────────────
  const ARMS = [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5];
  const SCEN = [
    { wb: 1.0, wf: 0.2, we: 0.2 },
    { wb: 1.0, wf: 1.5, we: 0.2 },
    { wb: 1.0, wf: 0.4, we: 1.5 },
    { wb: 1.0, wf: 0.7, we: 0.6 },
  ];

  function computeGameSuite(w = STATE) {
    const pts = [0, ...ARMS].map((a) => {
      const p = utilParts(a, w);
      return { a, u1: p.ben, u2: -(p.side + p.en), u: p.u };
    });
    const d1 = Math.min(...pts.map((p) => p.u1));
    const d2 = Math.min(...pts.map((p) => p.u2));
    const cand = pts.filter((p) => p.a > 0);
    const nbsPt = cand[argmax(cand, (p) => (p.u1 > d1 && p.u2 > d2 ? (p.u1 - d1) * (p.u2 - d2) : -1))];

    const oracle = ARMS[argmax(ARMS, (a) => utilParts(a, w).u)];
    const scen = [...SCEN, w];
    const A = ARMS.map((a) => scen.map((sc) => utilParts(a, sc).u));
    const minimax = ARMS[argmax(A, (row) => Math.min(...row))];

    // Quick MWU mixed Nash top arm
    const K = ARMS.length, S = scen.length;
    const flat = A.flat(), lo = Math.min(...flat), hi = Math.max(...flat);
    const nm = (v) => (v - lo) / (hi - lo || 1);
    const Lx = Array(K).fill(0), Ly = Array(S).fill(0), xs = Array(K).fill(0);
    const sm = (v) => { const m = Math.max(...v); const e = v.map((x) => Math.exp(x - m)); const z = e.reduce((p, q) => p + q, 0); return e.map((x) => x / z); };
    for (let t = 0; t < 300; t++) {
      const x = sm(Lx.map((v) => 0.1 * v)), y = sm(Ly.map((v) => -0.1 * v));
      for (let i = 0; i < K; i++) { xs[i] += x[i]; let g = 0; for (let j = 0; j < S; j++) g += nm(A[i][j]) * y[j]; Lx[i] += g; }
      for (let j = 0; j < S; j++) { let g = 0; for (let i = 0; i < K; i++) g += nm(A[i][j]) * x[i]; Ly[j] += g; }
    }
    const nash = ARMS[argmax(xs, (v) => v)];
    const nbs = nbsPt.a;
    const stack = oracle;
    const robust = ARMS[argmax(ARMS, (a) => w.wb * (dBeta(a) - 0.55) - w.wf * Math.max(0, ftgVal(a) + 0.36 - PHYS.tau) - 6 * w.we * Math.pow(a / PHYS.amax, 2))];

    // Seeded Bandit Regret Race (T = 90 windows, averaged over 24 fast trials)
    const T = 90, M = 24, SIG = 1.25, FTG_MAX = 3.8;
    const MU = ARMS.map((a) => utilParts(a, w).u);
    const bi = argmax(MU, (v) => v);
    const curves = {
      exhaustive: new Float64Array(T + 1),
      ucb: new Float64Array(T + 1),
      thompson: new Float64Array(T + 1),
      safe: new Float64Array(T + 1),
    };
    const thompWins = Array(K).fill(0);
    for (const id of Object.keys(curves)) {
      for (let m = 0; m < M; m++) {
        const r = seededRng(2026 + m * 997 + id.length * 73);
        const n = Array(K).fill(0), sum = Array(K).fill(0), fsum = Array(K).fill(0);
        let reg = 0, frontier = 0;
        for (let t = 1; t <= T; t++) {
          let i;
          const untried = n.findIndex((x) => x === 0);
          if (id === "exhaustive") i = (t - 1) % K;
          else if (id === "safe") {
            if (n[frontier] >= 2 && fsum[frontier] / n[frontier] + 0.25 < FTG_MAX && frontier < K - 1) frontier++;
            const cands = [];
            for (let j = 0; j <= frontier; j++) if (!(n[j] >= 2 && fsum[j] / n[j] > FTG_MAX)) cands.push(j);
            const un = cands.find((j) => n[j] === 0);
            i = un != null ? un : cands[argmax(cands, (j) => sum[j] / n[j] + SIG * Math.sqrt((2 * Math.log(t)) / n[j]))];
          } else if (untried >= 0) i = untried;
          else if (id === "ucb") i = argmax(n, (x, j) => sum[j] / x + SIG * Math.sqrt((2 * Math.log(t)) / x));
          else i = argmax(n, (x, j) => sum[j] / x + (SIG / Math.sqrt(x)) * r.gauss());
          const a = ARMS[i];
          const db = dBeta(a) + 1.15 * r.gauss(), fg = ftgVal(a) + 0.75 * r.gauss();
          const rew = w.wb * db - w.wf * Math.max(0, fg - PHYS.tau) - 6 * w.we * Math.pow(a / PHYS.amax, 2);
          n[i]++; sum[i] += rew; fsum[i] += fg;
          reg += Math.max(0, MU[bi] - MU[i]);
          curves[id][t] += reg / M;
        }
        if (id === "thompson") thompWins[argmax(n, (x) => x)]++;
      }
    }
    const bandit = ARMS[argmax(thompWins, (v) => v)];

    const rules = [
      { name: "Oracle U(a)", pick: oracle },
      { name: "Minimax", pick: minimax },
      { name: "Zero-Sum Nash", pick: nash },
      { name: "Nash Bargaining", pick: nbs },
      { name: "Stackelberg", pick: stack },
      { name: "Robust Stack.", pick: robust },
      { name: "Thompson Bandit", pick: bandit },
    ];
    const counts = ARMS.map((a) => rules.filter((r) => r.pick === a).length);
    const majIdx = argmax(counts, (c) => c);
    return { pts, d1, d2, nbsPt, rules, counts, majA: ARMS[majIdx], majCnt: counts[majIdx], curves, T };
  }

  // ── 1. Slide Deck Controller & Exact 16:9 Stage Scaler ───────────────────
  const slides = Array.from(document.querySelectorAll(".slide"));
  const stage = document.getElementById("deck-stage");
  const viewport = document.getElementById("deck-viewport");
  const progressBar = document.getElementById("deck-progress");
  const progressFill = document.getElementById("deck-progress-fill");
  const counterEl = document.getElementById("hud-counter");
  const prevBtn = document.getElementById("hud-prev");
  const nextBtn = document.getElementById("hud-next");
  const ovBtn = document.getElementById("hud-overview");
  const fsBtn = document.getElementById("hud-fs");
  const ovModal = document.getElementById("overview-modal");
  const ovGrid = document.getElementById("overview-grid");
  const ovClose = document.getElementById("overview-close");

  let current = 0;

  function scaleStage() {
    const vw = viewport.clientWidth - 28;
    const vh = viewport.clientHeight - 54;
    const s = Math.min(vw / STAGE_W, vh / STAGE_H, 1.35);
    stage.style.transform = `scale(${Math.max(0.25, s).toFixed(4)})`;
  }

  function goTo(idx, updateHash = true) {
    closeZoom();
    const n = Math.max(0, Math.min(slides.length - 1, idx));
    current = n;
    slides.forEach((sl, i) => sl.classList.toggle("active", i === n));
    progressFill.style.width = `${((n + 1) / slides.length) * 100}%`;
    counterEl.textContent = `${String(n + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}`;
    prevBtn.disabled = n === 0;
    nextBtn.disabled = n === slides.length - 1;
    if (updateHash) history.replaceState(null, "", `#slide-${n + 1}`);
    syncOverviewActive();
  }

  function buildOverview() {
    clear(ovGrid);
    slides.forEach((sl, i) => {
      const card = document.createElement("div");
      card.className = "ov-card";
      card.innerHTML = `<div class="ov-num">Slide ${String(i + 1).padStart(2, "0")}</div><div class="ov-title">${sl.dataset.title || ""}</div><div class="ov-tag">${sl.dataset.tag || ""}</div>`;
      card.addEventListener("click", () => { ovModal.classList.remove("open"); goTo(i); });
      ovGrid.appendChild(card);
    });
  }

  function syncOverviewActive() {
    ovGrid.querySelectorAll(".ov-card").forEach((c, i) => c.classList.toggle("current", i === current));
  }

  prevBtn.addEventListener("click", () => goTo(current - 1));
  nextBtn.addEventListener("click", () => goTo(current + 1));
  ovBtn.addEventListener("click", () => ovModal.classList.toggle("open"));
  ovClose.addEventListener("click", () => ovModal.classList.remove("open"));
  fsBtn.addEventListener("click", () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
    else document.exitFullscreen?.();
  });
  progressBar.addEventListener("click", (e) => {
    const r = progressBar.getBoundingClientRect();
    goTo(Math.floor(Math.max(0, Math.min(0.9999, (e.clientX - r.left) / r.width)) * slides.length));
  });
  document.addEventListener("keydown", (e) => {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
    if (e.key === "Escape") { if (zoomedEl) { closeZoom(); return; } ovModal.classList.remove("open"); return; }
    if (e.key === "g" || e.key === "G") { ovModal.classList.toggle("open"); return; }
    if (e.key === "f" || e.key === "F") { fsBtn.click(); return; }
    if (ovModal.classList.contains("open")) return;
    if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") { e.preventDefault(); goTo(current + 1); }
    else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); goTo(current - 1); }
    else if (e.key === "Home") goTo(0);
    else if (e.key === "End") goTo(slides.length - 1);
  });
  let touchX = null;
  viewport.addEventListener("touchstart", (e) => { touchX = e.changedTouches[0].clientX; }, { passive: true });
  viewport.addEventListener("touchend", (e) => {
    if (touchX == null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    touchX = null;
    if (Math.abs(dx) > 55) goTo(current + (dx < 0 ? 1 : -1));
  }, { passive: true });
  window.addEventListener("resize", scaleStage);
  document.addEventListener("fullscreenchange", () => setTimeout(scaleStage, 80));

  // ── 2. Slide 03: Interactive Pioneers Timeline (Focused on 3 Main Pillars) ─
  const MILESTONES = [
    {
      year: "1928–43", who: "Fisher · Tippett · Gnedenko", nobel: false, pillar: "Pillar 1 · EVT",
      field: "Extreme Value Theorem (GEV)",
      finance: "Classified the exact limiting distributions of block maxima—founding modern catastrophic risk and tail modeling.",
      dbs: "NeuroRisk: Models 1-second LFP block maxima to bound worst-case breakthrough β bursts over clinical horizons.",
    },
    {
      year: "1933", who: "William R. Thompson", nobel: false, pillar: "Pillar 3 · Bandits",
      field: "Thompson Sampling (Bandits)",
      finance: "Introduced Bayesian posterior sampling to balance exploration vs. exploitation in sequential trials and capital allocation.",
      dbs: "NeuroGame & neuroReader: Samples each contact×amplitude posterior to find optimal DBS settings in far fewer 2-s windows.",
    },
    {
      year: "1934", who: "Heinrich von Stackelberg", nobel: false, pillar: "Pillar 3 · Games",
      field: "Leader–Follower Game",
      finance: "Formalized hierarchical strategic commitment where a leader acts first anticipating the follower's optimal response.",
      dbs: "NeuroGame: Clinician (leader) commits to amplitude a anticipating the brain circuit's fitted β sigmoid and FTG hinge response.",
    },
    {
      year: "1944", who: "von Neumann & Morgenstern", nobel: false, pillar: "Pillar 3 · Games",
      field: "Expected Utility & Minimax",
      finance: "Established axiomatic utility theory and the Minimax Theorem for zero-sum decisions under adversarial uncertainty.",
      dbs: "NeuroGame: Clinician vs. Nature zero-sum game guarantees the highest worst-case utility across unknown clinical priorities.",
    },
    {
      year: "1950", who: "John F. Nash Jr.", nobel: "Nobel 1994", pillar: "Pillar 3 · Games",
      field: "Nash Equilibrium & Bargaining",
      finance: "Proved mixed-strategy equilibrium existence and derived the unique Pareto-optimal Cooperative Bargaining solution.",
      dbs: "neuroReader: Finds the fairest Efficacy (Δβ) vs. Safety (FTG + energy) compromise on the Pareto frontier.",
    },
    {
      year: "1973–76", who: "Black, Scholes & Merton", nobel: "Nobel 1997", pillar: "Pillar 2 · Options",
      field: "Options Pricing & Black-76",
      finance: "Revolutionized derivatives markets with closed-form option pricing, hedging Greeks (Δ, Γ, Vega, Θ), and dynamic replication.",
      dbs: "NeuroOptions: Prices β burst severity above strike K under Log-OU dynamics and introduces Alpha (∂Π/∂a) for DBS sensitivity.",
    },
    {
      year: "1974–75", who: "Pickands · Balkema · de Haan", nobel: false, pillar: "Pillar 1 · EVT",
      field: "Peaks-Over-Threshold (GPD)",
      finance: "Proved that tail exceedances above a high threshold converge to the Generalized Pareto Distribution—cornerstone of bank tail risk.",
      dbs: "NeuroRisk: Fits declustered GPD tails above baseline P90 to compute EVT-VaR₉₉.₉ and Poisson cluster burst breach rates.",
    },
    {
      year: "1979", who: "Cox, Ross & Rubinstein", nobel: false, pillar: "Pillar 2 · Binomial",
      field: "Binomial Options Lattice (CRR)",
      finance: "Created recombining discrete-time trees with backward induction—pricing American early exercise and real-option flexibility.",
      dbs: "NeuroBinomial: 100 ms empirical-Bayes lattices price adaptive DBS (Am − Eu) and solve optimal closed-loop policies a*(x).",
    },
    {
      year: "1995–2002", who: "Kupiec · Artzner · Auer (UCB1)", nobel: false, pillar: "Pillars 1 & 3",
      field: "Coherent CVaR & Safe Bandits",
      finance: "Kupiec VaR backtesting ('95), Artzner et al. coherent Expected Shortfall / CVaR ('99), and Auer UCB1 finite-time regret bounds ('02).",
      dbs: "NeuroRisk (CVaR & Kupiec backtests) + neuroReader (UCB1 & Safe-UCB conservative amplitude escalation under FTG limits).",
    },
  ];

  function initTimeline() {
    const svg = document.getElementById("svg-timeline");
    const detail = document.getElementById("tl-detail");
    if (!svg || !detail) return;
    let activeIdx = 5; // Black-Scholes-Merton default

    function draw() {
      clear(svg);
      const W = 1240, yAxis = 158, x0 = 112, x1 = W - 112;
      const sx = (i) => x0 + (i / (MILESTONES.length - 1)) * (x1 - x0);
      add(svg, "line", { x1: x0, y1: yAxis, x2: x1, y2: yAxis, stroke: COL.navy, "stroke-width": 3 });

      // Pillar legend badges at top
      const leg = [
        { x: 72,  lbl: "Pillar 1 · Extreme Value Theory", col: COL.navy },
        { x: 460, lbl: "Pillar 2 · Binomial & Option Theory", col: COL.gold },
        { x: 870, lbl: "Pillar 3 · Game & Bandit Theory", col: COL.crimson },
      ];
      leg.forEach((l) => {
        add(svg, "circle", { cx: l.x, cy: 20, r: 5.5, fill: l.col });
        add(svg, "text", { x: l.x + 12, y: 24, "font-size": 12, "font-weight": 700, fill: l.col, class: "sans" }, l.lbl);
      });

      MILESTONES.forEach((m, i) => {
        const cx = sx(i);
        const top = i % 2 === 0;
        const isAct = i === activeIdx;
        const pCol = m.pillar.includes("Pillar 1") ? COL.navy : m.pillar.includes("Pillar 2") ? COL.goldBright : COL.crimson;
        const stemEnd = top ? yAxis - 54 : yAxis + 54;
        const g = add(svg, "g", { style: "cursor:pointer" });

        add(g, "line", { x1: cx, y1: yAxis, x2: cx, y2: stemEnd, stroke: isAct ? COL.crimson : pCol, "stroke-width": isAct ? 3 : 1.8, opacity: isAct ? 1 : 0.7 });
        if (isAct) add(g, "circle", { cx, cy: yAxis, r: 16, fill: COL.crimsonSoft, stroke: COL.crimson, "stroke-width": 1.6 });
        add(g, "circle", { cx, cy: yAxis, r: m.nobel ? 10 : 8, fill: isAct ? COL.crimson : (m.nobel ? COL.goldBright : pCol), stroke: COL.white, "stroke-width": 2.2 });

        add(g, "text", { x: cx, y: top ? yAxis + 24 : yAxis - 16, "text-anchor": "middle", "font-size": 12.5, "font-weight": 700, fill: isAct ? COL.crimson : COL.navy, class: "sans" }, m.year);

        const ly1 = top ? stemEnd - 28 : stemEnd + 17;
        const ly2 = top ? stemEnd - 11 : stemEnd + 34;
        const anc = i === 0 ? "start" : i === MILESTONES.length - 1 ? "end" : "middle";
        const lx = i === 0 ? Math.max(16, cx - 72) : i === MILESTONES.length - 1 ? Math.min(W - 16, cx + 72) : cx;
        add(g, "text", { x: lx, y: ly1, "text-anchor": anc, "font-size": 12.5, "font-weight": 700, fill: isAct ? COL.crimson : COL.ink }, m.who);
        add(g, "text", { x: lx, y: ly2, "text-anchor": anc, "font-size": 10.8, "font-weight": 600, fill: m.nobel ? COL.gold : COL.muted, class: "sans" }, m.nobel ? `★ ${m.nobel}` : m.field);

        g.addEventListener("click", () => { activeIdx = i; draw(); });
      });

      const m = MILESTONES[activeIdx];
      detail.innerHTML = `
        <div>
          <div style="display:flex;gap:6px;align-items:center;margin-bottom:5px;flex-wrap:wrap;">
            <span class="p-badge">${m.year}</span>
            ${m.nobel ? `<span class="p-badge nobel">★ ${m.nobel}</span>` : ""}
            <span class="p-badge crimson">${m.pillar}</span>
          </div>
          <div style="font-size:22px;font-weight:700;color:var(--navy);line-height:1.18;">${m.who}</div>
          <div style="font-family:var(--sans);font-size:13.5px;color:var(--slate);margin-top:3px;">${m.field}</div>
        </div>
        <div style="border-left:1.5px solid var(--border);padding-left:16px;">
          <div style="font-family:var(--sans);font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--navy);margin-bottom:3px;">Finance Origin</div>
          <div style="font-size:16.5px;line-height:1.34;color:var(--ink);">${m.finance}</div>
        </div>
        <div style="border-left:1.5px solid var(--border);padding-left:16px;">
          <div style="font-family:var(--sans);font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--crimson);margin-bottom:3px;">DBS Analogy</div>
          <div style="font-size:16.5px;line-height:1.34;color:var(--ink);">${m.dbs}</div>
        </div>`;
    }
    draw();
  }

  // ── 3. Slide 04: Feasibility Study Interconnected Architecture SVG ───────
  function renderArchDiagram() {
    const svg = document.getElementById("svg-arch");
    if (!svg) return;
    clear(svg);
    const defs = add(svg, "defs", {});
    const mk = add(defs, "marker", { id: "ar-r", viewBox: "0 0 10 10", refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto" });
    add(mk, "path", { d: "M1,1.5 L9,5 L1,8.5 Z", fill: COL.crimson });
    const mk2 = add(defs, "marker", { id: "ar-n", viewBox: "0 0 10 10", refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto" });
    add(mk2, "path", { d: "M1,1.5 L9,5 L1,8.5 Z", fill: COL.navy });

    // Input Box: Single-Subject Feasibility Recording
    add(svg, "rect", { x: 10, y: 38, width: 200, height: 118, rx: 8, fill: COL.white, stroke: COL.navy, "stroke-width": 2 });
    add(svg, "rect", { x: 10, y: 38, width: 200, height: 28, rx: 8, fill: COL.navy });
    add(svg, "text", { x: 110, y: 57, "text-anchor": "middle", fill: COL.white, "font-size": 12.5, "font-weight": 700, class: "sans" }, "Single-Subject Sample");
    add(svg, "text", { x: 110, y: 88, "text-anchor": "middle", fill: COL.ink, "font-size": 14, "font-weight": 700 }, "Percept™ 250 Hz LFP");
    add(svg, "text", { x: 110, y: 110, "text-anchor": "middle", fill: COL.slate, "font-size": 12, class: "sans" }, "Amplitude staircase titration");
    add(svg, "text", { x: 110, y: 130, "text-anchor": "middle", fill: COL.slate, "font-size": 12, class: "sans" }, "SenSight™ bipolar contacts");

    add(svg, "line", { x1: 212, y1: 97, x2: 248, y2: 97, stroke: COL.navy, "stroke-width": 2.2, "marker-end": "url(#ar-n)" });

    // Shared Causal DSP Backbone
    add(svg, "rect", { x: 252, y: 38, width: 210, height: 118, rx: 8, fill: COL.navySoft, stroke: COL.navyMid, "stroke-width": 2 });
    add(svg, "rect", { x: 252, y: 38, width: 210, height: 28, rx: 8, fill: COL.navyMid });
    add(svg, "text", { x: 357, y: 57, "text-anchor": "middle", fill: COL.white, "font-size": 12.5, "font-weight": 700, class: "sans" }, "Shared Causal DSP");
    add(svg, "text", { x: 357, y: 88, "text-anchor": "middle", fill: COL.ink, "font-size": 13.5, "font-weight": 700 }, "1/f-Corrected β & FTG");
    add(svg, "text", { x: 357, y: 110, "text-anchor": "middle", fill: COL.slate, "font-size": 12, class: "sans" }, "20 ms / 100 ms RMS envelopes");
    add(svg, "text", { x: 357, y: 130, "text-anchor": "middle", fill: COL.crimson, "font-size": 12, "font-weight": 700, class: "sans" }, "0 mA baseline-normalized");

    // 3 Fan-Out Branches to the 3 Main Pillars
    const pillars = [
      { y: 10,  title: "Pillar 1 · Extreme Value Theory", sub: "VaR · CVaR · GPD Tails · Breach Budget", fill: COL.white, stroke: COL.navy, tcol: COL.navy },
      { y: 72,  title: "Pillar 2 · Binomial & Option Theory", sub: "Log-OU · CRR Lattice · Am−Eu (aDBS)", fill: COL.goldSoft, stroke: COL.goldBright, tcol: COL.gold },
      { y: 134, title: "Pillar 3 · Game & Bandit Theory", sub: "Safe-UCB · Minimax · Nash · Stackelberg", fill: COL.crimsonSoft, stroke: COL.crimson, tcol: COL.crimson },
    ];
    pillars.forEach((p) => {
      const cy = p.y + 25;
      add(svg, "path", { d: `M462,97 C486,97 486,${cy} 512,${cy}`, fill: "none", stroke: p.stroke, "stroke-width": 2.2, "marker-end": "url(#ar-r)" });
      add(svg, "rect", { x: 516, y: p.y, width: 268, height: 50, rx: 7, fill: p.fill, stroke: p.stroke, "stroke-width": 2 });
      add(svg, "text", { x: 530, y: p.y + 21, fill: p.tcol, "font-size": 13, "font-weight": 700, class: "sans" }, p.title);
      add(svg, "text", { x: 530, y: p.y + 39, fill: COL.slate, "font-size": 11.8, class: "sans" }, p.sub);
      // Converge into Unified Studio
      add(svg, "path", { d: `M784,${cy} C812,${cy} 812,97 836,97`, fill: "none", stroke: p.stroke, "stroke-width": 2.2, "marker-end": "url(#ar-r)" });
    });

    // Unified Decision Studio
    add(svg, "rect", { x: 840, y: 38, width: 175, height: 118, rx: 8, fill: COL.white, stroke: COL.crimson, "stroke-width": 2.2 });
    add(svg, "rect", { x: 840, y: 38, width: 175, height: 28, rx: 8, fill: COL.crimson });
    add(svg, "text", { x: 927, y: 57, "text-anchor": "middle", fill: COL.white, "font-size": 12.5, "font-weight": 700, class: "sans" }, "Linked Decision View");
    add(svg, "text", { x: 927, y: 88, "text-anchor": "middle", fill: COL.ink, "font-size": 13.5, "font-weight": 700 }, "neuroReader Studio");
    add(svg, "text", { x: 927, y: 110, "text-anchor": "middle", fill: COL.slate, "font-size": 11.8, class: "sans" }, "Synchronized amplitude a");
    add(svg, "text", { x: 927, y: 130, "text-anchor": "middle", fill: COL.crimson, "font-size": 11.8, "font-weight": 700, class: "sans" }, "Cross-pillar agreement");

    add(svg, "line", { x1: 1017, y1: 97, x2: 1048, y2: 97, stroke: COL.teal, "stroke-width": 2.4, "stroke-dasharray": "5 3", "marker-end": "url(#ar-n)" });

    // Next Phase: Multi-Subject Cohort
    add(svg, "rect", { x: 1052, y: 38, width: 178, height: 118, rx: 8, fill: COL.tealSoft, stroke: COL.teal, "stroke-width": 2, "stroke-dasharray": "6 3" });
    add(svg, "rect", { x: 1052, y: 38, width: 178, height: 28, rx: 8, fill: COL.teal });
    add(svg, "text", { x: 1141, y: 57, "text-anchor": "middle", fill: COL.white, "font-size": 12, "font-weight": 700, class: "sans" }, "Next: Cohort Expansion");
    add(svg, "text", { x: 1141, y: 88, "text-anchor": "middle", fill: COL.ink, "font-size": 13.5, "font-weight": 700 }, "Multi-Subject Study");
    add(svg, "text", { x: 1141, y: 110, "text-anchor": "middle", fill: COL.slate, "font-size": 11.8, class: "sans" }, "STN & GPi generalization");
    add(svg, "text", { x: 1141, y: 130, "text-anchor": "middle", fill: COL.teal, "font-size": 11.8, "font-weight": 700, class: "sans" }, "Blinded UPDRS validation");
  }

  // ── 4. Slide 06: LIVE EVT, VaR, CVaR & Breach Risk Desk ──────────────────
  function renderEVTDesk() {
    const svg = document.getElementById("svg-evt-live");
    if (!svg) return;
    const a = STATE.amp, alpha = STATE.alpha;
    const m = evtMetrics(a, alpha);

    // Find lowest amplitude with P(breach in 10s) <= 10%
    let pickA = 4.5;
    for (let aa = 0; aa <= 4.51; aa += 0.1) {
      if (evtMetrics(aa, alpha).pBreach10 <= 0.10) { pickA = aa; break; }
    }

    document.getElementById("evt-a-val").textContent = `${a.toFixed(1)} mA`;
    document.getElementById("evt-alpha-val").textContent = `${alpha}%`;
    document.getElementById("evt-var").textContent = `${m.varA.toFixed(2)}×`;
    document.getElementById("evt-cvar").textContent = `${m.cvarA.toFixed(2)}×`;
    document.getElementById("evt-pbreach").textContent = `${(m.pBreach10 * 100).toFixed(1)}%`;
    document.getElementById("evt-pick").textContent = `${pickA.toFixed(1)} mA`;

    clear(svg);
    const W = 790, H = 445;

    // Top Panel: Heavy-tailed empirical β distribution vs Naive Gaussian + VaR + CVaR
    const p1 = { l: 56, r: 24, t: 32, b: 248 };
    const pw = W - p1.l - p1.r, ph1 = H - p1.t - p1.b;
    const sx1 = lin(0, 5.2, p1.l, p1.l + pw);
    const sy1 = lin(0, 1.05, p1.t + ph1, p1.t);

    add(svg, "text", { x: p1.l, y: 21, "font-size": 14.5, "font-weight": 700, fill: COL.navy, class: "sans" },
      `A. Causal β Distribution (a = ${a.toFixed(1)} mA) — Heavy GPD Tail vs. Gaussian`);
    add(svg, "rect", { x: p1.l, y: p1.t, width: pw, height: ph1, fill: COL.white, stroke: COL.silver });

    const sdG = 0.34 + 0.24 * Math.exp(-0.25 * a);
    const gaussPdf = (x) => (1 / (sdG * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * Math.pow((x - m.meanZ) / sdG, 2));
    const heavyPdf = (x) => {
      if (x <= 0.05) return 0;
      const body = 0.85 * (1 / (x * 0.36 * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * Math.pow((Math.log(x) - Math.log(Math.max(0.25, m.meanZ * 0.92))) / 0.36, 2));
      const tail = x > m.u0 * 0.85 ? (0.36 * Math.exp(-0.35 * a)) * Math.pow(1 + m.xi * Math.max(0, x - m.u0 * 0.85) / m.sigma, -(1 / m.xi + 1)) / m.sigma : 0;
      return Math.min(1.02, body + tail);
    };

    const xs = [];
    for (let x = 0.08; x <= 5.15; x += 0.04) xs.push(x);

    // Shade CVaR tail beyond VaR
    const vClamped = Math.min(5.05, m.varA);
    const tailPoly = [[sx1(vClamped), sy1(0)]];
    xs.filter((x) => x >= vClamped).forEach((x) => tailPoly.push([sx1(x), sy1(heavyPdf(x))]));
    tailPoly.push([sx1(5.15), sy1(0)]);
    add(svg, "path", { d: pathStr(tailPoly) + " Z", fill: COL.crimson, opacity: 0.24 });

    add(svg, "path", { d: pathStr(xs.map((x) => [sx1(x), sy1(Math.min(1.02, gaussPdf(x)))])), fill: "none", stroke: COL.muted, "stroke-width": 2, "stroke-dasharray": "6 5" });
    add(svg, "path", { d: pathStr(xs.map((x) => [sx1(x), sy1(heavyPdf(x))])), fill: "none", stroke: COL.navy, "stroke-width": 2.8 });

    // VaR & CVaR vertical lines
    add(svg, "line", { x1: sx1(vClamped), y1: p1.t + 26, x2: sx1(vClamped), y2: p1.t + ph1, stroke: COL.gold, "stroke-width": 2.2 });
    add(svg, "text", { x: sx1(vClamped), y: p1.t + 20, "text-anchor": "middle", "font-size": 11.5, "font-weight": 700, fill: COL.gold, class: "sans" }, `VaR_${alpha}: ${m.varA.toFixed(2)}×`);

    const cClamped = Math.min(5.05, m.cvarA);
    add(svg, "line", { x1: sx1(cClamped), y1: p1.t + 46, x2: sx1(cClamped), y2: p1.t + ph1, stroke: COL.crimson, "stroke-width": 2.4 });
    const cAnc = cClamped > 3.7 ? "end" : "start";
    add(svg, "text", { x: sx1(cClamped) + (cAnc === "end" ? -6 : 6), y: p1.t + 58, "text-anchor": cAnc, "font-size": 11.5, "font-weight": 700, fill: COL.crimson, class: "sans" }, `CVaR: ${m.cvarA.toFixed(2)}×`);

    // Legend top-right
    add(svg, "line", { x1: p1.l + pw - 210, y1: p1.t + 16, x2: p1.l + pw - 186, y2: p1.t + 16, stroke: COL.navy, "stroke-width": 2.8 });
    add(svg, "text", { x: p1.l + pw - 180, y: p1.t + 20, "font-size": 11, "font-weight": 700, fill: COL.navy, class: "sans" }, "Empirical Heavy-Tail LFP");
    add(svg, "line", { x1: p1.l + pw - 210, y1: p1.t + 33, x2: p1.l + pw - 186, y2: p1.t + 33, stroke: COL.muted, "stroke-width": 2, "stroke-dasharray": "6 5" });
    add(svg, "text", { x: p1.l + pw - 180, y: p1.t + 37, "font-size": 11, "font-weight": 600, fill: COL.muted, class: "sans" }, "Naive Gaussian Fit");

    [0, 1, 2, 3, 4, 5].forEach((v) => {
      add(svg, "text", { x: sx1(v), y: p1.t + ph1 + 16, "text-anchor": "middle", "font-size": 11, fill: COL.muted, class: "sans" }, `${v}×`);
    });

    // Bottom Panel: 10-Second Breach Probability vs Amplitude with ε = 10% Risk Budget
    const p2 = { l: 56, r: 24, t: 256, b: 36 };
    const ph2 = H - p2.t - p2.b;
    const sx2 = lin(0, 4.5, p2.l, p2.l + pw);
    const sy2 = lin(0, 100, p2.t + ph2, p2.t);

    add(svg, "text", { x: p2.l, y: p2.t - 10, "font-size": 14.5, "font-weight": 700, fill: COL.navy, class: "sans" },
      "B. 10-Second Extreme Burst Breach Risk vs. Budget ε = 10%");
    add(svg, "rect", { x: p2.l, y: p2.t, width: pw, height: ph2, fill: COL.white, stroke: COL.silver });

    // Safe risk-budget region below 10% (label in open upper-right corner, zero curve/cursor overlap)
    add(svg, "rect", { x: p2.l, y: sy2(10), width: pw, height: sy2(0) - sy2(10), fill: COL.tealSoft });
    add(svg, "line", { x1: p2.l, y1: sy2(10), x2: p2.l + pw, y2: sy2(10), stroke: COL.teal, "stroke-width": 1.8, "stroke-dasharray": "6 4" });
    add(svg, "text", { x: p2.l + pw - 8, y: p2.t + 18, "text-anchor": "end", "font-size": 11.5, "font-weight": 700, fill: COL.teal, class: "sans" },
      `-- Risk Budget ε = 10%  ·  Lowest-energy pick: ${pickA.toFixed(1)} mA`);

    const bPts = [];
    for (let aa = 0; aa <= 4.51; aa += 0.1) bPts.push([sx2(aa), sy2(evtMetrics(aa, alpha).pBreach10 * 100)]);
    add(svg, "path", { d: pathStr(bPts), fill: "none", stroke: COL.crimson, "stroke-width": 2.8 });

    // Risk-budget pick star dot
    add(svg, "circle", { cx: sx2(pickA), cy: sy2(evtMetrics(pickA, alpha).pBreach10 * 100), r: 6.5, fill: COL.teal, stroke: COL.white, "stroke-width": 2 });
    // Live amplitude cursor
    add(svg, "line", { x1: sx2(a), y1: p2.t, x2: sx2(a), y2: p2.t + ph2, stroke: COL.navy, "stroke-width": 1.8 });
    add(svg, "circle", { cx: sx2(a), cy: sy2(m.pBreach10 * 100), r: 6, fill: COL.crimson, stroke: COL.white, "stroke-width": 1.8 });

    [0, 25, 50, 75, 100].forEach((v) => {
      add(svg, "text", { x: p2.l - 8, y: sy2(v) + 4, "text-anchor": "end", "font-size": 11, fill: COL.muted, class: "sans" }, `${v}%`);
    });
    [0, 1, 2, 3, 4].forEach((aa) => {
      add(svg, "text", { x: sx2(aa), y: p2.t + ph2 + 16, "text-anchor": "middle", "font-size": 11, fill: COL.muted, class: "sans" }, `${aa.toFixed(1)} mA`);
    });
    add(svg, "text", { x: p2.l + pw / 2, y: H - 4, "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: COL.navy, class: "sans" },
      "Stimulation Amplitude a (mA)");
  }

  // ── 5. Slide 08: LIVE CRR Binomial Lattice + Option Pricing Desk ─────────
  function renderOptionsDesk() {
    const svg = document.getElementById("svg-options");
    if (!svg) return;
    const a = STATE.amp, K = STATE.K;
    const lv = latticeModel(a, K, 12);
    const lvPlus = latticeModel(Math.min(4.5, a + 0.1), K, 12);
    const alpha = (lvPlus.eu - lv.eu) / 0.1;

    document.getElementById("opt-a-val").textContent = `${a.toFixed(1)} mA`;
    document.getElementById("opt-k-val").textContent = `${K.toFixed(2)}× base`;
    document.getElementById("opt-eu").textContent = lv.eu.toFixed(3);
    document.getElementById("opt-am").textContent = lv.am.toFixed(3);
    document.getElementById("opt-prem").textContent = `+${lv.prem.toFixed(3)}`;
    document.getElementById("opt-alpha").textContent = `${alpha.toFixed(3)} /mA`;

    clear(svg);
    const W = 790, H = 445;

    // Top Panel: Interactive Recombining CRR Binomial Lattice (5 steps = 500 ms visual clarity!)
    const visSteps = 5;
    const visTree = latticeModel(a, K, visSteps).tree;
    const p1 = { l: 56, r: 24, t: 32, b: 238 };
    const pw = W - p1.l - p1.r, ph1 = H - p1.t - p1.b;

    add(svg, "text", { x: p1.l, y: 21, "font-size": 14.5, "font-weight": 700, fill: COL.navy, class: "sans" },
      `A. CRR Binomial Lattice (100 ms steps · a = ${a.toFixed(1)} mA · K = ${K.toFixed(2)}×)`);
    add(svg, "rect", { x: p1.l, y: p1.t, width: pw, height: ph1, fill: COL.white, stroke: COL.silver });

    // Legend inside top-left of tree panel
    add(svg, "circle", { cx: p1.l + 18, cy: p1.t + 16, r: 5.5, fill: COL.crimson });
    add(svg, "text", { x: p1.l + 29, y: p1.t + 20, "font-size": 11, "font-weight": 700, fill: COL.crimson, class: "sans" }, "Intervene (aDBS Early Exercise)");
    add(svg, "circle", { cx: p1.l + 220, cy: p1.t + 16, r: 5.5, fill: COL.navy });
    add(svg, "text", { x: p1.l + 231, y: p1.t + 20, "font-size": 11, "font-weight": 700, fill: COL.navy, class: "sans" }, "Hold / Wait (Mean-Reverting)");

    const tx = (step) => p1.l + 44 + (step / visSteps) * (pw - 88);
    const ty = (step, k) => {
      // k=0 is bottom, k=step is top
      const center = p1.t + ph1 * 0.56;
      const dy = Math.min(26, (ph1 - 44) / (visSteps + 1));
      return center - (k - step / 2) * dy;
    };

    // Draw recombining branches first
    for (let n = 0; n < visSteps; n++) {
      for (let k = 0; k <= n; k++) {
        const x1 = tx(n), y1 = ty(n, k);
        add(svg, "line", { x1, y1, x2: tx(n + 1), y2: ty(n + 1, k + 1), stroke: COL.silver, "stroke-width": 1.5 });
        add(svg, "line", { x1, y1, x2: tx(n + 1), y2: ty(n + 1, k), stroke: COL.silver, "stroke-width": 1.5 });
      }
    }
    // Draw lattice nodes colored by American early-exercise boundary!
    for (let n = 0; n <= visSteps; n++) {
      add(svg, "text", { x: tx(n), y: p1.t + ph1 + 15, "text-anchor": "middle", "font-size": 10.8, fill: COL.muted, class: "sans" }, `${n * 100}ms`);
      for (let k = 0; k <= n; k++) {
        const nd = visTree[n][k];
        const cx = tx(n), cy = ty(n, k);
        const isEx = nd.ex;
        add(svg, "circle", { cx, cy, r: isEx ? 11.5 : 10, fill: isEx ? COL.crimson : COL.navy, stroke: COL.white, "stroke-width": 1.8 });
        add(svg, "text", { x: cx, y: cy + 3.5, "text-anchor": "middle", "font-size": 9.2, "font-weight": 700, fill: COL.white, class: "sans" }, nd.S.toFixed(1));
      }
    }

    // Bottom Panel: European vs American Option Value across Amplitude a
    const p2 = { l: 56, r: 24, t: 262, b: 36 };
    const ph2 = H - p2.t - p2.b;
    const sx2 = lin(0, 4.5, p2.l, p2.l + pw);
    const gridA = [];
    for (let aa = 0; aa <= 4.51; aa += 0.25) {
      const r2 = latticeModel(aa, K, 12);
      gridA.push({ a: aa, eu: r2.eu, am: r2.am });
    }
    const yMax2 = Math.max(0.45, ...gridA.map((d) => d.am)) * 1.15;
    const sy2 = lin(0, yMax2, p2.t + ph2, p2.t);

    add(svg, "text", { x: p2.l, y: p2.t - 10, "font-size": 14.5, "font-weight": 700, fill: COL.navy, class: "sans" },
      "B. Option Value vs. Amplitude — Gold Band = Value of aDBS (Am − Eu)");
    add(svg, "rect", { x: p2.l, y: p2.t, width: pw, height: ph2, fill: COL.white, stroke: COL.silver });

    const band = [...gridA.map((d) => [sx2(d.a), sy2(d.am)]), ...gridA.slice().reverse().map((d) => [sx2(d.a), sy2(d.eu)])];
    add(svg, "path", { d: pathStr(band) + " Z", fill: COL.goldBright, opacity: 0.22 });
    add(svg, "path", { d: pathStr(gridA.map((d) => [sx2(d.a), sy2(d.am)])), fill: "none", stroke: COL.gold, "stroke-width": 2.6 });
    add(svg, "path", { d: pathStr(gridA.map((d) => [sx2(d.a), sy2(d.eu)])), fill: "none", stroke: COL.navy, "stroke-width": 2.4, "stroke-dasharray": "6 4" });

    add(svg, "line", { x1: sx2(a), y1: p2.t, x2: sx2(a), y2: p2.t + ph2, stroke: COL.crimson, "stroke-width": 1.8 });
    add(svg, "circle", { cx: sx2(a), cy: sy2(lv.am), r: 5.5, fill: COL.gold, stroke: COL.white, "stroke-width": 1.6 });
    add(svg, "circle", { cx: sx2(a), cy: sy2(lv.eu), r: 5.5, fill: COL.navy, stroke: COL.white, "stroke-width": 1.6 });

    // Legend
    add(svg, "line", { x1: p2.l + pw - 275, y1: p2.t + 16, x2: p2.l + pw - 251, y2: p2.t + 16, stroke: COL.gold, "stroke-width": 2.6 });
    add(svg, "text", { x: p2.l + pw - 245, y: p2.t + 20, "font-size": 11, "font-weight": 700, fill: COL.gold, class: "sans" }, "American (aDBS)");
    add(svg, "line", { x1: p2.l + pw - 135, y1: p2.t + 16, x2: p2.l + pw - 111, y2: p2.t + 16, stroke: COL.navy, "stroke-width": 2.4, "stroke-dasharray": "6 4" });
    add(svg, "text", { x: p2.l + pw - 105, y: p2.t + 20, "font-size": 11, "font-weight": 700, fill: COL.navy, class: "sans" }, "European (cDBS)");

    [0, yMax2 * 0.5, yMax2].forEach((v) => {
      add(svg, "text", { x: p2.l - 8, y: sy2(v) + 4, "text-anchor": "end", "font-size": 11, fill: COL.muted, class: "sans" }, v.toFixed(2));
    });
    [0, 1, 2, 3, 4].forEach((aa) => {
      add(svg, "text", { x: sx2(aa), y: p2.t + ph2 + 16, "text-anchor": "middle", "font-size": 11, fill: COL.muted, class: "sans" }, `${aa.toFixed(1)} mA`);
    });
    add(svg, "text", { x: p2.l + pw / 2, y: H - 4, "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: COL.navy, class: "sans" },
      "Stimulation Amplitude a (mA)");
  }

  // ── 6. Slide 10: LIVE Bandit Regret Race + Pareto + 7-Rule Consensus ─────
  function renderGameDesk() {
    const svg = document.getElementById("svg-game");
    if (!svg) return;
    document.getElementById("gt-wb-val").textContent = STATE.wb.toFixed(2);
    document.getElementById("gt-wf-val").textContent = STATE.wf.toFixed(2);
    document.getElementById("gt-we-val").textContent = STATE.we.toFixed(2);

    const res = computeGameSuite(STATE);
    document.getElementById("gt-verdict").innerHTML =
      `<b>${res.majCnt}/7 Rules Agree on ${res.majA.toFixed(1)} mA</b><br>` +
      res.rules.map((r) => `<span style="color:${r.pick === res.majA ? "var(--crimson)" : "var(--slate)"};font-weight:${r.pick === res.majA ? 700 : 500}">${r.name}: ${r.pick.toFixed(1)}</span>`).join(" · ");

    clear(svg);
    const W = 790, H = 445;

    // Top Panel: Multi-Armed Bandit Cumulative Regret Race
    const p1 = { l: 56, r: 105, t: 32, b: 245 };
    const pw1 = W - p1.l - p1.r, ph1 = H - p1.t - p1.b;
    const yMaxR = Math.max(10, res.curves.exhaustive[res.T]) * 1.1;
    const sxR = lin(0, res.T, p1.l, p1.l + pw1);
    const syR = lin(0, yMaxR, p1.t + ph1, p1.t);

    add(svg, "text", { x: p1.l, y: 21, "font-size": 14.5, "font-weight": 700, fill: COL.navy, class: "sans" },
      "A. Bandit Regret Race (90 Windows) — Lower & Flatter Wins");
    add(svg, "rect", { x: p1.l, y: p1.t, width: pw1, height: ph1, fill: COL.white, stroke: COL.silver });

    const stratDefs = [
      { id: "exhaustive", lbl: "Exhaustive", col: COL.muted, dash: "6 4", w: 2.2 },
      { id: "ucb",        lbl: "UCB1",       col: COL.navy,  dash: null,  w: 2.4 },
      { id: "safe",       lbl: "Safe-UCB",   col: COL.teal,  dash: "8 3", w: 2.5 },
      { id: "thompson",   lbl: "Thompson",   col: COL.crimson, dash: null, w: 3.0 },
    ];
    const endLabs = [];
    stratDefs.forEach((st) => {
      const c = res.curves[st.id];
      const pts = [];
      for (let t = 0; t <= res.T; t += 2) pts.push([sxR(t), syR(c[t])]);
      add(svg, "path", { d: pathStr(pts), fill: "none", stroke: st.col, "stroke-width": st.w, "stroke-dasharray": st.dash });
      endLabs.push({ y: syR(c[res.T]), lbl: st.lbl, col: st.col });
    });
    // Declutter right-margin labels cleanly
    endLabs.sort((a, b) => a.y - b.y);
    for (let i = 1; i < endLabs.length; i++) if (endLabs[i].y - endLabs[i - 1].y < 15) endLabs[i].y = endLabs[i - 1].y + 15;
    endLabs.forEach((l) => {
      add(svg, "text", { x: p1.l + pw1 + 8, y: Math.min(p1.t + ph1 - 2, Math.max(p1.t + 12, l.y + 4)), "font-size": 11.5, "font-weight": 700, fill: l.col, class: "sans" }, l.lbl);
    });
    [0, Math.round(yMaxR / 2), Math.round(yMaxR)].forEach((v) => {
      add(svg, "text", { x: p1.l - 8, y: syR(v) + 4, "text-anchor": "end", "font-size": 11, fill: COL.muted, class: "sans" }, String(v));
    });
    [0, 30, 60, 90].forEach((t) => {
      add(svg, "text", { x: sxR(t), y: p1.t + ph1 + 15, "text-anchor": "middle", "font-size": 11, fill: COL.muted, class: "sans" }, `t=${t}`);
    });

    // Bottom Left: Pareto Nash Bargaining Frontier
    const bl = { l: 56, r: 425, t: 266, b: 36 };
    const bw = W - bl.l - bl.r, bh = H - bl.t - bl.b;
    const u1s = res.pts.map((p) => p.u1), u2s = res.pts.map((p) => p.u2);
    const sxP = lin(Math.min(...u1s) - 0.8, Math.max(...u1s) + 1.2, bl.l, bl.l + bw);
    const syP = lin(Math.min(...u2s) - 1.2, Math.max(...u2s) + 1.0, bl.t + bh, bl.t);

    add(svg, "text", { x: bl.l, y: bl.t - 10, "font-size": 12.2, "font-weight": 700, fill: COL.navy, class: "sans" }, "B. Pareto Nash Bargaining");
    add(svg, "text", { x: bl.l + bw, y: bl.t - 10, "text-anchor": "end", "font-size": 12, "font-weight": 700, fill: COL.crimson, class: "sans" }, `NBS Pick: ${res.nbsPt.a.toFixed(1)} mA`);
    add(svg, "rect", { x: bl.l, y: bl.t, width: bw, height: bh, fill: COL.white, stroke: COL.silver });
    const np = res.nbsPt;
    const gRx = sxP(res.d1), gRy = syP(np.u2), gRw = Math.max(2, sxP(np.u1) - gRx), gRh = Math.max(2, syP(res.d2) - gRy);
    add(svg, "rect", { x: gRx, y: gRy, width: gRw, height: gRh, fill: COL.crimson, opacity: 0.14, stroke: COL.crimson, "stroke-dasharray": "4 3", "stroke-width": 1.4 });
    add(svg, "path", { d: pathStr(res.pts.map((p) => [sxP(p.u1), syP(p.u2)])), fill: "none", stroke: COL.navy, "stroke-width": 2.2 });
    res.pts.forEach((p) => {
      const isN = p.a === np.a;
      add(svg, "circle", { cx: sxP(p.u1), cy: syP(p.u2), r: isN ? 6 : 3.5, fill: isN ? COL.crimson : COL.white, stroke: isN ? COL.crimson : COL.navy, "stroke-width": 1.8 });
    });
    add(svg, "text", { x: gRx + gRw / 2, y: gRy + gRh / 2 + 4, "text-anchor": "middle", "font-size": 11, "font-weight": 700, fill: COL.crimson, class: "sans" }, `Max Gain`);
    add(svg, "text", { x: bl.l + bw / 2, y: H - 6, "text-anchor": "middle", "font-size": 11, "font-weight": 600, fill: COL.slate, class: "sans" }, "Efficacy u₁ = w_β Δβ →");

    // Bottom Right: 7-Rule Consensus Vote Histogram
    const br = { l: 430, r: 22, t: 266, b: 36 };
    const rw = W - br.l - br.r, rh = H - br.t - br.b;
    const sxV = lin(0.1, 4.9, br.l, br.l + rw);
    const syV = lin(0, 8, br.t + rh, br.t);

    add(svg, "text", { x: br.l, y: br.t - 10, "font-size": 12.2, "font-weight": 700, fill: COL.navy, class: "sans" }, `C. 7-Rule Consensus (Winner: ${res.majA.toFixed(1)} mA)`);
    add(svg, "rect", { x: br.l, y: br.t, width: rw, height: rh, fill: COL.white, stroke: COL.silver });
    [0, 2, 4, 6].forEach((v) => {
      add(svg, "line", { x1: br.l, y1: syV(v), x2: br.l + rw, y2: syV(v), stroke: COL.grid });
      add(svg, "text", { x: br.l - 6, y: syV(v) + 4, "text-anchor": "end", "font-size": 10.5, fill: COL.muted, class: "sans" }, String(v));
    });
    const barW = (sxV(1.0) - sxV(0.5)) * 0.6;
    ARMS.forEach((a, i) => {
      const cx = sxV(a);
      add(svg, "text", { x: cx, y: br.t + rh + 15, "text-anchor": "middle", "font-size": 10.5, fill: COL.muted, class: "sans" }, a.toFixed(1));
      if (!res.counts[i]) return;
      const isM = a === res.majA;
      add(svg, "rect", { x: cx - barW / 2, y: syV(res.counts[i]), width: barW, height: syV(0) - syV(res.counts[i]), rx: 3, fill: isM ? COL.crimson : COL.navyMid });
      add(svg, "text", { x: cx, y: syV(res.counts[i]) - 5, "text-anchor": "middle", "font-size": 11.5, "font-weight": 700, fill: isM ? COL.crimson : COL.navy, class: "sans" }, String(res.counts[i]));
    });
    add(svg, "text", { x: br.l + rw / 2, y: H - 6, "text-anchor": "middle", "font-size": 11, "font-weight": 600, fill: COL.slate, class: "sans" }, "Amplitude (mA)");
  }

  // ── 7. Slide 11: DYNAMIC INTERCONNECTED 3-PILLAR COMMAND CENTER ──────────
  function renderInterconnectedStudio() {
    const svg = document.getElementById("svg-interconnected");
    if (!svg) return;
    const a = STATE.amp;
    const mEvt = evtMetrics(a, STATE.alpha);
    const mOpt = latticeModel(a, STATE.K, 12);
    const mGame = computeGameSuite(STATE);
    const uCur = utilParts(a, STATE).u;

    document.getElementById("sync-a-val").textContent = `${a.toFixed(1)} mA`;
    const inSweetSpot = mEvt.pBreach10 <= 0.15 && Math.abs(a - mGame.majA) <= 0.6;
    document.getElementById("sync-status").innerHTML = inSweetSpot
      ? `<span style="color:var(--teal)">● 3-Pillar Sweet Spot (${a.toFixed(1)} mA)</span>`
      : `<span style="color:var(--crimson)">● Consensus Pick: ${mGame.majA.toFixed(1)} mA (${mGame.majCnt}/7)</span>`;

    clear(svg);
    const W = 1240, H = 410;
    const panels = [
      { x: 0,   w: 398, col: COL.navy,    bg: COL.navySoft,    title: "PILLAR 1 · Extreme Value Theory (NeuroRisk)", kpi: `CVaR₉₅ = ${mEvt.cvarA.toFixed(2)}×  ·  P(breach) = ${(mEvt.pBreach10 * 100).toFixed(0)}%` },
      { x: 420, w: 398, col: COL.gold,    bg: COL.goldSoft,    title: "PILLAR 2 · Binomial & Options (aDBS Value)",  kpi: `Am = ${mOpt.am.toFixed(3)}  ·  Adaptivity = +${mOpt.prem.toFixed(3)}` },
      { x: 840, w: 400, col: COL.crimson, bg: COL.crimsonSoft, title: "PILLAR 3 · Game Theory & 7-Rule Consensus",   kpi: `U(a) = ${uCur.toFixed(2)}  ·  Majority = ${mGame.majA.toFixed(1)} mA (${mGame.majCnt}/7)` },
    ];

    panels.forEach((p) => {
      add(svg, "rect", { x: p.x, y: 0, width: p.w, height: H, rx: 8, fill: COL.white, stroke: COL.silver });
      add(svg, "rect", { x: p.x, y: 0, width: p.w, height: 36, rx: 8, fill: p.col });
      add(svg, "rect", { x: p.x, y: 26, width: p.w, height: 10, fill: p.col });
      add(svg, "text", { x: p.x + 14, y: 24, "font-size": 13.5, "font-weight": 700, fill: COL.white, class: "sans" }, p.title);
      add(svg, "rect", { x: p.x + 10, y: 44, width: p.w - 20, height: 32, rx: 5, fill: p.bg });
      add(svg, "text", { x: p.x + p.w / 2, y: 65, "text-anchor": "middle", "font-size": 13.5, "font-weight": 700, fill: p.col, class: "sans" }, p.kpi);
    });

    const aGrid = [];
    for (let aa = 0; aa <= 4.51; aa += 0.15) aGrid.push(aa);

    // Helper to draw shared amplitude plot frame inside each panel
    const drawFrame = (px, pw, yMin, yMax, yTicks, yFmt, xLab) => {
      const x0 = px + 46, x1 = px + pw - 18, y0 = 90, y1 = H - 44;
      const sx = lin(0, 4.5, x0, x1);
      const sy = lin(yMin, yMax, y1, y0);
      add(svg, "rect", { x: x0, y: y0, width: x1 - x0, height: y1 - y0, fill: COL.white, stroke: COL.grid });
      yTicks.forEach((v) => {
        add(svg, "line", { x1: x0, y1: sy(v), x2: x1, y2: sy(v), stroke: COL.grid });
        add(svg, "text", { x: x0 - 6, y: sy(v) + 4, "text-anchor": "end", "font-size": 10.5, fill: COL.muted, class: "sans" }, yFmt(v));
      });
      [0, 1, 2, 3, 4].forEach((aa) => {
        add(svg, "text", { x: sx(aa), y: y1 + 16, "text-anchor": "middle", "font-size": 10.5, fill: COL.muted, class: "sans" }, `${aa.toFixed(0)}`);
      });
      add(svg, "text", { x: (x0 + x1) / 2, y: H - 10, "text-anchor": "middle", "font-size": 11.2, "font-weight": 600, fill: COL.slate, class: "sans" }, xLab);
      return { sx, sy, x0, x1, y0, y1 };
    };

    // Panel 1: EVT Breach Probability (%) + Risk Budget 10%
    const f1 = drawFrame(0, 398, 0, 100, [0, 25, 50, 75, 100], (v) => `${v}%`, "Amplitude a (mA) · 10s Burst Breach Risk");
    add(svg, "rect", { x: f1.x0, y: f1.sy(10), width: f1.x1 - f1.x0, height: f1.sy(0) - f1.sy(10), fill: COL.tealSoft });
    add(svg, "line", { x1: f1.x0, y1: f1.sy(10), x2: f1.x1, y2: f1.sy(10), stroke: COL.teal, "stroke-dasharray": "5 3", "stroke-width": 1.6 });
    add(svg, "path", { d: pathStr(aGrid.map((aa) => [f1.sx(aa), f1.sy(evtMetrics(aa, STATE.alpha).pBreach10 * 100)])), fill: "none", stroke: COL.navy, "stroke-width": 2.8 });
    add(svg, "line", { x1: f1.sx(a), y1: f1.y0, x2: f1.sx(a), y2: f1.y1, stroke: COL.crimson, "stroke-width": 2, "stroke-dasharray": "4 3" });
    add(svg, "circle", { cx: f1.sx(a), cy: f1.sy(mEvt.pBreach10 * 100), r: 6, fill: COL.crimson, stroke: COL.white, "stroke-width": 2 });
    add(svg, "text", { x: f1.x1 - 6, y: f1.sy(10) - 6, "text-anchor": "end", "font-size": 10.5, "font-weight": 700, fill: COL.teal, class: "sans" }, "ε = 10% budget");

    // Panel 2: Options American vs European + Shaded Adaptivity Spread
    const optGrid = aGrid.map((aa) => ({ a: aa, ...latticeModel(aa, STATE.K, 12) }));
    const yMaxO = Math.max(0.5, ...optGrid.map((d) => d.am)) * 1.15;
    const f2 = drawFrame(420, 398, 0, yMaxO, [0, yMaxO * 0.5, yMaxO], (v) => v.toFixed(2), "Amplitude a (mA) · Am (aDBS) vs Eu (cDBS)");
    const band = [...optGrid.map((d) => [f2.sx(d.a), f2.sy(d.am)]), ...optGrid.slice().reverse().map((d) => [f2.sx(d.a), f2.sy(d.eu)])];
    add(svg, "path", { d: pathStr(band) + " Z", fill: COL.goldBright, opacity: 0.24 });
    add(svg, "path", { d: pathStr(optGrid.map((d) => [f2.sx(d.a), f2.sy(d.am)])), fill: "none", stroke: COL.gold, "stroke-width": 2.6 });
    add(svg, "path", { d: pathStr(optGrid.map((d) => [f2.sx(d.a), f2.sy(d.eu)])), fill: "none", stroke: COL.navy, "stroke-width": 2.2, "stroke-dasharray": "6 4" });
    add(svg, "line", { x1: f2.sx(a), y1: f2.y0, x2: f2.sx(a), y2: f2.y1, stroke: COL.crimson, "stroke-width": 2, "stroke-dasharray": "4 3" });
    add(svg, "circle", { cx: f2.sx(a), cy: f2.sy(mOpt.am), r: 5.5, fill: COL.gold, stroke: COL.white, "stroke-width": 1.8 });
    add(svg, "circle", { cx: f2.sx(a), cy: f2.sy(mOpt.eu), r: 5.5, fill: COL.navy, stroke: COL.white, "stroke-width": 1.8 });
    add(svg, "text", { x: f2.x1 - 6, y: f2.y0 + 16, "text-anchor": "end", "font-size": 10.5, "font-weight": 700, fill: COL.gold, class: "sans" }, "Gold = Value of aDBS");

    // Panel 3: Game Theory Utility U(a) + Majority Pick Band
    const uVals = aGrid.map((aa) => utilParts(aa, STATE).u);
    const uMin = Math.floor(Math.min(-4, ...uVals) - 1), uMax = Math.ceil(Math.max(4, ...uVals) + 1.5);
    const f3 = drawFrame(840, 400, uMin, uMax, [uMin, 0, uMax], (v) => v.toFixed(0), "Amplitude a (mA) · Clinical Utility U(a)");
    // Highlight 7-rule majority band
    add(svg, "rect", { x: f3.sx(Math.max(0, mGame.majA - 0.25)), y: f3.y0, width: f3.sx(Math.min(4.5, mGame.majA + 0.25)) - f3.sx(Math.max(0, mGame.majA - 0.25)), height: f3.y1 - f3.y0, fill: COL.crimsonSoft });
    add(svg, "line", { x1: f3.x0, y1: f3.sy(0), x2: f3.x1, y2: f3.sy(0), stroke: COL.silver, "stroke-width": 1.4 });
    add(svg, "path", { d: pathStr(aGrid.map((aa, i) => [f3.sx(aa), f3.sy(uVals[i])])), fill: "none", stroke: COL.crimson, "stroke-width": 3 });
    add(svg, "line", { x1: f3.sx(a), y1: f3.y0, x2: f3.sx(a), y2: f3.y1, stroke: COL.navy, "stroke-width": 2, "stroke-dasharray": "4 3" });
    add(svg, "circle", { cx: f3.sx(a), cy: f3.sy(uCur), r: 6, fill: COL.navy, stroke: COL.white, "stroke-width": 2 });
    add(svg, "text", { x: f3.sx(mGame.majA), y: f3.y0 + 16, "text-anchor": "middle", "font-size": 10.5, "font-weight": 700, fill: COL.crimson, class: "sans" }, `7-Rule Pick: ${mGame.majA.toFixed(1)} mA`);
  }

  // ── Synchronized UI Wiring Across All Linked Exhibits ────────────────────
  function syncAllInteractive(source) {
    // Keep all amplitude sliders in sync
    ["evt-a", "opt-a", "sync-a"].forEach((id) => {
      const inp = document.getElementById(id);
      if (inp && id !== source) inp.value = STATE.amp;
    });
    // Keep weight sliders & preset buttons in sync
    const wbEl = document.getElementById("gt-wb"), wfEl = document.getElementById("gt-wf"), weEl = document.getElementById("gt-we");
    if (wbEl && source !== "gt-wb") wbEl.value = STATE.wb;
    if (wfEl && source !== "gt-wf") wfEl.value = STATE.wf;
    if (weEl && source !== "gt-we") weEl.value = STATE.we;

    document.querySelectorAll("[data-gt-preset], [data-sync-preset]").forEach((b) => {
      const p = b.dataset.gtPreset || b.dataset.syncPreset;
      b.classList.toggle("active", p === STATE.preset);
    });

    renderEVTDesk();
    renderOptionsDesk();
    renderGameDesk();
    renderInterconnectedStudio();
  }

  function wireControls() {
    ["evt-a", "opt-a", "sync-a"].forEach((id) => {
      const inp = document.getElementById(id);
      if (inp) inp.addEventListener("input", () => { STATE.amp = parseFloat(inp.value); syncAllInteractive(id); });
    });
    const alInp = document.getElementById("evt-alpha");
    if (alInp) alInp.addEventListener("input", () => { STATE.alpha = parseInt(alInp.value, 10); syncAllInteractive("evt-alpha"); });
    const kInp = document.getElementById("opt-k");
    if (kInp) kInp.addEventListener("input", () => { STATE.K = parseFloat(kInp.value); syncAllInteractive("opt-k"); });

    ["gt-wb", "gt-wf", "gt-we"].forEach((id) => {
      const inp = document.getElementById(id);
      if (!inp) return;
      inp.addEventListener("input", () => {
        STATE[id.replace("gt-", "")] = parseFloat(inp.value);
        STATE.preset = "";
        syncAllInteractive(id);
      });
    });

    document.querySelectorAll("[data-gt-preset], [data-sync-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.gtPreset || btn.dataset.syncPreset;
        const pr = PRESETS[key];
        if (!pr) return;
        STATE.wb = pr.wb; STATE.wf = pr.wf; STATE.we = pr.we; STATE.preset = key;
        syncAllInteractive("preset");
      });
    });
  }

  // ── KaTeX Auto-Render ────────────────────────────────────────────────────
  function renderMath() {
    if (typeof window.renderMathInElement === "function") {
      window.renderMathInElement(document.body, {
        delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }],
        throwOnError: false,
        strict: "ignore",
      });
    }
  }

  // ── Click-to-Expand / Click-Again-to-Restore Box Zoom ────────────────────
  let zoomedEl = null;
  let zoomPlaceholder = null;
  const zoomBackdrop = document.createElement("div");
  zoomBackdrop.className = "zoom-backdrop";
  zoomBackdrop.id = "zoom-backdrop";
  stage.appendChild(zoomBackdrop);

  function closeZoom() {
    if (!zoomedEl) return;
    zoomedEl.classList.remove("is-zoomed");
    if (zoomPlaceholder && zoomPlaceholder.parentNode) {
      zoomPlaceholder.parentNode.removeChild(zoomPlaceholder);
    }
    zoomedEl = null;
    zoomPlaceholder = null;
    zoomBackdrop.classList.remove("open");
  }

  function toggleZoom(box) {
    if (zoomedEl === box) { closeZoom(); return; }
    closeZoom();
    const rect = box.getBoundingClientRect();
    const scaleMatch = /scale\(([\d.]+)\)/.exec(stage.style.transform || "");
    const sc = scaleMatch ? parseFloat(scaleMatch[1]) || 1 : 1;
    const ph = document.createElement("div");
    ph.className = "zoom-placeholder";
    ph.style.width = `${(rect.width / sc).toFixed(1)}px`;
    ph.style.height = `${(rect.height / sc).toFixed(1)}px`;
    const cs = getComputedStyle(box);
    ph.style.flex = cs.flex;
    box.parentNode.insertBefore(ph, box);
    zoomPlaceholder = ph;
    zoomedEl = box;
    box.classList.add("is-zoomed");
    zoomBackdrop.classList.add("open");
  }

  zoomBackdrop.addEventListener("click", closeZoom);

  function initBoxZoom() {
    const boxes = document.querySelectorAll(".slide .card, .slide .cover-pillar, .slide .eq-box, .slide .plot-box, .slide .tl-detail");
    boxes.forEach((box) => {
      box.addEventListener("click", (e) => {
        // Never hijack sliders, preset buttons, links, or clickable SVG timeline nodes
        if (e.target.closest('input, button, select, textarea, a, label, g[style*="cursor:pointer"]')) return;
        e.stopPropagation();
        toggleZoom(box);
      });
    });
  }

  // ── Boot ─────────────────────────────────────────────────────────────────
  buildOverview();
  scaleStage();
  initTimeline();
  renderArchDiagram();
  wireControls();
  syncAllInteractive();
  initBoxZoom();

  const m = /^#slide-(\d+)$/.exec(location.hash || "");
  goTo(m ? parseInt(m[1], 10) - 1 : 0, false);

  if (document.readyState === "complete") renderMath();
  else window.addEventListener("load", renderMath);
})();
