# FRS (rebuilt.frsim.com) recon — Beta v35, 2026-11-17

Findings that the runtime (`runtime/`) depends on. If FRS updates and auto breaks, re-check these first.

## Page / bundle
- Next.js app bundled with **Turbopack**; Three.js **r186** (`window.__THREE__ === "186"`).
- The renderer is plain Three.js (not react-three-fiber); the scene is not reachable from React state.
- **Module access:** `TURBOPACK.push([path, id, factory])` registers a module factory;
  `TURBOPACK.push([path, {otherChunks: [], runtimeModuleIds: [id]}])` runs it. The factory receives the
  Turbopack context, whose `.c` is a `Map` of the module cache. The Three module is the export object
  that has `Object3D` / `WebGLRenderer` / `Vector3` (module id was 32009, but don't rely on the id).
- **Scene access:** patch `WebGLRenderer.prototype.render` (or `Object3D.prototype.updateMatrixWorld`)
  and keep the `Scene` that contains an object named `field`.
- Uncaught errors in the page show up as an in-game "SOMETHING WENT WRONG" toast, so all runtime code is wrapped in try/catch.

## Scene coordinates
- Y is up. The field is centered at the origin. X runs along the field length (blue wall at X = -8.27, red at +8.27).
  The carpet is 16.541 × 8.069 m (Z = ±4.0347). Exact dimensions come from FRS's own field map: the SVG on the
  Singleplayer setup screen (`[aria-label^="Field map"]`) is drawn in meters with a viewBox centered on the field.
- Converting to WPILib blue-origin field coordinates: `x = X + 8.2705`, `y = 4.0347 - Z`.
- Robot node: `robot:<team>` (nested in groups, so use `matrixWorld`). Ignore copies under `shader-warmup-robot`.
- **Robot front = local −X** (`part:intake_arm` is at local x ≈ −0.44). So the front direction in world space is
  `(-m[0], -m[2])` from `matrixWorld.elements`, and field heading = `atan2(m[2], -m[0])`.
- Field elements (scene name → bounding boxes) are recorded in `shared/field.ts`.

## Input
- The game polls `navigator.getGamepads()`. A synthetic `standard`-mapping pad at index 0 shows as
  "Connected" in Settings → Controller and drives the robot. No button press is needed to select it.
- Stick deadzone is 12% (the default) and response is linear ("Fine control" off).
- Drive is **field-relative and driver-perspective**:
  - Blue: stick up (axes[1] < 0) moves +x and stick right (axes[0] > 0) moves −y.
  - Red: both are mirrored (stick up moves −x, stick right moves +y).
  - Right stick right (axes[2] > 0) turns clockwise, so heading decreases.
- Rough speed: 0.6 stick moved 2.2 m in 1 s from a standstill. Use the HUD calibration to measure exact values.
- Default controller mapping (standard gamepad indices):

| Function | Pad | Index | Keyboard |
|---|---|---|---|
| Intake | LT | 6 | Shift |
| Score | RT | 7 | Space / K |
| Outtake | LB | 4 | Q |
| Climb | Y | 3 | F |
| Robot special | RB | 5 | I |
| Intake in | X | 2 | E |
| Hood up | B | 1 | Z |

## Match flow
The phase label is a leaf `<span>` in the scoreboard. Its text goes:
`Ready` → `Starting` (3-2-1, "GO") → **`Auto`** (20 s) → `Auto scoring` → `Transition · 0:10` → `Shift N · m:ss` → `End game`.
- Auto start = the label becomes exactly `Auto`. Auto end = anything else.
- Singleplayer has exactly one `robot:<n>` in the scene. Mode detection (singleplayer / multiplayer / ranked) is described below.
- Blue default start: (4.445, 7.600) facing −y. The blue starting line is at x = 4.003. Red start is the blue start rotated 180°.
  The field is rotationally symmetric, so `mirror(x, y, θ) = (16.541 − x, 8.069 − y, θ + π)`.

## Multiplayer (added 2026-11-18)
- Robots are named `robot:<team number>` in every mode, so two players with the same robot share a name.
- **Net store**: a zustand store whose state has `status` ("off" offline, "room" in a multiplayer room),
  `ranked`, `spectating`, `room` (`players[{id, alliance}]`, `code`, `open`, `friends`), `you`.
- **Game store**: state has `screen`, `alliance`, `team`, `queuePlay`, `startMatch()`, ...
- **Network view**: an exported object with `view.robots[{id, team, alliance, pos[3], quat[4]}]`, `localId`, `predicted`.
  Our robot = `view.robots.find(r => r.id === localId)`; the runtime picks the rendered `robot:N` nearest to its `pos`.
- All three are found by shape, not module id. Ranked, events and spectating are refused; unknown states fail closed.

## Recording (added 2026-11-19)
- The recorder only reads input. Keyboard presses are tracked by `KeyboardEvent.code` using FRS's default bindings:
  ShiftLeft/ShiftRight → intake, Space/KeyK → score, KeyQ → outtake, KeyF → climb, KeyI → special,
  KeyE → intake in, KeyZ → hood up. Controller buttons go through the panel's pad mapping.
- FRS allows only one active match across tabs ("Match in another tab"), so test in a browser profile
  that isn't playing.

## Reefscape and Crescendo (added 2026-11-20)
Same stack (Next.js + Turbopack + Three r186, same module-cache trick). Differences from Rebuilt:

| | Reefscape (reefscape.frsim.com) | Crescendo (crescendo.frsim.com) |
|---|---|---|
| Field (FRS map) | 17.548 × 8.052, rotational symmetry | 16.541 × 8.211, **mirror** symmetry |
| Auto | 15 s, label `Autonomous` | 15 s, label `Auto` (countdown `Get ready`) |
| Scene | objects are **unnamed**, so no scene lookup | unnamed |
| Our pose | network view `view.robots.find(r => r.local)` → `{x, z, yaw}` (populated in singleplayer too) | exported `{position, yaw, shooterDir, ready}` object |
| Yaw | front = `(sin yaw, cos yaw)` in scene (X, Z), so field heading = yaw − π/2; side offsets: front 0, back π, right π/2, left −π/2 | same |
| Drive | field-relative, driver perspective (same as Rebuilt) | field-relative in third-person/station cameras; **robot-relative in `firstPerson`**: scene velocity = moveY·(sin e, cos e) + moveX·(−cos e, sin e), with e = yaw + offset[intake.side] |
| Stores | game store `{screen, matchId, alliance, team, ...}`; net store `{status, room, myId, ranked, event, ...}` | game store `{phase, alliance, teamNumber, cameraMode, online, ...}`; net store `{status, room, myId, watching, ...}`; no Ranked |

Default pad mappings (standard indices):
- Reefscape: Intake LT 6, Score RT 7, Climb L-stick 10, Setpoints 1–4 = A0 B1 X2 Y3, Left/Right pole LB4/RB5, Coral/algae D-down 13, Intake mode D-right 15.
- Crescendo: Intake LT 6, Shoot RT 7, Amp RB 5, Outtake LB 4, Climb L-stick 10.

FRS also contains a hidden built-in auto runner (PathPlanner-like projects with named commands for
real teams' bots), switched off by a feature flag that always returns false. It isn't used here.

## Scoring (tested in FRS, 2026-11-20)
**Reefscape** (team 2056):
- The setpoint buttons set `input.level` (1–4) while held. What a level means depends on what the robot holds (`readSetpoint`).
  Holding algae: L4 = net, L1 = processor. Otherwise, with an algae-capable intake, L2/L3 = take algae off the reef; else coral at that level.
- Pole buttons set `input.align` (−1 left / +1 right). Holding one **auto-aligns** (`startAlign`): it drives to a reef pole for coral
  (≤ 8 m away), to the reef-face algae, or to the net/processor spot. It times out after 5 s, and stick input over 0.15 cancels it.
  With algae held, the net wins whenever it's closer than the reef, so processor auto-align is rare.
- Tested: L4 + left pole + Score from the start spot → aligned to (5.35, 2.86), +5 in Teleop / +7 in Auto. L2/L3 + pole + Intake → algae.
  Algae + L4 + pole + Score → net +4. Leave in Auto +3.
- Through the runtime: a path to (6.1, 2.4) + "Score coral L4 left" scored in Auto (Blue 10 = leave + L4).

**Crescendo** (team 254: intake back, shooter front, amp back):
- Shoot (RT) auto-aims at the speaker. Past `shooter.maxRange` it passes to the wing. +5 Auto / +2 Teleop. Shooting doesn't rotate the robot.
- Amp (RB) needs `nearAmp` and `ampFacing` (the amp side within about 40° of the wall normal). +1 Teleop.
- Climb (L-stick press) only works in **Teleop** near a chain (`phase === "teleop"`). One tap goes climbing → onstage, +3.
  The trap scores automatically when a trap-capable robot finishes climbing with a note.
- The intake only grabs a note when the intake side faces it.

## Fuel (Rebuilt, FRS v50, added 2026-11-30)
Physics runs in a WebAssembly worker, so these were measured by logging the match view every frame.
- **Where to read them:** the net view's `view.fuel` holds `{count, pos: Float32Array(xyz…), prevPos, rot, radius, where: Uint8Array}`.
  `where` codes: 0 floor, 1 air, 2 in a robot, 3 in a hub, 4 in an outpost, 6 in a chute. Ball radius is about 0.075 m.
- **Hopper count:** `robots[].hopperFuel` stays 0 in v50. Count the `where === 2` balls near your robot instead.
- **Start of match:** 448 balls on the floor in a fixed layout that is symmetric under 180° rotation.
  Each depot holds 24 (4 × 6), the neutral zone 400 (12 columns, 0.152 m apart), and each outpost 24. Every robot preloads 8.
- **Rolling:** a near-constant slowdown of about 0.26 m/s². An outtaked ball at 2.0 m/s rolled 6 m to the wall and arrived at about 1.1 m/s.
  Walls stop balls almost dead.
- **Shooting:**
  - About 0.8 s of spin-up, then the robot fires at its roster `shooter.fireRate` (32/s for 2910).
  - Shots scored from 2.1–4.9 m away inside your own alliance zone; at 1.4 m the robot didn't fire.
  - Launch is about 6 m/s at roughly 69°, with about 0.95 s of flight.
  - Balls spend 1.1–1.6 s in the hub, then drop out its far side (blue x = 5.242, height 0.84) at 0.9–1.35 m/s.
- **Passing:** from the neutral zone (robot at 6.3, 0.9) a shot becomes a pass. Balls landed around (2.2, 3.3) about 1–1.5 s later and then scattered.
- **Robot roster** (`ALL_TEAMS`): `hopper.capacity`, `intake.mouthHalf`, `intake.rate`, `intake.outtakeSpeed` (3) and `shooter.fireRate`.
  The intake on 2910 faces the direction you drive with W while on blue.
- **Pushing balls:** driving 2910 through the neutral-zone pile at about 4 m/s moved 121 balls by more than 0.3 m (median 3 m, farthest 9.5 m).
  The sim's bumpers carry balls at robot speed, with ball-to-ball bounce set to 0.2 to match.
- **Intake:** a pass through the pile front first picked up 23 balls at full speed and 18–24 when slow, out of roughly 48 in its path.
  The sim catches about 45% of the balls that reach the mouth and knocks the rest aside.
- **Hopper expansion** (measured on all 24 robots from their 3D models, Nov 30 2026):
  - The roster's `hopper.slide` names the sliding part (`part:<name>` in the robot model) and its `travel`; the measured slide matched `travel` on every robot.
  - On a match (re)start the part starts moving 0.07–0.4 s in and is fully out 0.2–0.4 s later.
  - 9785 and 6329 stay in until the intake first runs, then stay out. 5000's `deploy` slide is 2 mm (no expansion).
  - How far the robot then sticks out past its own bumper, in m:
    118 0.266, 254 0.230 (also 25401), 971 0.246, 1114 0.216, 1323 0.232, 1360 0.252, 1678 0.257, 1690 0.219, 1706 0.256,
    1833 0.227, 2056 0.202, 2481 0.522, 2910 0.245, 4414 0.205, 4946 0.253, 5460 0.290, 6329 0.248, 7558 0.204, 7769 0.216,
    9496 0.292, 9785 0.267, 60026 (shown as 9999) 0.236.
  - Selecting a robot from code: the game store with `setTeam`, `startMatch`, `restartMatch` and `quitToTitle`. Setting the team changes the player's saved pick, so set it back afterwards.
- **New robots in v50:** 118 Artemis, 5460 HELIOS, 9496 Matterhorn, and 25401 (254 Overload without the net, 50-ball hopper). 1323's robot is now "ETR 22".
- **Drive speed** (measured on all 24 robots with a full virtual stick from a standstill, Nov 30 2026):
  - Top speed matches the roster's `drive.feel.maxSpeed` (2910 5.12, 1690 4.42, 4414 4.32, 1360 4.96 m/s), and turn rate matches `feel.turnRate × 0.45` (2910 5.04, 4414 4.72, 9496 4.24 rad/s).
  - Acceleration does not match `feel.accel` (8–12). Every robot reaches top speed in about 0.9–1 s; a constant-acceleration fit gives 5.8–8.2 m/s² (most 6–7). Braking from full speed takes about 0.85 s (about 6 m/s²).
  - The keyboard gives the same curve as a controller.
  - Driving +x from the blue start goes under the trench: 1114, 2481, 4946, 6329, 9785 and 60026 are too tall and stop after about 0.6 m. Their acceleration came from a diagonal run across the alliance zone instead.
- **Hidden robots:** the robot module exports `ALL_TEAMS` (24), `TEAMS` (the 23 in the menu), `LIVE_ROSTER` (23) and `RANKED_ROSTER` (15).
  - `TEAMS` is `ALL_TEAMS` filtered to a hard-coded list of 23 numbers, plus numbers in the `REBUILT_SHOW` env setting or the `isDevRobot` list, and those extras only on development hosts (`dev.*`, localhost, LAN addresses, `*.local`). Both extra lists are empty on the live site.
  - The only hidden robot now is 25401, shown as "254 no net": 254 with a smoked solid top instead of the net, a 50-ball hopper (72 with the net, which lets balls pile to 0.74 m), and different skins. Everything else matches 254.
  - A separate list for a `hopper` test branch has 20 robots (no 118, 9496, 5460).
  - Starting one: the game store's `setTeam(25401)` then `startMatch()` from the title screen works in Singleplayer; `restartMatch` keeps it. `setTeam` changes the saved pick, so the panel puts the old pick back when the match ends.

## Match worker and robot tweaks (Rebuilt, FRS v52, added 2026-12-02)
- The match runs in a Web Worker named `rebuilt-sim`, made by FRS's turbopack worker bootstrap (`turbopack-worker-*.js#params=[chunks, suffix, basePath, …]`). FRS creates it once when the Rebuilt menu loads and never replaces it.
- The worker has its own copy of the roster (`ALL_TEAMS`). It builds the robot from it when a match is set up: `shooter.fireRate`, `hopper.capacity`, `intake.rate` and `drive.feel.{maxSpeed, turnRate}` are read then. Changing the page's roster does nothing.
- Messages from the page use `t`. Singleplayer sends `prepare` (on the Singleplayer screen, again on changes) and `create` (match start and R). Online matches send `predict`, replays `rollback`. `event: "event"` is set on normal Singleplayer matches; it is not a tournament flag.
- **Robot tweaks** (`runtime/tweaks.ts`): on the next `prepare`/`create`, the panel starts a copy of the same worker from a `blob:` URL with a listener in front, and sends FRS's messages to it instead. The copy must resolve fetches against the FRS origin, or the game engine (`frs_match.wasm`) fails to load. Before each `prepare`/`create` it gets `{t: "frsAutoPatch"}` with the tweaks (empty outside Singleplayer) and edits its roster. If the roster module isn't loaded yet, it loads it through the turbopack context (`ctx.M` factories, `ctx.r`).
- Measured on 2910: shooting 2/s instead of 32 emptied 8 balls in about 4 s instead of about 1 s. Top speed 2 m/s gave 2.07 m/s instead of 4.69 m/s at full stick.
- **Raising the shooting rate** (2910, full hopper of 44–55 balls, fired from about (-6.5, -1.4) in sim coordinates during Auto/transition, Dec 2 2026). The rate is measured between 80% and 20% of the load:

  | Setting | Fired (balls/s) |
  |---|---|
  | 32 (FRS) | 29.9 |
  | 48 | 41.2 |
  | 64 | 42.7 |
  | 128 | 39.8 |
  | 200 | 41.3 |

  - Raising the setting helps up to about 40–43 balls/s. Above that, the robot can't feed balls to the shooter any faster.
  - The first shot still comes about 0.8–1.0 s after pressing shoot (spin-up).
  - The panel's limit is 200.
  - At the FRS setting of 32 in Shift 1, with our hub inactive, the same load came out at only about 7–10 balls/s.
- **Why it caps:** the shooter only fires balls that have reached the top of the feeder (`fire()` in the sim). The feeder hands balls up at `feed.rate` per second, which is 40 for 2910 and is the ceiling measured above. Raising `feed.rate` alone did not help (user test). Balls also glide from the hopper to the feeder and up to the shooter at `feed.glide` (4 m/s), and the hopper floor pushes them at up to `feed.floorSpeed` (4 m/s, accel `floorAccel`). Robot tweaks now scale `feed.rate`, `glide`, `floorSpeed` and `floorAccel` by the same factor as a raised shooting rate. The user reported that as better but still short. Each shot also drains the flywheel (`drain(energy / energyEfficiency)`), and FRS only fires above `shooter.minOmega`, so tweaks now scale `shooter.motors.count` by the factor too. Roster objects can be shared between robots (e.g. default drive feel), so originals are kept per object. Not yet measured in a match. Other caps: at most `2` shots of budget per step (`fireBudget` ≤ 2), the feeder budget ≤ 4, and each tower place holds one ball per lane (2910: 4 lanes × 2 places).
- **v39 measured** (2910, full hopper, Auto, Dec 3 2026):

  | Test | Fired | Scored |
  |---|---|---|
  | FRS 32 | 31.2/s | all |
  | 128 (feeder, floor and motors ×4) | 49.6/s | 45 of 50 |
  | 128 + `feed.glide` 64 | 48.2/s | 41 of 52 |
  | 128 + `feed.floorSpeed` 40 / `floorAccel` 400 | 44.2/s | 40 of 54 |
  | 128 + `feed.rate` 1000 | 45.9/s | 42 of 45 |

  - The flywheel stayed at about 1,470–1,510 rpm in every run, so motor power is not the limit.
  - The cap fits the feeder's layout. Balls move up one place per update in each lane, so each lane passes about 12/s, and 2910 has 4 lanes.
  - Robot tweaks now also add lanes: the original count × the factor, up to 24, spread evenly across the same width (`feed.lanes`). Not yet measured in a match.
- **v40 (16 lanes at 128), user test:** only about 30 of a full 2910 hopper scored, so accuracy dropped.
- **Shots pass through balls (v41):**
  - Ball collisions use Rapier groups. Field balls use `looseGroups = u("FUEL")`, balls in robots use `carriedGroups`, and slipping balls use `slipGroups`.
  - The shooter calls `fuel.launch(ball, …)`.
  - The ball class is private, but the match class is exported (static `create`, prototype `classify`) and holds `match.fuel`. So the copy wraps `create` and patches the ball class's `launch` and `applyAir` (run before every physics substep).
  - A launched ball drops `FUEL` from its collision filter. It gets its groups back when it is coming down below 1.2 m, is caught or held, or after 3 s.
  - Checked with a fake match class. Not yet measured in FRS.
- **Every shot goes in (v42; replaces "shots pass through balls"):**
  - Only two callers use `fuel.launch`: the shooter (`squash` > 0, `recover` = squeeze.recover) and the hub letting balls out (`0, [0,1,0], 0`).
  - The hub (`match.hubs[alliance]`, class with `cx`/`cz`) catches any ball within ±0.6 m of its centre, between its throat height and capture height.
  - Each shot gets a target 2.4 m above the hub centre. Before every substep (`applyAir`) its velocity is set to the ballistic one that reaches the target in the time left (gravity from `pw.world.gravity`). Within 0.1 m of the target it drops straight down.
  - Checked against a simulated ball with drag: hits from 3 m, from across the field and from right beside the hub. Not yet measured in FRS.
- **Panel updates while FRS stays open (v43):**
  - The worker copy is made once per page load, from the panel build loaded at that time. Clicking the bookmark again for a newer build used to leave the old copy (and its old tweak code) running. That's why v42's "every shot goes in" did nothing for the user.
  - Now the hook records `sim` and `version`. A newer build re-routes FRS's next `prepare`/`create` to its own copy and stops the old one, never mid-match.
  - Copies made by v35–v42 didn't record `sim`, so the panel asks for one page reload.
  - Covered by `runtime/tweaks.upgrade.test.ts`.
- **Every shot scores, 1.5 s later (v44; replaces the steering in v42/v43):**
  - Each hub (`match.hubs.blue/red`) runs `step(t)` with the match time.
  - Balls get in through `takeIn(ball, t, x, y, z)`. It holds the ball, picks a lane from `z`, and refuses when that lane's pile is full. `count()` then records the crossing that scores, and the ball is let out later.
  - The copy notes each shooter `launch` with the match time. Our hub's `step` calls `takeIn` once 1.5 s have passed, unless the ball is already held (it went in) or carried. If the hub is full, it retries each step for up to 5 s.
  - Checked with a fake match; not yet in FRS.
- **Fix (v47):**
  - FRS builds matches ahead of time (`prepare` is sent several times), so the match you play isn't the last one created.
  - v44 only scored for the last-created match, so nothing counted (user report: neutral zone, active hub, "every shot scores" listed).
  - Pending shots and the match time now live on each match's own `fuel`.
  - Scoring doesn't depend on where the shot came from: `board.crossing(hub, t, firstInactive, …)` gives points by phase.
- **Why v42–v47 did nothing, and the fix (v48, tested in FRS Dec 3 2026):**
  - Singleplayer matches run on FRS's compiled engine (`engine: "wasm"`, `fs_*` exports of `frs_match.wasm`). The JS only builds each robot's config for it (`iJ(team, …)`), which is why the number tweaks work.
  - The compiled engine has no calls to move balls or add points.
  - The worker picks the engine with `"wasm" === engine ? compiled : TypeScript (Rapier, \`MatchSim\`)`. So with "every shot scores" on, the copy changes `engine` to `"ts"` on `prepare`/`create`.
  - `MatchSim.create` is async, so the copy patches the match after the promise resolves.
  - The TypeScript engine loads an extra chunk with `importScripts("/_next/…")`, so the copy resolves `importScripts` against FRS's site too.
  - Measured with 2910, 8 preloaded balls, Auto:
    - Neutral zone: 8 of 8 shots handed to the hub at 1.5 s, and the score went 0 → 10 within about 3.5 s.
    - Alliance zone: 7 went in by themselves, 1 handed over.
    - Without the option, neutral-zone shots scored 1.
  - The copy answers `{t: "frsAutoDebug"}` with counters (matches, shots, queued, handed over, went in, hub full).
- **Fix (v49):** "every shot scores" was switched on if any robot had it saved. The user had it on for 4414, so unticking 2910 didn't turn it off. It now follows only the robot in the match (`team` from `prepare`/`create`).

## More balls (v50)

- FRS's Singleplayer match options are fixed: `preload: 8` and no `fuelCount`, so the match has 504 FUEL. FRS's rooms already pass `fuelCount` and `rules.preload` ("half"/"full" means up to hopper capacity plus feeder places).
- `MatchSim` (TypeScript engine) handles `fuelCount` above 504 with `stageRectangle`, which lays the extra FUEL on free carpet spots. It throws "the carpet has room for N of M more FUEL" when they don't fit. Below 504, the depot and chute counts scale down.
- A preload above `maxPreload` (8) is only allowed when `rules.preload` is "half" or "full". Setting `rules` also switches on rule checks (`opts.rules && !opts.rules.fouls`), so the copy sends FRS's default match rules (module 46212) with `preload: "full"`.
- The copy wraps `MatchSim.create` and edits the options (only for the local robot of the team being set up, and only when `solo`). It runs the match on the TypeScript engine, the same way as Every shot scores.
- Frames carry their own `fuelCount`, so the page renders whatever count the worker uses.
- v51: `frs_match.wasm` says "more FUEL than the real 504 (a room's rectangle on the carpet) is not ported", but it parses `rules` (`half`/`full` preload) and `fuelCount`. So preload changes and counts of 504 or fewer stay on the compiled engine: the copy wraps the engine class's `create(options)` (export `w` of module 4783, which has `matchData()`). If the engine refuses the edited options, the copy starts FRS's normal match and reports the error in the panel. Only counts above 504, or Every shot scores, switch to the TypeScript engine.

## Shoot on the move (v52)

- A robot's `brain.maxShotSpeed` (m/s, `generic` brains only) limits shooting on the move. Above it, the brain scales the driver's translation down to `max(0.35, maxShotSpeed / speed)` and holds the shot. `maxPassSpeed` does the same for passes. The roster often writes it as a fraction of top speed, e.g. `.45*4.39`. The robot picker lists "Shoots on the move" when it is 1 m/s or more.
- The panel shows it as a percent of `drive.feel.maxSpeed` (0–100). The copy sets `maxShotSpeed = (tweaked top speed) × percent`. It's a roster number, so it stays on the compiled engine.
- 2910's brain is `kind: "reblitz"` (its own state machine: SCORING_ON_THE_MOVE etc.), not `generic`, so it has no `maxShotSpeed`. Its limit is the module constant `scoreTranslationScalar: 1` (full speed). It isn't in the team JSON and the string isn't in `frs_match.wasm` (compiled in). While scoring it waits for hood, flywheel, range, heading within 4° and a tag latch, never for speed. The panel shows the slider locked at 100% for it.

## Accuracy on the move (v54)

- The shooter launches with `N = to(chassis, R) + F·E`: the chassis's velocity at the release point R (linear plus angular × r) plus the shooter's push. `fuel.release(t, R)` sets `fuel.pos` just before `fuel.launch(t, N, …)`.
- Generic brains lead the aim by `h · v · tof`, where `h = clamp((n−0.1)/0.15, 0, 1) · min(1, maxShotSpeed/n)`. Reblitz (2910) doesn't lead.
- `moveAim` (0–1) subtracts `moveAim · (1 − h) · v_release` (horizontal x/z) from the shot's velocity in the copy's `fuel.launch` wrapper. It only does this for shots (squash or recover ≠ 0), from the nearest robot (within 2.5 m) when that robot is the match's team. Scatter is kept. TypeScript engine only (the `MatchSim` is stored on `fuel.__frsMatch`).

