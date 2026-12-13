/* ==========================================================================
   Quantitative Finance Meets Deep Brain Stimulation — Interactive Deck Engine
   Self-contained, zero-build, GitHub Pages ready.
   ========================================================================== */

(function () {
  "use strict";

  const STAGE_W = 1360;
  const STAGE_H = 765;
  const SVGNS = "http://www.w3.org/2000/svg";

  const COL = {
    navy: "#0B1D3A",
    navyMid: "#1E3A68",
    navySoft: "#E6ECF5",
    ink: "#131B26",
    slate: "#4B5563",
    muted: "#6B7280",
    silver: "#CBD5E1",
    grid: "#E5EAF1",
    crimson: "#B81D33",
    crimsonSoft: "#FBF0F2",
    gold: "#A97918",
    goldBright: "#C9972C",
    goldSoft: "#FBF7EC",
    white: "#FFFFFF",
    teal: "#1D6F6F",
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

  // Standard normal PDF / CDF (Abramowitz & Stegun)
  function normCdf(x) {
    const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
    const sign = x < 0 ? -1 : 1;
    const z = Math.abs(x) / Math.SQRT2;
    const t = 1 / (1 + p * z);
    const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-z * z);
    return 0.5 * (1 + sign * y);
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
      const title = sl.dataset.title || `Slide ${i + 1}`;
      const tag = sl.dataset.tag || "";
      const card = document.createElement("div");
      card.className = "ov-card";
      card.innerHTML = `<div class="ov-num">Slide ${String(i + 1).padStart(2, "0")}</div><div class="ov-title">${title}</div><div class="ov-tag">${tag}</div>`;
      card.addEventListener("click", () => {
        ovModal.classList.remove("open");
        goTo(i);
      });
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
    const frac = Math.max(0, Math.min(0.9999, (e.clientX - r.left) / r.width));
    goTo(Math.floor(frac * slides.length));
  });

  document.addEventListener("keydown", (e) => {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
    if (e.key === "Escape") { ovModal.classList.remove("open"); return; }
    if (e.key === "g" || e.key === "G") { ovModal.classList.toggle("open"); return; }
    if (e.key === "f" || e.key === "F") { fsBtn.click(); return; }
    if (ovModal.classList.contains("open")) return;
    if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") { e.preventDefault(); goTo(current + 1); }
    else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); goTo(current - 1); }
    else if (e.key === "Home") goTo(0);
    else if (e.key === "End") goTo(slides.length - 1);
  });

  // Touch swipe support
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

  // ── 2. Slide 3: Interactive Historical Pioneers & Nobel Milestones ───────
  const MILESTONES = [
    {
      year: "1933–34",
      who: "W. R. Thompson · H. von Stackelberg",
      nobel: false,
      field: "Bandits & Leader–Follower Games",
      finance: "Posterior sampling for adaptive clinical/capital allocation (Thompson, 1933) and hierarchical Leader–Follower commitment (Stackelberg, 1934).",
      dbs: "NeuroGame & neuroReader: Thompson sampling cuts titration windows vs. exhaustive sweeps; Stackelberg commits to amplitude a anticipating neural dose–response.",
      module: "NeuroGame · neuroReader",
    },
    {
      year: "1944",
      who: "J. von Neumann & O. Morgenstern",
      nobel: false,
      field: "Theory of Games & Economic Behavior",
      finance: "Axiomatic expected utility and the Minimax Theorem for zero-sum strategic decisions under adversarial uncertainty.",
      dbs: "NeuroGame & neuroReader: Clinician vs. Nature minimax guarantees the highest worst-case utility across unknown clinical priorities.",
      module: "NeuroGame · neuroReader",
    },
    {
      year: "1950",
      who: "John F. Nash Jr.",
      nobel: "Nobel 1994",
      field: "Nash Equilibrium & Bargaining",
      finance: "Mixed-strategy equilibrium in finite games and the unique Pareto-optimal, unit-free Cooperative Bargaining solution maximizing joint gain.",
      dbs: "NeuroGame & neuroReader: Balances Efficacy (Δβ) vs. Safety (FTG + energy) on the Pareto frontier without arbitrary scalarization.",
      module: "NeuroGame · neuroReader",
    },
    {
      year: "1952",
      who: "Harry M. Markowitz",
      nobel: "Nobel 1990",
      field: "Modern Portfolio Theory",
      finance: "Mean–variance optimization and the Efficient Frontier: trading off expected return against volatility across candidate assets.",
      dbs: "NeuroQuant: Treats every (contact, amplitude) arm as an asset—balancing mean β suppression against window-to-window LFP variance.",
      module: "NeuroQuant",
    },
    {
      year: "1959",
      who: "Abe Sklar",
      nobel: false,
      field: "Sklar’s Theorem & Copulas",
      finance: "Separates marginal distributions from nonlinear joint tail dependence C(u,v)—later pivotal after the 2008 Gaussian copula crisis.",
      dbs: "NeuroCopula: Proves (β, FTG) co-spikes and 100 ms burst persistence are heavily non-Gaussian (Gumbel/t win 63–90% of 1,464 arms).",
      module: "NeuroCopula",
    },
    {
      year: "1966",
      who: "William F. Sharpe",
      nobel: "Nobel 1990",
      field: "Risk-Adjusted Return (Sharpe Ratio)",
      finance: "Standardizes excess return per unit of volatility, enabling parameter-free ranking across heterogeneous assets.",
      dbs: "NeuroQuant: Zero-tuning Max Sharpe beats naive top-β suppression on Month-12 contact selection (59.3% vs. 49.4% accuracy).",
      module: "NeuroQuant",
    },
    {
      year: "1968",
      who: "Edward I. Altman",
      nobel: false,
      field: "Altman Z-Score (Corporate Distress)",
      finance: "Combines five financial balance-sheet ratios via Fisher linear discriminant analysis to predict corporate bankruptcy ahead of failure.",
      dbs: "NeuroZ: Maps X₁–X₅ onto 5 causal LFP ratios across 78,826 windows—predicting next-2s β/FTG crisis with 0.805 LOSO AUC (0.828 FTG).",
      module: "NeuroZ",
    },
    {
      year: "1969",
      who: "Clive W. J. Granger",
      nobel: "Nobel 2003",
      field: "Time-Series Causality",
      finance: "Statistical framework for testing directed predictive information flow across interacting economic and financial series.",
      dbs: "NeuroHerd: Tests whether neural frequency bands (θ, α, γ, FTG) follow pathological β during titration; M12 contact nested AUC = 0.639 (p=0.015).",
      module: "NeuroHerd",
    },
    {
      year: "1973–76",
      who: "F. Black, M. Scholes & R. Merton",
      nobel: "Nobel 1997",
      field: "Options Pricing & Structural Credit",
      finance: "Black–Scholes–Merton / Black-76 derivative pricing (1973–76), Merton structural default (1974), Jump-Diffusion & Black–Cox first-passage (1976).",
      dbs: "NeuroOptions & NeuroMerton: Prices burst severity as a call option, values adaptive DBS as American early exercise, and computes Distance-to-Default.",
      module: "NeuroOptions · NeuroMerton",
    },
    {
      year: "1979",
      who: "J. Cox, S. Ross & M. Rubinstein",
      nobel: false,
      field: "Binomial Options Lattice (CRR)",
      finance: "Discrete-time recombining tree with backward induction—pricing American/Bermudan early exercise and real-option dynamic policies.",
      dbs: "NeuroBinomial: 100 ms empirical-Bayes lattices across 162 contacts price adaptivity (Am−Eu = 0.451) and cut adaptive cost by 12.7%.",
      module: "NeuroBinomial",
    },
    {
      year: "1992–97",
      who: "Black–Litterman · Jarrow–Lando–Turnbull",
      nobel: false,
      field: "Bayesian Priors & Credit Migration",
      finance: "Black–Litterman (1992) shrinks noisy return estimates toward equilibrium priors; JLT (1997) models AAA–D rating transition generators.",
      dbs: "NeuroQuant (Black–Litterman 0.61 mA M12 MAE) & NeuroCredit (AAA…CCC→D 100 ms brain rating transitions & Investment-Grade occupancy).",
      module: "NeuroQuant · NeuroCredit",
    },
    {
      year: "1999–2012",
      who: "Artzner et al. · Chang–Cheng–Khorana · Diebold–Yilmaz",
      nobel: false,
      field: "Coherent Tail Risk & Contagion",
      finance: "Coherent Expected Shortfall / CVaR (Artzner 1999), Pickands-GPD EVT, CSAD herding (2000), and Diebold–Yilmaz spillover networks (2012).",
      dbs: "NeuroRisk (VaR/CVaR/GPD tail control with Kupiec backtests) & NeuroHerd (band-to-band spillover & CSAD herding networks).",
      module: "NeuroRisk · NeuroHerd",
    },
  ];

  function initTimeline() {
    const svg = document.getElementById("svg-timeline");
    const detail = document.getElementById("tl-detail");
    if (!svg || !detail) return;
    let activeIdx = 8; // Default highlight: Black-Scholes-Merton (1973-76)

    function draw() {
      clear(svg);
      const W = 1240, H = 310;
      const yAxis = 158;
      const x0 = 58, x1 = W - 58;

      // Spine gradient line
      add(svg, "line", { x1: x0, y1: yAxis, x2: x1, y2: yAxis, stroke: COL.navy, "stroke-width": 3 });
      // Subtle era bands
      const eras = [
        { a: 0, b: 2.5, lbl: "Game Theory & Foundations" },
        { a: 2.5, b: 6.5, lbl: "Portfolio, Risk & Distress" },
        { a: 6.5, b: 9.5, lbl: "Derivatives & Structural Credit" },
        { a: 9.5, b: 11.4, lbl: "Modern Tail Risk & Networks" },
      ];
      const sx = (i) => x0 + (i / (MILESTONES.length - 1)) * (x1 - x0);
      eras.forEach((er, idx) => {
        const lx = sx(Math.max(0, er.a)), rx = sx(Math.min(MILESTONES.length - 1, er.b));
        add(svg, "rect", {
          x: lx - 14, y: 12, width: (rx - lx) + 28, height: 22, rx: 4,
          fill: idx % 2 === 0 ? COL.navySoft : COL.goldSoft,
          stroke: idx % 2 === 0 ? "#CBD5E1" : "#E5D3A3",
        });
        add(svg, "text", {
          x: (lx + rx) / 2, y: 27, "text-anchor": "middle", "font-size": 11.5,
          "font-weight": 700, fill: idx % 2 === 0 ? COL.navy : COL.gold, class: "sans",
        }, er.lbl);
      });

      MILESTONES.forEach((m, i) => {
        const cx = sx(i);
        const top = i % 2 === 0;
        const isAct = i === activeIdx;
        const stemEnd = top ? yAxis - 52 : yAxis + 52;
        const g = add(svg, "g", { style: "cursor:pointer" });

        // Stem
        add(g, "line", {
          x1: cx, y1: yAxis, x2: cx, y2: stemEnd,
          stroke: isAct ? COL.crimson : (m.nobel ? COL.goldBright : COL.silver),
          "stroke-width": isAct ? 2.8 : 1.8,
        });

        // Node circle
        if (isAct) {
          add(g, "circle", { cx, cy: yAxis, r: 15, fill: COL.crimsonSoft, stroke: COL.crimson, "stroke-width": 1.6 });
        }
        add(g, "circle", {
          cx, cy: yAxis, r: m.nobel ? 9.5 : 7.5,
          fill: isAct ? COL.crimson : (m.nobel ? COL.goldBright : COL.navy),
          stroke: COL.white, "stroke-width": 2.2,
        });

        // Year pill on spine side opposite stem
        add(g, "text", {
          x: cx, y: top ? yAxis + 22 : yAxis - 15, "text-anchor": "middle",
          "font-size": 12.5, "font-weight": 700, fill: isAct ? COL.crimson : COL.navy, class: "sans",
        }, m.year);

        // Label box
        const shortWho = m.who.length > 23 ? m.who.split("·")[0].trim() : m.who;
        const ly1 = top ? stemEnd - 30 : stemEnd + 16;
        const ly2 = top ? stemEnd - 13 : stemEnd + 33;
        add(g, "text", {
          x: cx, y: ly1, "text-anchor": "middle",
          "font-size": 12.5, "font-weight": 700, fill: isAct ? COL.crimson : COL.ink,
        }, shortWho);
        add(g, "text", {
          x: cx, y: ly2, "text-anchor": "middle",
          "font-size": 11, "font-weight": 600, fill: m.nobel ? COL.gold : COL.muted, class: "sans",
        }, m.nobel ? `★ ${m.nobel}` : m.field.split("&")[0].trim());

        g.addEventListener("click", () => { activeIdx = i; draw(); });
      });

      const m = MILESTONES[activeIdx];
      detail.innerHTML = `
        <div>
          <div style="display:flex;gap:6px;align-items:center;margin-bottom:4px;flex-wrap:wrap;">
            <span class="p-badge">${m.year}</span>
            ${m.nobel ? `<span class="p-badge nobel">★ ${m.nobel}</span>` : ""}
            <span class="p-badge crimson">${m.module}</span>
          </div>
          <div style="font-size:19px;font-weight:700;color:var(--navy);line-height:1.2;">${m.who}</div>
          <div style="font-family:var(--sans);font-size:12px;color:var(--slate);margin-top:3px;">${m.field}</div>
        </div>
        <div style="border-left:1px solid var(--border);padding-left:16px;">
          <div style="font-family:var(--sans);font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--navy);margin-bottom:3px;">Financial Milestone</div>
          <div style="font-size:14.5px;line-height:1.38;color:var(--ink);">${m.finance}</div>
        </div>
        <div style="border-left:1px solid var(--border);padding-left:16px;">
          <div style="font-family:var(--sans);font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--crimson);margin-bottom:3px;">Our DBS Translation</div>
          <div style="font-size:14.5px;line-height:1.38;color:var(--ink);">${m.dbs}</div>
        </div>`;
    }
    draw();
  }

  // ── 3. Slide 5: Empirical NeuroQuant Chart (Real Cohort Data) ────────────
  function renderQuantChart() {
    const svg = document.getElementById("svg-quant");
    if (!svg) return;
    clear(svg);
    const W = 710, H = 435;

    // Panel A: Month-12 Contact Accuracy (Top)
    add(svg, "text", { x: 20, y: 24, "font-size": 14, "font-weight": 700, fill: COL.navy, class: "sans" }, "A. Month-12 Contact Selection Accuracy (Zero-Tuning Honest Rules, n = 81 Hemispheres)");
    const contactData = [
      { name: "Max Sharpe Ratio", val: 59.3, col: COL.navy, hi: true, note: "AUC 0.529 · +9.9 pp vs top-β" },
      { name: "Lowest CVaR (Tail Risk)", val: 51.9, col: COL.goldBright, hi: false, note: "AUC 0.489" },
      { name: "Naive Top β Suppression", val: 49.4, col: COL.silver, hi: false, note: "AUC 0.480 (ignores variance)" },
    ];
    const bx0 = 195, bx1 = W - 210;
    const xC = lin(0, 70, bx0, bx1);
    // 50% chance dashed line
    add(svg, "line", { x1: xC(50), y1: 38, x2: xC(50), y2: 162, stroke: COL.crimson, "stroke-dasharray": "4 4", "stroke-width": 1.3 });
    add(svg, "text", { x: xC(50), y: 176, "text-anchor": "middle", "font-size": 11, fill: COL.crimson, class: "sans", "font-weight": 600 }, "50% chance");

    contactData.forEach((d, i) => {
      const y = 44 + i * 38;
      add(svg, "text", { x: bx0 - 10, y: y + 18, "text-anchor": "end", "font-size": 13.5, "font-weight": d.hi ? 700 : 500, fill: d.hi ? COL.navy : COL.slate }, d.name);
      add(svg, "rect", { x: bx0, y: y + 2, width: xC(d.val) - bx0, height: 24, rx: 4, fill: d.col });
      add(svg, "text", { x: xC(d.val) + 8, y: y + 18, "font-size": 13.5, "font-weight": 700, fill: d.hi ? COL.navy : COL.slate }, `${d.val.toFixed(1)}%`);
      add(svg, "text", { x: bx1 + 12, y: y + 18, "font-size": 11, fill: d.hi ? COL.crimson : COL.muted, class: "sans", "font-weight": d.hi ? 700 : 500 }, d.note);
    });

    // Divider
    add(svg, "line", { x1: 20, y1: 198, x2: W - 20, y2: 198, stroke: COL.grid, "stroke-width": 1.5 });

    // Panel B: Month-12 Amplitude MAE (Bottom, lower is better)
    add(svg, "text", { x: 20, y: 224, "font-size": 14, "font-weight": 700, fill: COL.navy, class: "sans" }, "B. Out-of-Fold Month-12 Amplitude Error — MAE in mA (Lower is Better)");
    const ampData = [
      { name: "Black–Litterman (Bayesian)", val: 0.61, col: COL.crimson, hi: true, note: "53.1% ±0.5mA · 59.3% contact" },
      { name: "Training Median Baseline", val: 0.64, col: COL.navyMid, hi: false, note: "55.6% ±0.5mA (no LFP signal)" },
      { name: "Raw Markowitz Frontier", val: 1.12, col: COL.goldBright, hi: false, note: "Overfits noisy LFP covariance" },
      { name: "Tangency Portfolio", val: 1.27, col: COL.silver, hi: false, note: "Unregularized extreme weights" },
      { name: "Optimal Stopping Rule", val: 1.28, col: COL.silver, hi: false, note: "Sensitive to single-step noise" },
    ];
    const xA = lin(0, 1.75, bx0, bx1);
    ampData.forEach((d, i) => {
      const y = 240 + i * 34;
      add(svg, "text", { x: bx0 - 10, y: y + 17, "text-anchor": "end", "font-size": 13, "font-weight": d.hi ? 700 : 500, fill: d.hi ? COL.crimson : COL.slate }, d.name);
      add(svg, "rect", { x: bx0, y: y + 3, width: xA(d.val) - bx0, height: 21, rx: 4, fill: d.col });
      add(svg, "text", { x: xA(d.val) + 8, y: y + 17, "font-size": 13, "font-weight": 700, fill: d.hi ? COL.crimson : COL.slate }, `${d.val.toFixed(2)} mA`);
      add(svg, "text", { x: bx1 + 20, y: y + 17, "font-size": 10.6, fill: d.hi ? COL.navy : COL.muted, class: "sans", "font-weight": d.hi ? 700 : 500 }, d.note);
    });
    // Axis ticks bottom
    [0, 0.5, 1.0, 1.5].forEach((t) => {
      add(svg, "text", { x: xA(t), y: H - 8, "text-anchor": "middle", "font-size": 11.5, fill: COL.muted, class: "sans" }, `${t.toFixed(1)} mA`);
    });
  }

  // ── 4. Slide 6: LIVE Interactive Options & Binomial Adaptivity Simulator ─
  function initOptionsSim() {
    const svg = document.getElementById("svg-options");
    const slA = document.getElementById("opt-a");
    const slK = document.getElementById("opt-k");
    const valA = document.getElementById("opt-a-val");
    const valK = document.getElementById("opt-k-val");
    const kEu = document.getElementById("opt-eu");
    const kAm = document.getElementById("opt-am");
    const kPrem = document.getElementById("opt-prem");
    const kAlpha = document.getElementById("opt-alpha");
    if (!svg || !slA || !slK) return;

    // Calibrated to NeuroOptions Cohort medians: kappa0=4.60, sigma0=1.46, d_theta=-0.085/mA, halflife=150.5ms
    function logOUStats(a, T = 2.0) {
      const kappa = 4.60 + 0.18 * a;
      const theta = 0.0 - 0.145 * a; // log S stationary mean shifts down with DBS amplitude
      const sigma = 1.46 + 0.01 * a;
      const sStat = sigma / Math.sqrt(2 * kappa);
      const vT = sStat * sStat * (1 - Math.exp(-2 * kappa * T));
      const sdT = Math.sqrt(Math.max(1e-6, vT));
      return { kappa, theta, sigma, sStat, sdT };
    }

    function black76Call(theta, sd, K) {
      const F = Math.exp(theta + 0.5 * sd * sd);
      const d1 = (Math.log(F / K) + 0.5 * sd * sd) / sd;
      const d2 = d1 - sd;
      return Math.max(0, F * normCdf(d1) - K * normCdf(d2));
    }

    // CRR recombining binomial lattice over N=20 steps (dt=100ms, T=2.0s) for American vs European call
    function latticeValues(a, K) {
      const { kappa, theta, sStat } = logOUStats(a, 2.0);
      const N = 20, dt = 0.1;
      const phi = Math.exp(-kappa * dt);
      const dx = sStat * Math.sqrt(1 - phi * phi);
      const x0 = theta;
      // Terminal payoffs at j = -N..N step 2 (mapped index k=0..N: x = x0 + (2k - N)*dx)
      const eu = Array(N + 1).fill(0);
      const am = Array(N + 1).fill(0);
      for (let k = 0; k <= N; k++) {
        const x = x0 + (2 * k - N) * dx;
        const pay = Math.max(0, Math.exp(x) - K);
        eu[k] = pay;
        am[k] = pay;
      }
      for (let step = N - 1; step >= 0; step--) {
        for (let k = 0; k <= step; k++) {
          const x = x0 + (2 * k - step) * dx;
          // Nelson-Ramaswamy mean-reverting up-probability
          const p = Math.max(0.05, Math.min(0.95, 0.5 + (kappa * (theta - x) * dt) / (2 * dx)));
          const holdEu = p * eu[k + 1] + (1 - p) * eu[k];
          const holdAm = p * am[k + 1] + (1 - p) * am[k];
          const ex = Math.max(0, Math.exp(x) - K);
          eu[k] = holdEu;
          am[k] = Math.max(ex, holdAm);
        }
      }
      return { eu: eu[0], am: am[0], dx, x0 };
    }

    function draw() {
      const a = parseFloat(slA.value);
      const K = parseFloat(slK.value);
      valA.textContent = `${a.toFixed(1)} mA`;
      valK.textContent = `${K.toFixed(2)}× base`;

      const lv = latticeValues(a, K);
      const lvPlus = latticeValues(Math.min(4.5, a + 0.1), K);
      const alpha = (lvPlus.eu - lv.eu) / 0.1;
      const prem = Math.max(0, lv.am - lv.eu);

      kEu.textContent = lv.eu.toFixed(3);
      kAm.textContent = lv.am.toFixed(3);
      kPrem.textContent = `+${prem.toFixed(3)}`;
      kAlpha.textContent = `${alpha.toFixed(3)} /mA`;

      clear(svg);
      const W = 790, H = 445;

      // Top panel: Simulated Log-OU β envelope path vs Strike K + shaded burst payoffs
      const m1 = { l: 56, r: 22, t: 32, b: 252 };
      const pw = W - m1.l - m1.r, ph1 = H - m1.t - m1.b;
      const sx1 = lin(0, 2.0, m1.l, m1.l + pw);
      const sy1 = lin(0, 3.0, m1.t + ph1, m1.t);

      add(svg, "text", { x: m1.l, y: 20, "font-size": 12.5, "font-weight": 700, fill: COL.navy, class: "sans" },
        `Simulated Causal β Envelope S(t) at a = ${a.toFixed(1)} mA (Log-OU half-life 150 ms)`);
      add(svg, "text", { x: m1.l + pw, y: 20, "text-anchor": "end", "font-size": 12, "font-weight": 700, fill: COL.crimson, class: "sans" },
        `-- Strike K = ${K.toFixed(2)}× · payoff = (S − K)₊`);
      add(svg, "rect", { x: m1.l, y: m1.t, width: pw, height: ph1, fill: COL.white, stroke: COL.silver });

      // Generate deterministic log-OU path
      const { kappa, theta, sigma } = logOUStats(a);
      const r = seededRng(2026);
      const dt = 0.02;
      let lx = theta;
      const pts = [];
      for (let i = 0; i <= 100; i++) {
        const t = i * dt;
        const s = Math.min(2.95, Math.exp(lx));
        pts.push([t, s]);
        lx = lx + kappa * (theta - lx) * dt + sigma * Math.sqrt(dt) * r.gauss();
      }

      // Shaded excess above strike K (call option payoff!)
      const polyPts = [];
      pts.forEach(([t, s]) => {
        if (s > K) {
          add(svg, "line", { x1: sx1(t), y1: sy1(K), x2: sx1(t), y2: sy1(s), stroke: COL.crimson, "stroke-width": 4.5, opacity: 0.28 });
        }
        polyPts.push([sx1(t), sy1(s)]);
      });
      // Strike K line
      add(svg, "line", { x1: m1.l, y1: sy1(K), x2: m1.l + pw, y2: sy1(K), stroke: COL.crimson, "stroke-width": 1.8, "stroke-dasharray": "6 4" });

      add(svg, "path", { d: pathStr(polyPts), fill: "none", stroke: COL.navy, "stroke-width": 2.2 });

      [0, 1, 2, 3].forEach((v) => {
        add(svg, "text", { x: m1.l - 8, y: sy1(v) + 4, "text-anchor": "end", "font-size": 11.5, fill: COL.muted, class: "sans" }, `${v}×`);
      });
      [0, 0.5, 1.0, 1.5, 2.0].forEach((t) => {
        add(svg, "text", { x: sx1(t), y: m1.t + ph1 + 16, "text-anchor": "middle", "font-size": 11.5, fill: COL.muted, class: "sans" }, `${t.toFixed(1)}s`);
      });

      // Bottom panel: European vs American Value across Amplitude a (showing Am − Eu = Value of Adaptive DBS)
      const m2 = { l: 56, r: 22, t: 256, b: 36 };
      const ph2 = H - m2.t - m2.b;
      const sx2 = lin(0, 4.5, m2.l, m2.l + pw);
      const gridA = [];
      for (let aa = 0; aa <= 4.51; aa += 0.25) {
        const res = latticeValues(aa, K);
        gridA.push({ a: aa, eu: res.eu, am: res.am });
      }
      const yMax2 = Math.max(0.5, ...gridA.map((d) => d.am)) * 1.15;
      const sy2 = lin(0, yMax2, m2.t + ph2, m2.t);

      add(svg, "text", { x: m2.l, y: m2.t - 10, "font-size": 13, "font-weight": 700, fill: COL.navy, class: "sans" },
        "CRR Binomial Lattice Value vs. Amplitude — Shaded Band = Value of Adaptive DBS (Am − Eu)");
      add(svg, "rect", { x: m2.l, y: m2.t, width: pw, height: ph2, fill: COL.white, stroke: COL.silver });

      // Shaded adaptivity premium polygon
      const band = [
        ...gridA.map((d) => [sx2(d.a), sy2(d.am)]),
        ...gridA.slice().reverse().map((d) => [sx2(d.a), sy2(d.eu)]),
      ];
      add(svg, "path", { d: pathStr(band) + " Z", fill: COL.goldBright, opacity: 0.22 });
      add(svg, "path", { d: pathStr(gridA.map((d) => [sx2(d.a), sy2(d.am)])), fill: "none", stroke: COL.gold, "stroke-width": 2.6 });
      add(svg, "path", { d: pathStr(gridA.map((d) => [sx2(d.a), sy2(d.eu)])), fill: "none", stroke: COL.navy, "stroke-width": 2.4, "stroke-dasharray": "6 4" });

      // Current amplitude marker
      add(svg, "line", { x1: sx2(a), y1: m2.t, x2: sx2(a), y2: m2.t + ph2, stroke: COL.crimson, "stroke-width": 1.8 });
      add(svg, "circle", { cx: sx2(a), cy: sy2(lv.am), r: 5.5, fill: COL.gold, stroke: COL.white, "stroke-width": 1.6 });
      add(svg, "circle", { cx: sx2(a), cy: sy2(lv.eu), r: 5.5, fill: COL.navy, stroke: COL.white, "stroke-width": 1.6 });

      // Clean top-right legend inside panel 2
      add(svg, "line", { x1: m2.l + pw - 270, y1: m2.t + 16, x2: m2.l + pw - 246, y2: m2.t + 16, stroke: COL.gold, "stroke-width": 2.6 });
      add(svg, "text", { x: m2.l + pw - 240, y: m2.t + 20, "font-size": 11.5, "font-weight": 700, fill: COL.gold, class: "sans" }, "American (aDBS)");
      add(svg, "line", { x1: m2.l + pw - 132, y1: m2.t + 16, x2: m2.l + pw - 108, y2: m2.t + 16, stroke: COL.navy, "stroke-width": 2.4, "stroke-dasharray": "6 4" });
      add(svg, "text", { x: m2.l + pw - 102, y: m2.t + 20, "font-size": 11.5, "font-weight": 700, fill: COL.navy, class: "sans" }, "European (cDBS)");

      [0, yMax2 * 0.5, yMax2].forEach((v) => {
        add(svg, "text", { x: m2.l - 8, y: sy2(v) + 4, "text-anchor": "end", "font-size": 11.5, fill: COL.muted, class: "sans" }, v.toFixed(2));
      });
      [0, 1, 2, 3, 4].forEach((aa) => {
        add(svg, "text", { x: sx2(aa), y: m2.t + ph2 + 16, "text-anchor": "middle", "font-size": 11.5, fill: COL.muted, class: "sans" }, `${aa.toFixed(1)} mA`);
      });
      add(svg, "text", { x: m2.l + pw / 2, y: H - 4, "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: COL.navy, class: "sans" }, "Stimulation Amplitude a (mA)");
    }

    slA.addEventListener("input", draw);
    slK.addEventListener("input", draw);
    draw();
  }

  // ── 5. Slide 7: LIVE Interactive Merton Structural Credit Simulator ──────
  function initMertonSim() {
    const svg = document.getElementById("svg-merton");
    const slA = document.getElementById("mt-a");
    const valA = document.getElementById("mt-a-val");
    const kDD = document.getElementById("mt-dd");
    const kPD = document.getElementById("mt-pd");
    const kCov = document.getElementById("mt-cov");
    const kRate = document.getElementById("mt-rate");
    if (!svg || !slA) return;

    // Calibrated to NeuroMerton Cohort medians: dd_b0=0.66, d_dd_b=+0.21/mA, dd_f0=1.21, covenant triggers above ~2.6 mA
    function mertonAt(a) {
      const ddB = 0.66 + 0.34 * a - 0.015 * a * a;
      const pdB = normCdf(-ddB);
      const ddF = 1.65 - 0.38 * Math.max(0, a - 1.2);
      const pdF = normCdf(-ddF);
      const rating = pdF > 0.25 ? "D (FTG Breach)" : ddB >= 1.55 ? "AAA" : ddB >= 1.25 ? "AA" : ddB >= 0.95 ? "A" : ddB >= 0.72 ? "BBB" : "BB / B";
      return { ddB, pdB, ddF, pdF, rating };
    }

    function draw() {
      const a = parseFloat(slA.value);
      valA.textContent = `${a.toFixed(1)} mA`;
      const cur = mertonAt(a);
      kDD.textContent = `${cur.ddB.toFixed(2)} σ`;
      kPD.textContent = `${(cur.pdB * 100).toFixed(1)}%`;
      kCov.textContent = `${(cur.pdF * 100).toFixed(1)}%`;
      kRate.textContent = cur.rating;

      clear(svg);
      const W = 790, H = 445;

      // Top panel: Brain Reserve Asset A_t = K_β / S_β with 90% Merton diffusion cone vs Default Wall D = 1
      const m1 = { l: 58, r: 24, t: 32, b: 252 };
      const pw = W - m1.l - m1.r, ph1 = H - m1.t - m1.b;
      const sx1 = lin(0, 2.0, m1.l, m1.l + pw);
      const sy1 = lin(0.4, 2.8, m1.t + ph1, m1.t);

      add(svg, "text", { x: m1.l, y: 20, "font-size": 13, "font-weight": 700, fill: COL.navy, class: "sans" },
        `Merton Headroom Reserve A(t) = K_β / S_β at a = ${a.toFixed(1)} mA vs. Default Barrier D = 1.0`);
      add(svg, "rect", { x: m1.l, y: m1.t, width: pw, height: ph1, fill: COL.white, stroke: COL.silver });

      // Default zone below D = 1
      add(svg, "rect", { x: m1.l, y: sy1(1.0), width: pw, height: sy1(0.4) - sy1(1.0), fill: COL.crimsonSoft });
      add(svg, "line", { x1: m1.l, y1: sy1(1.0), x2: m1.l + pw, y2: sy1(1.0), stroke: COL.crimson, "stroke-width": 2, "stroke-dasharray": "6 4" });
      add(svg, "text", { x: m1.l + pw - 8, y: sy1(0.68), "text-anchor": "end", "font-size": 12, "font-weight": 700, fill: COL.crimson, class: "sans" },
        "DEFAULT ZONE (A < 1  ⇔  Pathological β Burst)");

      // 90% diffusion cone
      const A0 = 1.15 + 0.24 * a;
      const mu = 0.04 * a, vol = 0.32;
      const hiPts = [], loPts = [], midPts = [];
      for (let i = 0; i <= 40; i++) {
        const t = (i / 40) * 2.0;
        const mLog = Math.log(A0) + (mu - 0.5 * vol * vol) * t;
        const sd = vol * Math.sqrt(t);
        hiPts.push([sx1(t), sy1(Math.min(2.75, Math.exp(mLog + 1.64 * sd)))]);
        loPts.push([sx1(t), sy1(Math.max(0.42, Math.exp(mLog - 1.64 * sd)))]);
        midPts.push([sx1(t), sy1(Math.min(2.75, Math.exp(mLog)))]);
      }
      add(svg, "path", { d: pathStr([...hiPts, ...loPts.slice().reverse()]) + " Z", fill: COL.navy, opacity: 0.12 });
      add(svg, "path", { d: pathStr(midPts), fill: "none", stroke: COL.navy, "stroke-width": 2.4 });
      add(svg, "circle", { cx: sx1(0), cy: sy1(A0), r: 5, fill: COL.navy });
      // DD bracket at t = 2s
      const yMidEnd = midPts[midPts.length - 1][1];
      if (yMidEnd < sy1(1.0) - 10) {
        add(svg, "line", { x1: m1.l + pw - 22, y1: yMidEnd, x2: m1.l + pw - 22, y2: sy1(1.0), stroke: COL.gold, "stroke-width": 2.4 });
        add(svg, "text", { x: m1.l + pw - 28, y: (yMidEnd + sy1(1.0)) / 2 + 4, "text-anchor": "end", "font-size": 12, "font-weight": 700, fill: COL.gold, class: "sans" },
          `DD = ${cur.ddB.toFixed(2)}σ`);
      }

      [0.5, 1.0, 1.5, 2.0, 2.5].forEach((v) => {
        add(svg, "text", { x: m1.l - 8, y: sy1(v) + 4, "text-anchor": "end", "font-size": 11.5, fill: COL.muted, class: "sans" }, v.toFixed(1));
      });

      // Bottom panel: PD_β (falling) vs FTG Covenant Breach Risk PD_F (rising) across Amplitude
      const m2 = { l: 58, r: 24, t: 256, b: 36 };
      const ph2 = H - m2.t - m2.b;
      const sx2 = lin(0, 4.5, m2.l, m2.l + pw);
      const sy2 = lin(0, 60, m2.t + ph2, m2.t);

      add(svg, "text", { x: m2.l, y: m2.t - 10, "font-size": 13, "font-weight": 700, fill: COL.navy, class: "sans" },
        "Covenant-Constrained Frontier: β Default Risk Falls While FTG Covenant Breach Risk Rises");
      add(svg, "rect", { x: m2.l, y: m2.t, width: pw, height: ph2, fill: COL.white, stroke: COL.silver });

      // Feasible covenant corridor (a <= 3.0 mA where PD_F <= 18%)
      add(svg, "rect", { x: sx2(1.2), y: m2.t, width: sx2(3.0) - sx2(1.2), height: ph2, fill: COL.goldSoft, opacity: 0.75 });
      add(svg, "text", { x: sx2(2.1), y: m2.t + 16, "text-anchor": "middle", "font-size": 11.5, "font-weight": 700, fill: COL.gold, class: "sans" }, "Covenant-Safe Sweet Spot");

      const pB = [], pF = [];
      for (let aa = 0; aa <= 4.51; aa += 0.15) {
        const res = mertonAt(aa);
        pB.push([sx2(aa), sy2(Math.min(58, res.pdB * 100))]);
        pF.push([sx2(aa), sy2(Math.min(58, res.pdF * 100))]);
      }
      add(svg, "path", { d: pathStr(pB), fill: "none", stroke: COL.navy, "stroke-width": 2.6 });
      add(svg, "path", { d: pathStr(pF), fill: "none", stroke: COL.crimson, "stroke-width": 2.6, "stroke-dasharray": "7 4" });

      add(svg, "line", { x1: sx2(a), y1: m2.t, x2: sx2(a), y2: m2.t + ph2, stroke: COL.ink, "stroke-width": 1.6 });
      add(svg, "circle", { cx: sx2(a), cy: sy2(Math.min(58, cur.pdB * 100)), r: 5.5, fill: COL.navy, stroke: COL.white, "stroke-width": 1.6 });
      add(svg, "circle", { cx: sx2(a), cy: sy2(Math.min(58, cur.pdF * 100)), r: 5.5, fill: COL.crimson, stroke: COL.white, "stroke-width": 1.6 });

      // Legend
      add(svg, "line", { x1: m2.l + 14, y1: m2.t + 16, x2: m2.l + 38, y2: m2.t + 16, stroke: COL.navy, "stroke-width": 2.6 });
      add(svg, "text", { x: m2.l + 44, y: m2.t + 20, "font-size": 11.5, "font-weight": 700, fill: COL.navy, class: "sans" }, "β Default PD (%)");
      add(svg, "line", { x1: m2.l + pw - 190, y1: m2.t + 16, x2: m2.l + pw - 166, y2: m2.t + 16, stroke: COL.crimson, "stroke-width": 2.6, "stroke-dasharray": "7 4" });
      add(svg, "text", { x: m2.l + pw - 160, y: m2.t + 20, "font-size": 11.5, "font-weight": 700, fill: COL.crimson, class: "sans" }, "FTG Covenant Breach (%)");

      [0, 20, 40, 60].forEach((v) => {
        add(svg, "text", { x: m2.l - 8, y: sy2(v) + 4, "text-anchor": "end", "font-size": 11.5, fill: COL.muted, class: "sans" }, `${v}%`);
      });
      [0, 1, 2, 3, 4].forEach((aa) => {
        add(svg, "text", { x: sx2(aa), y: m2.t + ph2 + 16, "text-anchor": "middle", "font-size": 11.5, fill: COL.muted, class: "sans" }, `${aa.toFixed(1)} mA`);
      });
      add(svg, "text", { x: m2.l + pw / 2, y: H - 4, "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: COL.navy, class: "sans" }, "Stimulation Amplitude a (mA)");
    }

    slA.addEventListener("input", draw);
    draw();
  }

  // ── 6. Slide 8: NeuroZ LOSO AUCs & Credit Rating Ladder (Real Data) ──────
  function renderCreditZChart() {
    const svg = document.getElementById("svg-creditz");
    if (!svg) return;
    clear(svg);
    const W = 680, H = 435;

    // Top: Altman Z-Score LOSO AUC across 78,826 windows
    add(svg, "text", { x: 18, y: 22, "font-size": 13.5, "font-weight": 700, fill: COL.navy, class: "sans" },
      "A. Altman Z-Score (NeuroZ) — 2-s Crisis Forecast Across 78,826 LFP Windows (LOSO CV)");
    const bars = [
      { lbl: "FTG Surge Breach (Z'')", auc: 0.828, col: COL.crimson, note: "15.0% base event rate" },
      { lbl: "Any Neural Crisis (Z'')", auc: 0.805, col: COL.navy, note: "19.7% event rate (β or FTG)" },
      { lbl: "Any Neural Crisis (Full Z)", auc: 0.804, col: COL.navyMid, note: "All 5 Altman ratios X₁–X₅" },
      { lbl: "β Burst Crisis (Z_β)", auc: 0.786, col: COL.gold, note: "6.3% severe burst rate" },
    ];
    const x0 = 192, x1 = W - 168;
    const sx = lin(0.5, 0.9, x0, x1);
    add(svg, "line", { x1: sx(0.5), y1: 36, x2: sx(0.5), y2: 182, stroke: COL.silver, "stroke-width": 1.4 });
    [0.5, 0.6, 0.7, 0.8, 0.9].forEach((v) => {
      add(svg, "line", { x1: sx(v), y1: 36, x2: sx(v), y2: 182, stroke: COL.grid, "stroke-width": 1 });
      add(svg, "text", { x: sx(v), y: 196, "text-anchor": "middle", "font-size": 11, fill: COL.muted, class: "sans" }, v.toFixed(1));
    });
    bars.forEach((b, i) => {
      const y = 42 + i * 35;
      add(svg, "text", { x: x0 - 10, y: y + 17, "text-anchor": "end", "font-size": 12.5, "font-weight": 700, fill: COL.ink }, b.lbl);
      add(svg, "rect", { x: x0, y: y + 3, width: sx(b.auc) - x0, height: 22, rx: 4, fill: b.col });
      add(svg, "text", { x: sx(b.auc) + 7, y: y + 18, "font-size": 13, "font-weight": 700, fill: b.col }, b.auc.toFixed(3));
      add(svg, "text", { x: x1 + 10, y: y + 17, "font-size": 11, fill: COL.muted, class: "sans" }, b.note);
    });

    // Divider
    add(svg, "line", { x1: 18, y1: 218, x2: W - 18, y2: 218, stroke: COL.grid, "stroke-width": 1.5 });

    // Bottom: NeuroCredit S&P Rating Ladder (AAA ... CCC -> D)
    add(svg, "text", { x: 18, y: 242, "font-size": 13.5, "font-weight": 700, fill: COL.navy, class: "sans" },
      "B. NeuroCredit Rating Scale (100 ms Windows, 162 Contacts) — Continuous-Time Generator Q");
    const grades = [
      { g: "AAA", q: "< P10", fill: "#0B1D3A", txt: "#FFF", ig: true },
      { g: "AA",  q: "P10–25", fill: "#183562", txt: "#FFF", ig: true },
      { g: "A",   q: "P25–50", fill: "#2E548A", txt: "#FFF", ig: true },
      { g: "BBB", q: "P50–75", fill: "#5B7EB0", txt: "#FFF", ig: true },
      { g: "BB",  q: "P75–90", fill: "#C9972C", txt: "#FFF", ig: false },
      { g: "B",   q: "P90–97", fill: "#C66330", txt: "#FFF", ig: false },
      { g: "CCC", q: "> P97",  fill: "#A33A3A", txt: "#FFF", ig: false },
      { g: "D",   q: "FTG>P95", fill: "#B81D33", txt: "#FFF", ig: false },
    ];
    const gx0 = 24, gw = (W - 48 - 7 * 8) / 8;
    grades.forEach((gr, i) => {
      const x = gx0 + i * (gw + 8);
      add(svg, "rect", { x, y: 266, width: gw, height: 64, rx: 6, fill: gr.fill });
      add(svg, "text", { x: x + gw / 2, y: 294, "text-anchor": "middle", "font-size": 17, "font-weight": 700, fill: gr.txt }, gr.g);
      add(svg, "text", { x: x + gw / 2, y: 316, "text-anchor": "middle", "font-size": 10.5, fill: "rgba(255,255,255,0.88)", class: "sans" }, gr.q);
    });
    // Investment grade bracket
    const igEnd = gx0 + 4 * gw + 3 * 8;
    add(svg, "path", { d: `M${gx0},338 L${gx0},348 L${igEnd},348 L${igEnd},338`, fill: "none", stroke: COL.navy, "stroke-width": 2 });
    add(svg, "text", { x: (gx0 + igEnd) / 2, y: 366, "text-anchor": "middle", "font-size": 11.2, "font-weight": 700, fill: COL.navy, class: "sans" },
      "INVESTMENT GRADE (71.8% base · +2.3%/mA)");

    const spStart = gx0 + 4 * (gw + 8), spEnd = gx0 + 7 * (gw + 8) + gw;
    add(svg, "path", { d: `M${spStart},338 L${spStart},348 L${spEnd},348 L${spEnd},338`, fill: "none", stroke: COL.crimson, "stroke-width": 2 });
    add(svg, "text", { x: (spStart + spEnd) / 2, y: 366, "text-anchor": "middle", "font-size": 11.2, "font-weight": 700, fill: COL.crimson, class: "sans" },
      "SPECULATIVE β BURST → DEFAULT (FTG)");

    // Bottom cohort summary pill strip
    add(svg, "rect", { x: 24, y: 386, width: W - 48, height: 36, rx: 6, fill: COL.navySoft, stroke: "#CBD5E1" });
    add(svg, "text", { x: W / 2, y: 409, "text-anchor": "middle", "font-size": 11.5, "font-weight": 700, fill: COL.navy, class: "sans" },
      "Median: Mobility 0.90 · Momentum 0.72 · Rating score improves −0.16 grades/mA (→ AAA)");
  }

  // ── 7. Slide 9: EVT / VaR / CVaR Tail Risk SVG ───────────────────────────
  function renderEVTChart() {
    const svg = document.getElementById("svg-evt");
    if (!svg) return;
    clear(svg);
    const W = 710, H = 435;
    const m = { l: 58, r: 28, t: 44, b: 48 };
    const pw = W - m.l - m.r, ph = H - m.t - m.b;
    const sx = lin(0, 5.5, m.l, m.l + pw);
    const sy = lin(0, 0.72, m.t + ph, m.t);

    add(svg, "text", { x: m.l, y: 24, "font-size": 13.5, "font-weight": 700, fill: COL.navy, class: "sans" },
      "Why Averages Mislead: Heavy-Tailed LFP β Bursts vs. Naive Gaussian Assumption");
    add(svg, "rect", { x: m.l, y: m.t, width: pw, height: ph, fill: COL.white, stroke: COL.silver });

    // Heavy-tailed lognormal+GPD mixture vs Gaussian with same mean/sd
    const gaussPdf = (x) => (1 / (0.65 * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * Math.pow((x - 1.15) / 0.65, 2));
    const heavyPdf = (x) => {
      if (x <= 0.05) return 0;
      const body = 0.86 * (1 / (x * 0.42 * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * Math.pow((Math.log(x) - 0.02) / 0.42, 2));
      const tail = x > 1.8 ? 0.19 * Math.pow(1 + 0.28 * (x - 1.8) / 0.85, -(1 / 0.28 + 1)) / 0.85 : 0;
      return body + tail;
    };

    const xs = [];
    for (let x = 0.06; x <= 5.45; x += 0.04) xs.push(x);

    // Shade CVaR tail (x >= 2.55 = VaR95)
    const varX = 2.55, cvarX = 3.35, meanX = 1.15;
    const tailPts = [[sx(varX), sy(0)]];
    xs.filter((x) => x >= varX).forEach((x) => tailPts.push([sx(x), sy(heavyPdf(x))]));
    tailPts.push([sx(5.45), sy(0)]);
    add(svg, "path", { d: pathStr(tailPts) + " Z", fill: COL.crimson, opacity: 0.24 });

    // Curves
    add(svg, "path", { d: pathStr(xs.map((x) => [sx(x), sy(gaussPdf(x))])), fill: "none", stroke: COL.muted, "stroke-width": 2.2, "stroke-dasharray": "6 5" });
    add(svg, "path", { d: pathStr(xs.map((x) => [sx(x), sy(heavyPdf(x))])), fill: "none", stroke: COL.navy, "stroke-width": 3 });

    // Reference verticals: Mean, VaR95, CVaR95
    add(svg, "line", { x1: sx(meanX), y1: m.t, x2: sx(meanX), y2: m.t + ph, stroke: COL.navyMid, "stroke-width": 1.6, "stroke-dasharray": "3 3" });
    add(svg, "text", { x: sx(meanX) + 6, y: m.t + 20, "font-size": 12, "font-weight": 700, fill: COL.navyMid, class: "sans" }, "Mean β");

    add(svg, "line", { x1: sx(varX), y1: m.t + 38, x2: sx(varX), y2: m.t + ph, stroke: COL.gold, "stroke-width": 2.2 });
    add(svg, "text", { x: sx(varX), y: m.t + 30, "text-anchor": "middle", "font-size": 12.5, "font-weight": 700, fill: COL.gold, class: "sans" }, "VaR₉₅ (P95 threshold)");

    add(svg, "line", { x1: sx(cvarX), y1: m.t + 78, x2: sx(cvarX), y2: m.t + ph, stroke: COL.crimson, "stroke-width": 2.5 });
    add(svg, "text", { x: sx(cvarX) + 8, y: m.t + 92, "font-size": 12.5, "font-weight": 700, fill: COL.crimson, class: "sans" }, "CVaR₉₅ (Expected Shortfall)");
    add(svg, "text", { x: sx(cvarX) + 8, y: m.t + 110, "font-size": 11.5, fill: COL.crimson, class: "sans" }, "Average severity in worst 5%");

    // GPD callout arrow
    add(svg, "text", { x: sx(4.45), y: sy(0.14), "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: COL.crimson, class: "sans" }, "GPD Tail (ξ > 0)");
    add(svg, "text", { x: sx(4.45), y: sy(0.095), "text-anchor": "middle", "font-size": 11, fill: COL.slate, class: "sans" }, "Gaussian misses extreme bursts");

    // Top-right legend
    add(svg, "line", { x1: m.l + pw - 215, y1: m.t + 18, x2: m.l + pw - 190, y2: m.t + 18, stroke: COL.navy, "stroke-width": 3 });
    add(svg, "text", { x: m.l + pw - 184, y: m.t + 22, "font-size": 11.5, "font-weight": 700, fill: COL.navy, class: "sans" }, "Empirical Heavy-Tail LFP");
    add(svg, "line", { x1: m.l + pw - 215, y1: m.t + 36, x2: m.l + pw - 190, y2: m.t + 36, stroke: COL.muted, "stroke-width": 2.2, "stroke-dasharray": "6 5" });
    add(svg, "text", { x: m.l + pw - 184, y: m.t + 40, "font-size": 11.5, "font-weight": 600, fill: COL.muted, class: "sans" }, "Naive Gaussian Fit");

    [0, 1, 2, 3, 4, 5].forEach((v) => {
      add(svg, "text", { x: sx(v), y: m.t + ph + 18, "text-anchor": "middle", "font-size": 11.5, fill: COL.muted, class: "sans" }, `${v}×`);
    });
    add(svg, "text", { x: m.l + pw / 2, y: H - 8, "text-anchor": "middle", "font-size": 12.5, "font-weight": 700, fill: COL.navy, class: "sans" },
      "Causal β Envelope Ratio z = Envelope ÷ 0 mA Baseline Median");
    add(svg, "text", { x: 20, y: m.t + ph / 2, "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: COL.navy, class: "sans", transform: `rotate(-90 20 ${m.t + ph / 2})` },
      "Probability Density");
  }

  // ── 8. Slide 10: Empirical NeuroCopula Discovery Chart (1,464 Arms) ──────
  function renderCopulaChart() {
    const svg = document.getElementById("svg-copula");
    if (!svg) return;
    clear(svg);
    const W = 710, H = 435;

    add(svg, "text", { x: 20, y: 24, "font-size": 13.5, "font-weight": 700, fill: COL.navy, class: "sans" },
      "Best-Fitting Copula Family by AIC Across All 1,464 Recorded Arms (162 Contacts)");

    // 3 stacked 100% horizontal bars: Cross (β,FTG), Serial 100ms, Serial 20ms
    const groups = [
      {
        title: "Cross-Band (β, FTG) Co-Movement",
        sub: "Joint efficacy failure + side-effect crisis",
        segs: [
          { name: "Gumbel / sGumbel (Tail)", pct: 63.3, col: COL.crimson },
          { name: "Frank (Sym)", pct: 18.0, col: COL.goldBright },
          { name: "Gaussian", pct: 15.2, col: COL.silver },
          { name: "Student-t", pct: 3.5, col: COL.navy },
        ],
      },
      {
        title: "Serial β Persistence (h = 100 ms)",
        sub: "Burst continuation over 100 ms steps",
        segs: [
          { name: "Gumbel / sGumbel (Tail)", pct: 89.8, col: COL.crimson },
          { name: "Frank", pct: 4.8, col: COL.goldBright },
          { name: "Gaussian", pct: 4.5, col: COL.silver },
          { name: "t / Clayton", pct: 0.9, col: COL.navy },
        ],
      },
      {
        title: "Short-Lag β Persistence (h = 20 ms)",
        sub: "Immediate heavy-tailed burst clustering",
        segs: [
          { name: "Student-t (Heavy Tails)", pct: 47.5, col: COL.navy },
          { name: "Gaussian", pct: 41.1, col: COL.silver },
          { name: "Frank", pct: 9.7, col: COL.goldBright },
          { name: "Other", pct: 1.7, col: COL.crimson },
        ],
      },
    ];

    // Legend strip (compact spacing so all 4 items fit well inside W = 710)
    const leg = [
      { lbl: "Gumbel / sGumbel (Tail)", col: COL.crimson, x: 24 },
      { lbl: "Student-t (Heavy)", col: COL.navy, x: 215 },
      { lbl: "Frank (Sym)", col: COL.goldBright, x: 365 },
      { lbl: "Gaussian (No Tail)", col: COL.silver, x: 482 },
    ];
    leg.forEach((it) => {
      add(svg, "rect", { x: it.x, y: 38, width: 13, height: 13, rx: 3, fill: it.col });
      add(svg, "text", { x: it.x + 18, y: 49, "font-size": 11.2, "font-weight": 600, fill: COL.ink, class: "sans" }, it.lbl);
    });

    const bx0 = 24, bw = W - 48;
    groups.forEach((g, idx) => {
      const y = 78 + idx * 102;
      add(svg, "text", { x: bx0, y, "font-size": 13.5, "font-weight": 700, fill: COL.navy }, g.title);
      add(svg, "text", { x: bx0 + bw, y, "text-anchor": "end", "font-size": 11.5, fill: COL.muted, class: "sans" }, g.sub);

      let curX = bx0;
      g.segs.forEach((s) => {
        const w = (s.pct / 100) * bw;
        add(svg, "rect", { x: curX, y: y + 10, width: Math.max(2, w - 2), height: 38, rx: 4, fill: s.col });
        if (w > 46) {
          add(svg, "text", {
            x: curX + w / 2, y: y + 34, "text-anchor": "middle", "font-size": 13, "font-weight": 700,
            fill: s.col === COL.silver ? COL.ink : COL.white, class: "sans",
          }, `${s.pct.toFixed(1)}%`);
        }
        curX += w;
      });
    });

    // Bottom empirical validation box
    add(svg, "rect", { x: 24, y: 382, width: W - 48, height: 42, rx: 6, fill: COL.crimsonSoft, stroke: "#E6BAC1" });
    add(svg, "text", { x: W / 2, y: 400, "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: COL.crimson, class: "sans" },
      "2008 Finance Lesson Confirmed in the Brain: Gaussian Copulas Miss Extreme Tail Risk");
    add(svg, "text", { x: W / 2, y: 416, "text-anchor": "middle", "font-size": 11, fill: COL.ink, class: "sans" },
      "Copula Markov burst duration matches data: 82.7 ms predicted vs. 91.6 ms observed (1,464 arms).");
  }

  // ── 9. Slide 11: NeuroHerd Spillover Network SVG ─────────────────────────
  function renderHerdChart() {
    const svg = document.getElementById("svg-herd");
    if (!svg) return;
    clear(svg);
    const W = 680, H = 435;

    add(svg, "defs", {});
    const defs = svg.querySelector("defs");
    const mk = add(defs, "marker", { id: "herd-arr", viewBox: "0 0 10 10", refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto" });
    add(mk, "path", { d: "M1,1.5 L9,5 L1,8.5 Z", fill: COL.crimson });
    const mk2 = add(defs, "marker", { id: "herd-arr-n", viewBox: "0 0 10 10", refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto" });
    add(mk2, "path", { d: "M1,1.5 L9,5 L1,8.5 Z", fill: COL.navyMid });

    add(svg, "text", { x: 20, y: 24, "font-size": 13.5, "font-weight": 700, fill: COL.navy, class: "sans" },
      "Frequency Bands as Market Players — Diebold–Yilmaz Spillover & β Leadership");

    // Circular network layout with β at center-left as candidate market leader
    const cx = 340, cy = 192;
    const nodes = [
      { id: "beta",  lbl: "β Band",  sub: "13–30 Hz · Leader", x: cx, y: cy, r: 48, fill: COL.crimson, stroke: "#8E1225" },
      { id: "theta", lbl: "θ Band",  sub: "4–8 Hz",            x: cx - 190, y: cy - 82, r: 36, fill: COL.navy, stroke: COL.navyMid },
      { id: "alpha", lbl: "α Band",  sub: "8–12 Hz",           x: cx - 195, y: cy + 78, r: 36, fill: COL.navy, stroke: COL.navyMid },
      { id: "lgam",  lbl: "Low γ",   sub: "35–55 Hz",          x: cx + 190, y: cy - 82, r: 36, fill: COL.navyMid, stroke: COL.navy },
      { id: "ftg",   lbl: "FTG",     sub: "f_stim / 2",        x: cx + 195, y: cy + 78, r: 38, fill: COL.gold, stroke: "#7D580C" },
      { id: "hgam",  lbl: "High γ",  sub: "80–110 Hz",         x: cx, y: cy - 120, r: 35, fill: COL.slate, stroke: COL.ink },
    ];
    const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
    const edges = [
      { from: "beta", to: "alpha", w: 3.2, col: COL.crimson, m: "url(#herd-arr)", lbl: "CSAD herding" },
      { from: "beta", to: "theta", w: 2.6, col: COL.crimson, m: "url(#herd-arr)", lbl: "Granger" },
      { from: "beta", to: "ftg",   w: 3.0, col: COL.crimson, m: "url(#herd-arr)", lbl: "Event β" },
      { from: "beta", to: "lgam",  w: 2.2, col: COL.crimson, m: "url(#herd-arr)", lbl: "" },
      { from: "beta", to: "hgam",  w: 1.8, col: COL.crimson, m: "url(#herd-arr)", lbl: "" },
      { from: "lgam", to: "ftg",   w: 1.8, col: COL.navyMid, m: "url(#herd-arr-n)", lbl: "" },
      { from: "theta", to: "alpha", w: 1.6, col: COL.navyMid, m: "url(#herd-arr-n)", lbl: "" },
    ];

    edges.forEach((e) => {
      const a = byId[e.from], b = byId[e.to];
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const x1 = a.x + Math.cos(ang) * (a.r + 3);
      const y1 = a.y + Math.sin(ang) * (a.r + 3);
      const x2 = b.x - Math.cos(ang) * (b.r + 6);
      const y2 = b.y - Math.sin(ang) * (b.r + 6);
      add(svg, "line", { x1, y1, x2, y2, stroke: e.col, "stroke-width": e.w, "marker-end": e.m, opacity: 0.85 });
      if (e.lbl) {
        add(svg, "text", {
          x: (x1 + x2) / 2, y: (y1 + y2) / 2 - 6, "text-anchor": "middle",
          "font-size": 10.5, "font-weight": 700, fill: e.col, class: "sans",
        }, e.lbl);
      }
    });

    nodes.forEach((n) => {
      add(svg, "circle", { cx: n.x, cy: n.y, r: n.r, fill: n.fill, stroke: COL.white, "stroke-width": 2.5 });
      add(svg, "text", { x: n.x, y: n.y - 2, "text-anchor": "middle", "font-size": 13.5, "font-weight": 700, fill: COL.white }, n.lbl);
      add(svg, "text", { x: n.x, y: n.y + 14, "text-anchor": "middle", "font-size": 10, fill: "rgba(255,255,255,0.88)", class: "sans" }, n.sub);
    });

    // Bottom Empirical CatBoost M12 Prediction Summary Strip
    add(svg, "rect", { x: 20, y: 334, width: W - 40, height: 86, rx: 7, fill: COL.navySoft, stroke: "#CBD5E1" });
    add(svg, "text", { x: 36, y: 356, "font-size": 12.5, "font-weight": 700, fill: COL.navy, class: "sans" },
      "Empirical Month-12 Contact Selection (HERD All Features + CatBoost · 12 Selected Pairs)");
    const stats = [
      { k: "Cross-Validated AUC", v: "0.847", col: COL.navy },
      { k: "CV Accuracy", v: "71.6%", col: COL.navy },
      { k: "Nested Out-of-Sample AUC", v: "0.639", col: COL.crimson },
      { k: "Permutation p-value", v: "p = 0.015", col: COL.gold },
    ];
    stats.forEach((st, i) => {
      const sx = 36 + i * 158;
      add(svg, "text", { x: sx, y: 382, "font-size": 21, "font-weight": 700, fill: st.col }, st.v);
      add(svg, "text", { x: sx, y: 400, "font-size": 11, "font-weight": 600, fill: COL.slate, class: "sans" }, st.k);
    });
  }

  // ── 10. Slide 12: LIVE Interactive Game Theory & 7-Rule Consensus Desk ───
  function initGameSim() {
    const svg = document.getElementById("svg-game");
    const slWb = document.getElementById("gt-wb");
    const slWf = document.getElementById("gt-wf");
    const slWe = document.getElementById("gt-we");
    const vWb = document.getElementById("gt-wb-val");
    const vWf = document.getElementById("gt-wf-val");
    const vWe = document.getElementById("gt-we-val");
    const verdict = document.getElementById("gt-verdict");
    const presets = document.querySelectorAll("[data-gt-preset]");
    if (!svg || !slWb || !slWf || !slWe) return;

    const MODEL = { smax: 7.5, a50: 2.2, k: 0.55, f0: 0.8, g: 2.4, aon: 2.6, amax: 5.5, tau: 2.0 };
    const sig = (a) => MODEL.smax / (1 + Math.exp(-(a - MODEL.a50) / MODEL.k));
    const dBeta = (a) => sig(a) - sig(0);
    const ftg = (a) => MODEL.f0 + MODEL.g * Math.max(0, a - MODEL.aon);
    const ARMS = [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0];
    const SCEN = [
      { wb: 1.0, wf: 0.2, we: 0.2 },
      { wb: 1.0, wf: 1.5, we: 0.2 },
      { wb: 1.0, wf: 0.4, we: 1.5 },
      { wb: 1.0, wf: 0.7, we: 0.6 },
    ];
    const argmax = (arr, fn) => {
      let bi = 0, bv = -Infinity;
      arr.forEach((x, i) => { const v = fn(x, i); if (v > bv) { bv = v; bi = i; } });
      return bi;
    };
    const parts = (a, w) => {
      const ben = w.wb * dBeta(a);
      const side = w.wf * Math.max(0, ftg(a) - MODEL.tau);
      const en = 6 * w.we * Math.pow(a / MODEL.amax, 2);
      return { ben, side, en, u: ben - side - en };
    };

    function computeAll(w) {
      const pts = [0, ...ARMS].map((a) => {
        const p = parts(a, w);
        return { a, u1: p.ben, u2: -(p.side + p.en), u: p.u };
      });
      const d1 = Math.min(...pts.map((p) => p.u1));
      const d2 = Math.min(...pts.map((p) => p.u2));
      const cand = pts.filter((p) => p.a > 0);
      const nbsPt = cand[argmax(cand, (p) => (p.u1 > d1 && p.u2 > d2 ? (p.u1 - d1) * (p.u2 - d2) : -1))];

      // 7 independent decision rules
      const oracle = ARMS[argmax(ARMS, (a) => parts(a, w).u)];
      const scen = [...SCEN, w];
      const A = ARMS.map((a) => scen.map((sc) => parts(a, sc).u));
      const minimax = ARMS[argmax(A, (row) => Math.min(...row))];
      // Approximate mixed Nash top arm via quick MWU
      const K = ARMS.length, S = scen.length;
      const flat = A.flat(), lo = Math.min(...flat), hi = Math.max(...flat);
      const nm = (v) => (v - lo) / (hi - lo || 1);
      const Lx = Array(K).fill(0), Ly = Array(S).fill(0), xs = Array(K).fill(0);
      const sm = (v) => { const m = Math.max(...v); const e = v.map((x) => Math.exp(x - m)); const z = e.reduce((p, q) => p + q, 0); return e.map((x) => x / z); };
      for (let t = 0; t < 400; t++) {
        const x = sm(Lx.map((v) => 0.1 * v)), y = sm(Ly.map((v) => -0.1 * v));
        for (let i = 0; i < K; i++) { xs[i] += x[i]; let g = 0; for (let j = 0; j < S; j++) g += nm(A[i][j]) * y[j]; Lx[i] += g; }
        for (let j = 0; j < S; j++) { let g = 0; for (let i = 0; i < K; i++) g += nm(A[i][j]) * x[i]; Ly[j] += g; }
      }
      const nash = ARMS[argmax(xs, (v) => v)];
      const nbs = nbsPt.a;
      const stack = oracle;
      const robust = ARMS[argmax(ARMS, (a) => w.wb * (dBeta(a) - 0.55) - w.wf * Math.max(0, ftg(a) + 0.36 - MODEL.tau) - 6 * w.we * Math.pow(a / MODEL.amax, 2))];
      // Seeded Thompson bandit
      const r = seededRng(77);
      const n = Array(K).fill(0), sum = Array(K).fill(0);
      for (let t = 0; t < 70; t++) {
        const un = n.findIndex((x) => x === 0);
        const i = un >= 0 ? un : argmax(n, (x, j) => sum[j] / x + (1.3 / Math.sqrt(x)) * r.gauss());
        const a = ARMS[i];
        const db = dBeta(a) + 1.2 * r.gauss(), fg = ftg(a) + 0.8 * r.gauss();
        const rew = w.wb * db - w.wf * Math.max(0, fg - MODEL.tau) - 6 * w.we * Math.pow(a / MODEL.amax, 2);
        n[i]++; sum[i] += rew;
      }
      const bandit = ARMS[argmax(n, (x) => x)];

      const rules = [
        { name: "Oracle U(a)", pick: oracle },
        { name: "Minimax", pick: minimax },
        { name: "Zero-Sum Nash", pick: nash },
        { name: "Nash Bargaining", pick: nbs },
        { name: "Stackelberg", pick: stack },
        { name: "Robust Stack.", pick: robust },
        { name: "Thompson Bandit", pick: bandit },
      ];
      return { pts, d1, d2, nbsPt, rules };
    }

    function draw() {
      const w = { wb: parseFloat(slWb.value), wf: parseFloat(slWf.value), we: parseFloat(slWe.value) };
      vWb.textContent = w.wb.toFixed(2);
      vWf.textContent = w.wf.toFixed(2);
      vWe.textContent = w.we.toFixed(2);

      const res = computeAll(w);
      const counts = ARMS.map((a) => res.rules.filter((r) => r.pick === a).length);
      const majIdx = argmax(counts, (c) => c);
      const majA = ARMS[majIdx], majCnt = counts[majIdx];

      verdict.innerHTML = `<b>${majCnt}/7 Rules Agree on ${majA.toFixed(1)} mA</b> &mdash; ` +
        res.rules.map((r) => `<span style="color:${r.pick === majA ? "var(--crimson)" : "var(--slate)"};font-weight:${r.pick === majA ? 700 : 500}">${r.name}: ${r.pick.toFixed(1)}</span>`).join(" · ");

      clear(svg);
      const W = 790, H = 445;

      // Top Panel: Pareto Frontier & Nash Bargaining Gain Rectangle
      const m1 = { l: 58, r: 24, t: 32, b: 235 };
      const pw = W - m1.l - m1.r, ph1 = H - m1.t - m1.b;
      const u1s = res.pts.map((p) => p.u1), u2s = res.pts.map((p) => p.u2);
      const xLo = Math.min(...u1s) - 0.8, xHi = Math.max(...u1s) + 1.2;
      const yLo = Math.min(...u2s) - 1.2, yHi = Math.max(...u2s) + 1.0;
      const sx1 = lin(xLo, xHi, m1.l, m1.l + pw);
      const sy1 = lin(yLo, yHi, m1.t + ph1, m1.t);

      add(svg, "text", { x: m1.l, y: 20, "font-size": 13, "font-weight": 700, fill: COL.navy, class: "sans" },
        "A. Cooperative Nash Bargaining — Largest Efficacy × Safety Gain Rectangle on the Pareto Frontier");
      add(svg, "rect", { x: m1.l, y: m1.t, width: pw, height: ph1, fill: COL.white, stroke: COL.silver });

      // Gain rectangle
      const np = res.nbsPt;
      const rx = sx1(res.d1), ry = sy1(np.u2), rw = Math.max(2, sx1(np.u1) - rx), rh = Math.max(2, sy1(res.d2) - ry);
      add(svg, "rect", { x: rx, y: ry, width: rw, height: rh, fill: COL.crimson, opacity: 0.14, stroke: COL.crimson, "stroke-dasharray": "5 4", "stroke-width": 1.6 });
      add(svg, "text", { x: rx + rw / 2, y: ry + rh / 2 + 4, "text-anchor": "middle", "font-size": 12.5, "font-weight": 700, fill: COL.crimson, class: "sans" },
        `Joint Gain = ${((np.u1 - res.d1) * (np.u2 - res.d2)).toFixed(1)}`);

      // Frontier curve
      add(svg, "path", { d: pathStr(res.pts.map((p) => [sx1(p.u1), sy1(p.u2)])), fill: "none", stroke: COL.navy, "stroke-width": 2.4 });
      res.pts.forEach((p) => {
        const isN = p.a === np.a;
        add(svg, "circle", { cx: sx1(p.u1), cy: sy1(p.u2), r: isN ? 7 : 4, fill: isN ? COL.crimson : COL.white, stroke: isN ? COL.crimson : COL.navy, "stroke-width": 2 });
      });
      // Walk-away square d
      add(svg, "rect", { x: sx1(res.d1) - 5, y: sy1(res.d2) - 5, width: 10, height: 10, rx: 2, fill: COL.ink });
      add(svg, "text", { x: sx1(res.d1) + 10, y: sy1(res.d2) + 4, "font-size": 11.5, "font-weight": 700, fill: COL.ink, class: "sans" }, "d (walk-away)");
      // Clean NBS label
      const flip = sx1(np.u1) > m1.l + pw * 0.55;
      add(svg, "text", {
        x: sx1(np.u1) + (flip ? -12 : 12), y: Math.max(m1.t + 16, sy1(np.u2) - 10),
        "text-anchor": flip ? "end" : "start", "font-size": 12.5, "font-weight": 700, fill: COL.crimson, class: "sans",
      }, `NBS: ${np.a.toFixed(1)} mA`);

      add(svg, "text", { x: m1.l + pw / 2, y: m1.t + ph1 + 16, "text-anchor": "middle", "font-size": 11.5, "font-weight": 600, fill: COL.slate, class: "sans" },
        "Efficacy Player u₁ = w_β Δβ (dB) →");
      add(svg, "text", { x: 18, y: m1.t + ph1 / 2, "text-anchor": "middle", "font-size": 11.5, "font-weight": 600, fill: COL.slate, class: "sans", transform: `rotate(-90 18 ${m1.t + ph1 / 2})` },
        "Safety u₂ →");

      // Bottom Panel: 7-Rule Consensus Vote Distribution
      const m2 = { l: 58, r: 24, t: 268, b: 36 };
      const ph2 = H - m2.t - m2.b;
      const sx2 = lin(0.2, 5.3, m2.l, m2.l + pw);
      const sy2 = lin(0, 8, m2.t + ph2, m2.t);

      add(svg, "text", { x: m2.l, y: m2.t - 10, "font-size": 13, "font-weight": 700, fill: COL.navy, class: "sans" },
        `B. 7-Rule Game-Theoretic Consensus Vote (Majority: ${majA.toFixed(1)} mA with ${majCnt}/7 votes)`);
      add(svg, "rect", { x: m2.l, y: m2.t, width: pw, height: ph2, fill: COL.white, stroke: COL.silver });

      [0, 2, 4, 6].forEach((v) => {
        add(svg, "line", { x1: m2.l, y1: sy2(v), x2: m2.l + pw, y2: sy2(v), stroke: COL.grid });
        add(svg, "text", { x: m2.l - 8, y: sy2(v) + 4, "text-anchor": "end", "font-size": 11.5, fill: COL.muted, class: "sans" }, String(v));
      });

      const barW = (sx2(1.0) - sx2(0.5)) * 0.58;
      ARMS.forEach((a, i) => {
        const cx = sx2(a);
        add(svg, "text", { x: cx, y: m2.t + ph2 + 16, "text-anchor": "middle", "font-size": 11.5, fill: COL.muted, class: "sans" }, a.toFixed(1));
        if (!counts[i]) return;
        const isM = i === majIdx;
        add(svg, "rect", { x: cx - barW / 2, y: sy2(counts[i]), width: barW, height: sy2(0) - sy2(counts[i]), rx: 3, fill: isM ? COL.crimson : COL.navyMid });
        add(svg, "text", { x: cx, y: sy2(counts[i]) - 6, "text-anchor": "middle", "font-size": 13, "font-weight": 700, fill: isM ? COL.crimson : COL.navy, class: "sans" }, String(counts[i]));
      });
      add(svg, "text", { x: m2.l + pw / 2, y: H - 4, "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: COL.navy, class: "sans" },
        "Recommended Stimulation Amplitude (mA)");
    }

    [slWb, slWf, slWe].forEach((s) => s.addEventListener("input", draw));
    presets.forEach((btn) => {
      btn.addEventListener("click", () => {
        presets.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const p = btn.dataset.gtPreset;
        const map = {
          balanced: [1.0, 0.7, 0.6],
          efficacy: [1.5, 0.2, 0.2],
          dyskinesia: [1.0, 1.6, 0.2],
          battery: [1.0, 0.4, 1.5],
        };
        const [wb, wf, we] = map[p] || map.balanced;
        slWb.value = wb; slWf.value = wf; slWe.value = we;
        draw();
      });
    });
    draw();
  }

  // ── 11. Slide 14: Empirical Cohort Synthesis Dashboard SVG ───────────────
  function renderCohortDashboard() {
    const svg = document.getElementById("svg-cohort");
    if (!svg) return;
    clear(svg);
    const W = 1240, H = 315;

    // 3 publication mini-cards inside one crisp SVG canvas
    const panels = [
      { x: 0, w: 390, title: "1. Cohort Target & Signal Profile (162 Contacts)" },
      { x: 420, w: 390, title: "2. Cross-Model Predictive & Tail Skill" },
      { x: 840, w: 400, title: "3. Real-Option Adaptive Cost Reduction (Binomial DP)" },
    ];
    panels.forEach((p) => {
      add(svg, "rect", { x: p.x, y: 0, width: p.w, height: H, rx: 7, fill: COL.white, stroke: COL.silver });
      add(svg, "rect", { x: p.x, y: 0, width: p.w, height: 34, rx: 7, fill: COL.navy });
      add(svg, "rect", { x: p.x, y: 24, width: p.w, height: 10, fill: COL.navy });
      add(svg, "text", { x: p.x + 14, y: 22, "font-size": 12.5, "font-weight": 700, fill: COL.white, class: "sans" }, p.title);
    });

    // Panel 1: GPi (118) vs STN (44) horizontal stacked bar + causal burst metrics
    add(svg, "text", { x: 18, y: 62, "font-size": 12, "font-weight": 700, fill: COL.navy, class: "sans" }, "Anatomical Targets (73–77 Subjects · 1,464 Arms)");
    const wGpi = (118 / 162) * 354, wStn = (44 / 162) * 354;
    add(svg, "rect", { x: 18, y: 72, width: wGpi - 2, height: 32, rx: 4, fill: COL.navy });
    add(svg, "text", { x: 18 + wGpi / 2, y: 93, "text-anchor": "middle", "font-size": 13, "font-weight": 700, fill: COL.white, class: "sans" }, "GPi: 118 (72.8%)");
    add(svg, "rect", { x: 18 + wGpi + 2, y: 72, width: wStn - 2, height: 32, rx: 4, fill: COL.goldBright });
    add(svg, "text", { x: 18 + wGpi + wStn / 2, y: 93, "text-anchor": "middle", "font-size": 12.5, "font-weight": 700, fill: COL.white, class: "sans" }, "STN: 44");

    const p1Rows = [
      ["Median β Peak Frequency", "20.0 Hz"],
      ["Median β Half-Life (Log-OU)", "150.5 ms"],
      ["Median β Suppression at Max mA", "49.9% (rel 0.501)"],
      ["Causal Burst Precision / Latency", "82.0% · 200 ms"],
      ["Merton FTG-Covenant Feasibility", "100% of contacts"],
    ];
    p1Rows.forEach(([k, v], i) => {
      const y = 136 + i * 33;
      add(svg, "line", { x1: 18, y1: y + 10, x2: 372, y2: y + 10, stroke: COL.grid });
      add(svg, "text", { x: 18, y, "font-size": 13, fill: COL.slate }, k);
      add(svg, "text", { x: 372, y, "text-anchor": "end", "font-size": 13.5, "font-weight": 700, fill: COL.navy }, v);
    });

    // Panel 2: Key Empirical AUCs & Win Rates
    const p2Bars = [
      { lbl: "Copula Non-Gauss (100ms)", val: 95.5, txt: "95.5%", col: COL.crimson },
      { lbl: "NeuroZ FTG LOSO AUC", val: 82.8, txt: "0.828", col: COL.crimson },
      { lbl: "NeuroZ Crisis LOSO AUC", val: 80.5, txt: "0.805", col: COL.navy },
      { lbl: "NeuroHerd M12 CV AUC", val: 84.7, txt: "0.847", col: COL.navyMid },
      { lbl: "Herd Nested OOS (p=.015)", val: 63.9, txt: "0.639", col: COL.gold },
      { lbl: "Max Sharpe M12 Acc", val: 59.3, txt: "59.3%", col: COL.teal },
    ];
    const sx2 = lin(0, 100, 624, 796);
    p2Bars.forEach((b, i) => {
      const y = 56 + i * 40;
      add(svg, "text", { x: 614, y: y + 16, "text-anchor": "end", "font-size": 11.8, "font-weight": 600, fill: COL.ink, class: "sans" }, b.lbl);
      add(svg, "rect", { x: 622, y: y + 4, width: sx2(b.val) - 622, height: 18, rx: 3, fill: b.col });
      add(svg, "text", { x: sx2(b.val) - 4, y: y + 17, "text-anchor": "end", "font-size": 11, "font-weight": 700, fill: COL.white, class: "sans" }, b.txt);
    });

    // Panel 3: Adaptive vs Fixed Cost Comparison (NeuroBinomial DP)
    add(svg, "text", { x: 860, y: 62, "font-size": 12, "font-weight": 700, fill: COL.navy, class: "sans" }, "Cohort Median Combined Burst + Energy Cost");
    const cY0 = 235, cY1 = 84;
    const sy3 = lin(0, 0.068, cY0, cY1);
    [0, 0.02, 0.04, 0.06].forEach((v) => {
      add(svg, "line", { x1: 896, y1: sy3(v), x2: 1216, y2: sy3(v), stroke: COL.grid });
      add(svg, "text", { x: 890, y: sy3(v) + 4, "text-anchor": "end", "font-size": 11, fill: COL.muted, class: "sans" }, v.toFixed(2));
    });
    // Fixed bar vs Adaptive bar
    add(svg, "rect", { x: 942, y: sy3(0.0559), width: 82, height: cY0 - sy3(0.0559), rx: 5, fill: COL.navyMid });
    add(svg, "text", { x: 983, y: sy3(0.0559) - 8, "text-anchor": "middle", "font-size": 14, "font-weight": 700, fill: COL.navy }, "0.0559");
    add(svg, "text", { x: 983, y: cY0 + 18, "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: COL.slate, class: "sans" }, "Best Fixed cDBS");

    add(svg, "rect", { x: 1086, y: sy3(0.0488), width: 82, height: cY0 - sy3(0.0488), rx: 5, fill: COL.crimson });
    add(svg, "text", { x: 1127, y: sy3(0.0488) - 8, "text-anchor": "middle", "font-size": 14, "font-weight": 700, fill: COL.crimson }, "0.0488");
    add(svg, "text", { x: 1127, y: cY0 + 18, "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: COL.crimson, class: "sans" }, "Adaptive DP aDBS");

    // Reduction badge
    add(svg, "rect", { x: 874, y: 266, width: 334, height: 34, rx: 5, fill: COL.goldSoft, stroke: "#DFC37E" });
    add(svg, "text", { x: 1041, y: 288, "text-anchor": "middle", "font-size": 12.5, "font-weight": 700, fill: COL.gold, class: "sans" },
      "−12.7% Relative Cost · Am−Eu Adaptivity Premium = 0.451");
  }

  // ── 12. KaTeX Auto-Render Helper ─────────────────────────────────────────
  function renderMath() {
    if (typeof window.renderMathInElement === "function") {
      window.renderMathInElement(document.body, {
        delimiters: [
          { left: "$$", right: "$$", display: true },
          { left: "$", right: "$", display: false },
        ],
        throwOnError: false,
        strict: "ignore",
      });
    }
  }

  // ── Boot ─────────────────────────────────────────────────────────────────
  buildOverview();
  scaleStage();
  initTimeline();
  renderQuantChart();
  initOptionsSim();
  initMertonSim();
  renderCreditZChart();
  renderEVTChart();
  renderCopulaChart();
  renderHerdChart();
  initGameSim();
  renderCohortDashboard();

  // Honor URL hash (#slide-N)
  const m = /^#slide-(\d+)$/.exec(location.hash || "");
  goTo(m ? parseInt(m[1], 10) - 1 : 0, false);

  // Render KaTeX once scripts finish loading
  if (document.readyState === "complete") renderMath();
  else window.addEventListener("load", renderMath);
})();
