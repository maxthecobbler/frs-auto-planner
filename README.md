# FRS Auto Planner

Draw autonomous routines for all three FRS games, **2026 Rebuilt**, **2025 Reefscape** and **2024 Crescendo** (frsim.com), and have them actually drive your robot in Auto.

Pick the game with the switcher in the planner's top bar. Each game has its own field, Auto length (Rebuilt 20 s, Reefscape and Crescendo 15 s), and buttons (Reefscape's L1–L4 setpoints and poles, Crescendo's amp, and so on, under **Press button**). One bookmark works on every game's site, and the panel shows the autos for the game you're on.

- **Planner app** (`app/`): draw a path on the field, set robot headings, and drop action items on the path: intake on/off, intake for N s, shoot, climb, any button, and wait. A timeline shows when everything happens and warns if the routine runs past the 20 s auto period.
- **In-game runtime** (`runtime/`): loaded into the FRS tab by a bookmarklet. It reads the robot's position from the game and follows the path closed-loop. It drives through a virtual gamepad (the same input a real controller gives) and presses the mechanism buttons at the right moments.

Runs in **Singleplayer** and regular **Multiplayer** rooms (allowed by the FRS devs). It is disabled in **Ranked**, events/tournaments, and while spectating. The panel shows which mode it detected and which robot is yours; if it can't tell, it stays off.

## Open the planner

**Online:** https://maxthecobbler.github.io/frs-auto-planner/ (updates automatically on every push to `main`).

**Locally:**

```bash
npm install
npm run dev        # builds the runtime, then serves the app at http://localhost:5173
```

## Use it in FRS

1. In the app, click **Send to FRS** and drag the **⚡ FRS Auto** button to your bookmarks bar.
2. Open rebuilt.frsim.com, start a **Singleplayer** match or join a **Multiplayer** room, and click the bookmark. The FRS AUTO panel appears.
3. The panel automatically uses the speed and turn rate of the robot you are driving. To measure them manually, uncheck **Use current robot’s drive calibration** under **Setup & calibration**, move to open space, and click **Calibrate**.
4. Pick your routine and click **Arm for Auto** before the match starts. The routine runs when Auto begins and the panel re-arms itself for the next match. In Singleplayer you can press **R** to restart and run it again.
1. In the planner, click **Send to FRS** and drag the **⚡ FRS Auto** button to your bookmarks bar. **You only do this once.** The bookmark is a tiny loader that fetches the newest version from the website every time you click it.
2. Open the game (rebuilt.frsim.com, reefscape.frsim.com or crescendo.frsim.com), start a **Singleplayer** match or join a **Multiplayer** room, and click the bookmark. The FRS AUTO panel appears.
3. Click **↻ Sync** in the panel to pull your latest autos from the planner website. A small window opens for a moment and closes itself; if the browser blocks it, allow pop-ups for frsim.com. Sync again after you edit an auto.
4. The first time in each game: open **Setup & calibration**, drive to open space, and click **Calibrate**.
5. Pick your routine and click **Arm for Auto** before the match starts. The routine runs when Auto begins and the panel re-arms itself for the next match. In Singleplayer you can press **R** to restart and run it again.

No internet? Send to FRS also has an **offline bookmark** with the panel and your autos built in. When the website is reachable it still loads the newest panel (with its built-in autos); the built-in panel is only used offline. **Load routine** (paste JSON) and **Copy console script** still work too.

Taking over: press any key (Esc works) or touch a real controller, and the runtime lets go instantly.

**Is the panel up to date?** The panel shows its version next to its title (like `v33`), and the planner's Send to FRS window shows the newest one. If they differ, click the bookmark again.

### Hidden robots (Rebuilt)

FRS's code has robots its menu doesn't offer yet, like **254 no net** (Overload with a solid top instead of the net, and a 50-ball hopper). FRS only lists them on its own development sites. The panel's **Hidden robots** section lists them and **Play** starts a Singleplayer match with one. Press R to restart as usual; your normal robot comes back when you leave the match. They're unreleased, so FRS may change or remove them, and the button is off in Multiplayer, Ranked and online rooms.

### Robot tweaks (Rebuilt, Singleplayer)

The panel's **Robot tweaks** section changes your robot's numbers in your own Singleplayer matches: **shooting (balls/s)**, **hopper (balls)**, **intake (balls/s)**, **top speed** and **turn rate**. The **Shoot on the move** slider sets how fast you can drive while shooting, as a percent of top speed. Drive faster than that and FRS's driver assist slows you down and holds fire. **Accuracy on the move** sets how well shots taken while driving go where you aimed. At 0% (FRS) the ball carries the robot's motion, minus whatever the robot's aim leads for (2910's doesn't lead). At 100% it flies like a shot taken standing still from the same spot. It runs the match on FRS's slower TypeScript engine. They're saved per robot. Changes apply when a match starts or restarts, so press R after changing one. Tick **Every shot scores** to count every ball you shoot in your alliance's hub 1.5 s after it leaves the shooter, wherever it lands (the ball is then let out of the hub like any scored ball). FRS's compiled engine can't be reached from the panel, so with this on, Singleplayer runs on FRS's TypeScript engine, which can feel slightly different. **Balls on field** (FRS: 504) and **Balls preloaded** (FRS: 8) add more balls; a preload above 8 fills the hopper as far as it goes. Both run at normal speed up to 504 balls on the field. FRS's compiled engine can't hold more than 504, so above that the extra balls are laid out on the carpet and the match runs on the slower TypeScript engine. **Reset to FRS** puts the robot's real numbers back. Multiplayer, Ranked and replays always use FRS's own numbers. Autos you run use the tweaked top speed and turn rate, so they still follow the planned path. Raising the shooting rate also speeds up the robot's feeder, hopper floor and shooter motors and adds feeder lanes by the same amount, since they cap shooting otherwise (about 40 balls/s on 2910).

## Alliance partners

Make an auto for each partner robot (**New auto**, pick its robot), then open your own auto and choose them under **Alliance partners**. Their paths show dashed in blue and pink, their robots play along on the timeline, and each one waits where its auto ends. A red **!** on the field marks each spot where two robots would touch at the same moment, using each robot's size and its expanded hopper. Click a line in the panel to jump to that moment. Partners only matter in the planner; the bookmark runs just your own auto.

## Scoring actions per game

Each game's palette has the ways that game actually scores (worked out by testing in FRS):

| Game | Action | What it does |
|---|---|---|
| All | **Shoot / Score**, **Intake on/off/for**, **Climb**, **Wait**, **Press button** | Generic buttons. Shoot can be done on the move. |
| Reefscape | **Score coral** (L1–L4, left/right pole) | Holds the level + pole button. FRS **auto-aligns** to the nearest reef pole, then the action scores. Place it near your reef. |
| Reefscape | **Take reef algae** (L2/L3, pole) | Auto-aligns to the algae on the nearest reef face and runs the intake. |
| Reefscape | **Algae → net** | With algae held, auto-aligns to the barge and scores in the net. |
| Reefscape | **Algae → processor** | With algae held, holds L1 and scores. FRS's auto-align always prefers the net, so end your path at the processor facing it. |
| Crescendo | **Shoot (speaker)** | FRS aims the shot. Out of range, it passes toward your wing instead. |
| Crescendo | **Score amp** | End your path at the amp with the robot's amp side facing the wall (within about 40°). |

While FRS auto-aligns, FRS Auto lets go of the sticks (any stick input would cancel the align); the timeline shows these as striped **align** blocks. In Crescendo you can only climb in Teleop, and the trap is scored automatically by climbing with a note, so neither works in Auto.

## Ball simulation (Rebuilt)

With **Balls** ticked under the field, the planner simulates every ball while you scrub or play the
timeline. It covers the starting layout, the 8 preloaded balls, pickups, shots into the hub, balls
dropping out of the hub, passes from the neutral zone, outtakes, and balls your bumpers push.
The timeline shows how many balls you're holding and how many have scored. The numbers were
measured in FRS, so treat the result as a close estimate, not an exact replay.

Under **Robot & speed limits**, set your robot's **Shooting (balls/s)**, **Hopper (balls)** and
**Intake (balls/s)**. They start at FRS's own numbers for the picked robot and are saved per robot,
so every auto that uses that robot picks them up. A Shoot step tells you how long it needs to empty
the hopper at that rate.

**Hopper expands (m)** is how far the robot's intake side sticks out past its front bumper once its
hopper slides out. The field draws the robot that much longer at the front. Most robots slide out in the first 0.4 s
of the match; 9785 and 6329 wait until the intake first runs, and 5000 doesn't expand. The numbers
were measured on each robot in FRS.

In FRS, the panel's minimap shows the live balls.

## Record an auto in FRS

Instead of drawing a routine, you can drive it yourself and import the recording:

1. In the FRS AUTO panel, open **Record a drive**.
2. Click **⏺ Record next Auto**, then press **R** to restart the match (or click **⏺ Now** to start right away and **⏹ Stop** when done).
3. Drive your auto normally. The panel records your path, where you stop, and every mechanism button you use (intake, shoot, climb, outtake, …). The minimap shows the recorded path in red.
4. When Auto ends, click **Download .json** (or **Copy JSON**), then in the planner click **Import** and choose the file (or paste). **Add to my autos** saves it straight into the panel so you can replay it immediately.

How it's converted: the path is simplified to a few waypoints with your headings. Places where you stopped become waypoints, and the corners stay sharp. Holding intake while driving becomes Intake on/off. Shooting or climbing while stopped becomes a stop action with the same duration. Shooting while moving becomes a moving Shoot at the speed you drove. Leftover standing time becomes a Wait. Speed limits are set from how fast you actually drove.

Keyboard presses are read using FRS's default keys (Shift intake, Space/K score, Q outtake, F climb, I special, E intake-in, Z hood). If you rebound keys in FRS, record with a controller, or update `KEY_BINDINGS` in `runtime/recorder.ts`.

## Editing controls

| | |
|---|---|
| `P` Draw path | Click empty field to add a point. Click on the path to insert one. |
| `V` Select | Drag points, the square curve handles, the blue heading knob, or action markers. Hold Shift to snap. |
| `1`–`7` | Action tools. Click the path or a waypoint to place an action. |
| Right-click / Delete | Remove a point or action. |
| `Space` | Play the preview. |
| `⌘Z` / `⇧⌘Z` | Undo / redo. |

Square action markers stop the robot while they run. Round ones happen while driving.

**Shooting on the move:** select a Shoot action and uncheck *Stop the robot while doing this*. The robot automatically slows to a percentage of the routine's max speed for the whole time it shoots (default 50%, adjustable with the slider). The slowed stretch shows as a thick orange band on the path and a striped "slow" block on the timeline.

Coordinates are WPILib-style, in meters, with the origin at the blue wall. Heading 0° faces the red wall. The robot's *front* is its intake side. Routines drawn on one alliance are moved to the other automatically when you play it. Rebuilt and Reefscape are rotated 180°, and Crescendo is mirrored left-to-right, matching each field.

Crescendo's **first-person** camera drives robot-relative. FRS Auto detects the camera mode and converts automatically.

## Notes

- Robots speed up along the curve measured in FRS: hard off the line (about 1.5× the robot's acceleration setting), easing off near top speed. Braking uses the acceleration setting.
- The routine follows the path by time. If the robot falls behind at a stop or at the end of the path, the clock waits up to 1 s for it to catch up.
- Button mapping defaults to FRS's controller layout. If you rebind controls in FRS, change the pad numbers under *Setup & calibration*.
- Recon details (scene coordinates, input mapping, match phases) are in `docs/recon.md`. If an FRS update breaks auto, start there. Robot front axis was verified on 2910's robot. If another robot's front looks backwards, change **Robot front axis** in the panel.

## Development

```bash
npm test             # path / trajectory / schedule / stick-mapping unit tests
npm run typecheck
npm run build        # runtime + app production build into dist/
```
