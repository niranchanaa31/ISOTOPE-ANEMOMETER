# G1600 — Isotope Anemometer

A single-screen 2D hard physics puzzle game built with HTML5 Canvas, CSS3, Vanilla JavaScript (ES Modules), Web Audio API, and LocalStorage. Zero external dependencies, paid assets, or API keys.

## Game Overview

- **Game ID:** G1600
- **Genre:** Physics Puzzle
- **Difficulty:** Hard
- **Core Mechanic:** Angle-driven half-life anemometer calibration inside cyclotron containment rings
- **Platform Support:** Desktop (Keyboard + Mouse) and Mobile/Tablet (Virtual Joystick + Touch Controls)

## Physics & Core Mechanics

### 1. Wind-Speed Simulation
Each anemometer tower calculates wind speed continuously using:

```text
windSpeed = baseWind × angleEfficiency × thermalMultiplier
```

Where:
- `angleEfficiency` ranges smoothly from `0.25` to `1.00` using `0.25 + 0.75 * 0.5 * (1 + cos(rotorAngle - airflowAngle))`.
- `thermalMultiplier` cycles with stable calibration windows across predictable **Expansion** (orange lighting, `> 1.0`) and **Contraction** (blue lighting, `< 1.0`) phases.

### 2. Tower Equalization & Synchronization
- Every tower renders an animated three-cup rotor and a circular wind-speed gauge (`m/s`) with a green target tolerance arc.
- When **all towers** in the current stage remain within the target tolerance simultaneously for the required **synchronization duration**, the stage completes (advancing multi-stage sectors or completing the level). If any tower drifts out of tolerance, the countdown resets.

### 3. Decaying Particle Trails & Energy
- Purple isotope particle trails appear after a clear dashed warning indicator (`▲ HAZARD`).
- Active trails decay exponentially using a half-life intensity curve until they dissipate.
- You have **3 Energy** cells. Colliding with an active trail deducts 1 Energy and grants temporary recovery protection with knockback.

## Controls

### Desktop
- **Move Robot:** `W A S D` or `Arrow Keys`
- **Engage / Release Tower:** `E` (or click a nearby tower)
- **Rotate Rotor:** `Q` (Anticlockwise) / `R` (Clockwise)
- **Fine Precision Mode:** Hold `Shift` while rotating
- **Circular Dial Adjustment:** Click and drag around an engaged tower's dial with the mouse
- **Pause / Resume:** `P` or `Escape` (or top-right Pause button)
- **Instant Restart (when Paused or Game Over):** `R`

### Mobile / Touch
- **Virtual Joystick:** Bottom-left thumbpad for 360° movement
- **Action Buttons:** `E ENGAGE`, `Q ⟲`, `R ⟳`, `FINE` toggle, and top-right `❚❚` Pause button

## Five Playable Sectors

| Sector | Name | Towers | Timer | Tolerance | Sync Hold | Key Mechanics |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **01** | Calibration Chamber | 2 | 90s | ±0.50 m/s | 2.0s | Interactive tutorial, stable start, post-tutorial particle barrier |
| **02** | Dual Containment Rings | 3 | 100s | ±0.40 m/s | 2.0s / 2.5s | Dual rings, split lanes, 2 sequential target stages, patrol trails |
| **03** | Thermal Instability | 4 | 100s | ±0.30 m/s | 3.0s | Faster 12s thermal swings, quad layout, orbital patrol emitters |
| **04** | Decay Labyrinth | 5 | 110s | ±0.25 m/s | 3.0s | Labyrinth corridors, timed barrier gates, varied airflow vectors |
| **05** | Isotope Overload | 6 | 120s | ±0.20 m/s | 2.0s / 2.5s / 4.0s | Triple interconnected rings, 3 sequential stages, stabilization finale |

## Project Structure

```text
isotope-anemometer/
├── index.html
├── style.css
├── vercel.json
├── README.md
├── TESTING.md
├── .gitignore
└── src/
    ├── main.js
    ├── config.js
    ├── audio/
    │   └── soundEngine.js
    ├── core/
    │   ├── app.js
    │   ├── gameSession.js
    │   └── storage.js
    ├── engine/
    │   ├── canvasEngine.js
    │   ├── gameLoop.js
    │   ├── input.js
    │   └── vfx.js
    ├── levels/
    │   └── levels.js
    ├── mechanics/
    │   ├── anemometerTower.js
    │   ├── particleTrails.js
    │   ├── physics.js
    │   ├── scoring.js
    │   ├── synchronization.js
    │   └── thermalSystem.js
    ├── ui/
    │   ├── hudRenderer.js
    │   ├── menuBackground.js
    │   ├── menuController.js
    │   ├── mobileControls.js
    │   └── stateOverlays.js
    └── world/
        ├── collision.js
        ├── labRenderer.js
        └── playerRobot.js
```

## Running Locally

Because the application uses native ES Modules (`<script type="module">`), serve the folder over HTTP:

```bash
# Option 1: Python 3
python -m http.server 8080

# Option 2: Node.js
npx serve .
```

Then open `http://localhost:8080` in Chrome, Edge, Firefox, or Safari.

## Deploying to Vercel

This project is 100% static and requires no build step:

1. Push the project folder to a GitHub repository (or deploy directly via Vercel CLI).
2. In Vercel, import the repository with **Framework Preset: Other** and **Output Directory: `.`** (root).
3. `vercel.json` is included for clean static hosting.
