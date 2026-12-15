# Crew HQ numbers

Measured on Jason's MacBook Pro (Apple silicon, Electron 45.3.1, plugged in), 2026-12-14. Method:
`app.getAppMetrics()` sampled every second for 60 s after a 5 s settle, renderer process only unless noted.

## Step 0: desktop trial (throwaway page, not merged)

200 Crew Members on 8 floors, one overlay plane, Web Animations API, style B (each cube's picture as the
body, drawn arms and legs). Owner's choice of style: B, no new art (2026-12-14).

| Case | Renderer CPU avg | Renderer CPU peak | GPU process CPU avg | Renderer memory |
| --- | --- | --- | --- | --- |
| At rest (nobody moving) | 0.02% | 0.63% | 0% | 113 MB |
| 10 moving at once, elevator in use | 1.6% | 2.07% | 1.13% | 144 MB |

Pass: at rest under 1%. Running animations at rest: 0 (every motion ends and is cancelled).

## Step 1: 3D Crew Campus baseline

Measured 2026-12-14 on Jason's MacBook Pro (Apple M4 Pro, macOS 15.6.1), Electron 45.3.1, dev build
(`RERUN_DESKTOP_CHANNEL=dev pnpm --filter rerun-desktop build`), with
`node apps/desktop-app/scripts/crew-hq-measure.mjs --view 3d`: the fake hub's 30-member fixture
(`crew30`, 30 Crew Members in 8 Boxes; no real hub or account), Crew Campus open beside the chat in a
1280 px window, kept in front (60 of 60 samples), 10 s settle, then `app.getAppMetrics()` every 5 s, 60
samples. **On battery for all 60 samples** (the Mac was not plugged in), so the town drew at its battery
rate (15 fps, `motion.ts`); plugged in it draws at 30 fps and its CPU would be higher.

| Process | CPU avg | CPU peak | Memory avg | Memory peak |
| --- | --- | --- | --- | --- |
| Crew Campus renderer | 1.47% | 1.61% | 172.5 MB | 185.3 MB |
| GPU | 1.10% | 1.19% | 96.5 MB | 96.6 MB |
| Hub page renderer | 0.00% | 0.02% | 95.2 MB | 95.3 MB |
| Main | 0.01% | 0.15% | 436.6 MB | 490.5 MB |
| Network service | 0.00% | 0.02% | 42.3 MB | 42.4 MB |

Built renderer (`out/renderer`): 6.43 MB. Memory is the working set; CPU is the percent of one core.
