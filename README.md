# IE Factory Challenge

**Think Like an Industrial Engineer** — an interactive factory simulation for learning bottleneck analysis, line capacity, and operational improvement.

## Features

- 3D factory floor powered by Three.js, with lighting, shadows, animated conveyors, moving workpieces, and mechanical motion
- Orbit and zoom camera controls; responsive layout
- Four-minute individual challenge
- Participant registration with automatic form reset between rounds
- Four decision stages: identify the bottleneck, choose an improvement, forecast the new line capacity, and assess demand fulfillment
- 100-point scoring system with judge assessment
- Top-10 leaderboard and CSV export for Excel
- Browser-local record storage (Local Storage)
- Automated GitHub Pages deployment workflow

## Stack

HTML, CSS, JavaScript ES modules, Three.js, GSAP, and Vite.

## Run locally

Install Node.js 20.19+ (LTS recommended), then run:

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`). To build and preview:

```bash
npm run build
npm run preview
```

## Deploy to GitHub Pages

1. Create a repository named `IE-Factory-Challenge`.
2. Upload the contents of this folder to the repository root (not just the ZIP archive).
3. Do not upload `node_modules` or `dist`.
4. In **Settings → Pages**, set the source to **GitHub Actions**.
5. Push the project to the `main` branch. The workflow in `.github/workflows/deploy.yml` installs dependencies, builds the site, and deploys it.
6. GitHub will show the published URL under **Settings → Pages**.

If you choose a different repository name, update the `base` path in `vite.config.js` accordingly.

## Educational scenario

| Station | Processing time | Theoretical capacity |
|---|---:|---:|
| Cutting | 45 sec | 80 units/hour |
| Drilling | 80 sec | 45 units/hour |
| Assembly | 50 sec | 72 units/hour |
| Packaging | 40 sec | 90 units/hour |

Customer demand is 50 units/hour. The model is intentionally simplified and does not include investment cost, processing-time variability, breakdowns, or labor constraints.

### Improvement alternatives

- **Method improvement:** reduce drilling time from 80 to 65 seconds, raising its capacity to approximately 55.4 units/hour.
- **Parallel machine:** increase the parallelized stage capacity; assembly then becomes the next limiting stage at 72 units/hour.
- **Larger buffer:** increases waiting space, not processing capacity; theoretical line capacity remains 45 units/hour.

## Scoring (100 points)

| Category | Points |
|---|---:|
| Bottleneck identification | 25 |
| Improvement choice | 25 |
| Capacity forecast | 20 |
| Demand fulfillment assessment | 10 |
| Time management | 10 |
| Judge assessment | 10 |

## Notes

- Records are stored in the current browser's Local Storage. They are not synchronized across devices.
- CSV export can be opened in Excel. A shared live leaderboard across multiple booth computers requires a backend and database; this version is intentionally serverless for simple booth operation.
- The judge score is entered after the round and should be handled by the booth moderator.

---

**Industrial Engineering Scientific Association — Shahid Beheshti University**
