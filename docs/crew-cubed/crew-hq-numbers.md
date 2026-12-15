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
`node apps/desktop-app/scripts/crew-hq-measure.mjs --view 3d` (the `3d` view was removed with the 3D town in step 4; this command no longer runs): the fake hub's 30-member fixture
(`crew30`, 30 Crew Members in 8 Boxes; no real hub or account), Crew Campus open beside the chat in a
1280 px window, kept in front (60 of 60 samples), 10 s settle, then `app.getAppMetrics()` every 5 s, 60
samples. **On battery for all 60 samples** (the Mac was not plugged in), so the town drew at its battery
rate (15 fps, the 3D town's `motion.ts`, deleted in step 4); plugged in it draws at 30 fps and its CPU would be higher.

| Process | CPU avg | CPU peak | Memory avg | Memory peak |
| --- | --- | --- | --- | --- |
| Crew Campus renderer | 1.47% | 1.61% | 172.5 MB | 185.3 MB |
| GPU | 1.10% | 1.19% | 96.5 MB | 96.6 MB |
| Hub page renderer | 0.00% | 0.02% | 95.2 MB | 95.3 MB |
| Main | 0.01% | 0.15% | 436.6 MB | 490.5 MB |
| Network service | 0.00% | 0.02% | 42.3 MB | 42.4 MB |

Built renderer (`out/renderer`): 6.43 MB. Memory is the working set; CPU is the percent of one core.

## Step 2: Crew HQ building, still

Measured 2026-12-14 on the same MacBook Pro, Electron 45.3.1, dev build, with
`node apps/desktop-app/scripts/crew-hq-measure.mjs --view hq-still`: the `crew30` fixture (30 Crew Members
in 8 Depts., fake hub only), Crew HQ beside the chat in a 1280 px window, 10 s settle, then
`app.getAppMetrics()` every 5 s, 60 samples. Nothing moves in step 2 (no scenes yet), so this is the
still building; `hq-idle` and `hq-full` are in step 3 below. **On battery for all 60 samples** (not plugged
in). The window was in front for 43 of 60 samples (brought back each time it was not).

| Process | CPU avg | CPU peak | Memory avg | Memory peak |
| --- | --- | --- | --- | --- |
| Crew HQ renderer | 0.03% | 0.31% | 163.9 MB | 176.4 MB |
| GPU | 0.01% | 0.13% | 100.3 MB | 100.6 MB |
| Hub page renderer | 0.00% | 0.03% | 96.0 MB | 96.3 MB |
| Main | 0.11% | 0.72% | 436.4 MB | 489.9 MB |
| Network service | 0.00% | 0.02% | 42.2 MB | 42.2 MB |

Against the 3D baseline (step 1, also on battery): renderer CPU 1.47% to 0.03%, GPU process 1.10% to
0.01%, renderer memory 172.5 MB to 163.9 MB. Built renderer (`out/renderer`): 5.78 MB, three.js still
in it until step 4 removes the 3D code (6.43 MB in step 1).

## Step 3a: Crew HQ in motion

Measured 2026-12-14 on the same MacBook Pro, Electron 45.3.1, dev build, with
`node apps/desktop-app/scripts/crew-hq-measure.mjs --view hq-idle --minutes 3` and `--view hq-full --minutes 3`:
`crew30`, Crew HQ beside the chat in a 1280 px window, 10 s settle, then 36 samples every 5 s (3 minutes,
not 5). **On battery for all samples of both runs** (`pmset -g batt`: "Battery Power", discharging), so
the cap was 5. `hq-idle` is the fixture as served (a third of the Crew idle), ambient scenes when the
director picks them; `hq-full` is `?hqdemo=full` with three quarters of the Crew and Chief idle. In front
for 22/36 (idle) and 35/36 (full) samples.

| View | Process | CPU avg | CPU peak | Memory avg | Memory peak | Movers avg / peak |
| --- | --- | --- | --- | --- | --- | --- |
| hq-idle | Crew HQ renderer | 0.61% | 1.19% | 170.7 MB | 181.7 MB | 1.8 / 4 |
| hq-idle | GPU | 0.82% | 1.89% | 109.1 MB | 125.4 MB | |
| hq-full | Crew HQ renderer | 1.11% | 1.54% | 191.2 MB | 206.5 MB | 5.0 / 5 |
| hq-full | GPU | 1.42% | 2.84% | 109.5 MB | 113.1 MB | |

Built renderer: 5.82 MB.

Against the pass marks: idle renderer CPU 0.61%, under 1% (pass). Full-cap renderer CPU 1.11%, under
the 3D town's 1.47% (pass). **Full-cap renderer memory 191.2 MB is above the 3D town's 172.5 MB (fail)**,
so by the design these numbers go to Jason before step 4. The cap was 5 (battery); at 10, plugged in, the
cost is higher still and has not been measured.

## Step 3b: the rest of the scenes

Measured 2026-12-15, same machine and script, 3 minutes each. **Plugged in for all samples of both runs**
(`pmset -g batt`: "AC Power", charging), so the cap was 10, not 5 as in step 3a. Two cuts since 3a: faces
use the 128 px picture tile instead of the full picture, and floors use `content-visibility: auto`. The
window was not in front for any sample of either run (0/36), so the renderer may have been throttled.

| View | Process | CPU avg | CPU peak | Memory avg | Memory peak | Movers avg / peak |
| --- | --- | --- | --- | --- | --- | --- |
| hq-idle | Crew HQ renderer | 0.00% | 0.04% | 152.5 MB | 156.3 MB | 0.0 / 0 |
| hq-idle | GPU | 0.00% | 0.01% | 100.5 MB | 100.6 MB | |
| hq-full | Crew HQ renderer | 1.34% | 1.79% | 194.8 MB | 207.3 MB | 7.1 / 9 |
| hq-full | GPU | 1.89% | 2.75% | 113.9 MB | 117.3 MB | |

Built renderer: 6.28 MB.

Against 3a: idle renderer memory 170.7 MB to 152.5 MB, below the 3D town's 172.5 MB, but no scene ran in
the idle sample, so this run says little about idle CPU. Full renderer memory 191.2 MB (cap 5, 5.0 movers)
to 194.8 MB (cap 10, 7.1 movers): more movers for about the same memory, but **still above the 3D town's
172.5 MB (fail)**. Full renderer CPU 1.34% is just under the 3D town's 1.47% (pass). Swapping the bubble's
`drop-shadow` filter for a `box-shadow` was tried and measured (198.4 MB, no gain), then undone. A battery
run at cap 5 has not been done for 3b.

## Step 4: 3D removed

Measured 2026-12-15, same machine and script, `hq-still`, 3 minutes each, before and after the deletion.
Plugged in, window not in front, for all 36 samples of both runs.

| | Crew HQ renderer memory avg / peak | GPU memory avg | Main memory avg | Built renderer |
| --- | --- | --- | --- | --- |
| Before (3b, 3D code still in the tree) | 164.3 MB / 168.7 MB | 100.4 MB | 406.6 MB | 6,584,753 bytes (6.28 MB) |
| After | 164.0 MB / 168.5 MB | 104.2 MB | 404.1 MB | 6,583,937 bytes (6.28 MB) |

CPU stayed at about 0% in both. The 26 deleted files held 876,378 bytes of source, but the built renderer
shrinks by under 1 kB: since step 2 unmounted the 3D view, the bundler had already left three.js out of
the build. Runtime memory does not change either, for the same reason. The gain of step 4 is the code,
tests and licence no longer kept, not bytes shipped.
