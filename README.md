# Quantitative Finance Meets Deep Brain Stimulation

Interactive 16-slide executive web presentation translating ten Nobel-lineage quantitative finance models (`NeuroQuant`, `NeuroOptions`, `NeuroBinomial`, `NeuroMerton`, `NeuroCredit`, `NeuroZ`, `NeuroRisk`, `NeuroCopula`, `NeuroHerd`, and `NeuroGame` / `neuroReader`) into sensing-enabled Deep Brain Stimulation (Medtronic Percept™ / SenSight™).

Built as a **100% static, zero-build HTML/CSS/JS presentation** ready for instant deployment on **GitHub Pages**.

## Features
- **Fixed 16:9 scaled stage** (`1360×765`) with zero clipping across laptops, projectors, and widescreen monitors.
- **4 Live Interactive Exhibits** embedded directly in the slides:
  - **Slide 03:** Clickable Century of Pioneers & Nobel Milestones Timeline (1933–2012)
  - **Slide 06:** Live Options Pricing & Real-Option Adaptive DBS Simulator (`Am − Eu` adaptivity premium & Alpha)
  - **Slide 07:** Live Merton Structural Credit & FTG Covenant Desk (`DD`, `PD`, implied rating)
  - **Slide 12:** Live Game Theory Pareto Nash Bargaining & 7-Rule Consensus Desk
- **Real Empirical Cohort Charts** (162 contacts, 118 GPi / 44 STN, 1,464 arms, 78,826 windows).
- **Navigation:** `←` / `→` / `Space` to step, `G` for slide grid overview, `F` for fullscreen, click top progress bar to jump, or `Ctrl+P` to save as a crisp PDF handout.

## Deploy to GitHub Pages (1 Minute)

1. Create a new GitHub repository (e.g. `finance-dbs-presentation`) and upload these 3 files (`index.html`, `styles.css`, `app.js`) to the repository root (or `docs/`).
2. On GitHub, open **Settings → Pages**.
3. Under **Build and deployment → Source**, select **Deploy from a branch**, pick `main` and `/ (root)` (or `/docs`), and click **Save**.
4. In ~30 seconds your shareable presentation link is live at:
   `https://<your-username>.github.io/<repo-name>/`

## Local Preview
Open `index.html` directly in any modern browser, or serve locally:
```bash
python -m http.server 8080
```
Then visit `http://localhost:8080`.
