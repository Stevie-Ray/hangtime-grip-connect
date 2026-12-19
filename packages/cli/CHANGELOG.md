# @hangtime/cli

## 0.16.0

### Minor Changes

- 66b27c7: Require Node.js 24 or newer for the CLI and runtime when running on Node.js.

  Upgrade to Capacitor 9 and Bluetooth LE 9. Capacitor apps now require Node.js 24 or newer to build.

### Patch Changes

- Updated dependencies [66b27c7]
  - @hangtime/grip-connect-runtime@0.16.0

## 0.15.3

### Patch Changes

- b206943: Document the Huaying Scales CTS-300/CTS-500 models and their differences.
- 5ce8e40: Stop CTS500 weight uploads before closing the Bluetooth connection, even if the current session never started
  a stream. Await `disconnect()` before exiting to give the scale time to acknowledge the stop command. The CLI gives
  disconnect up to three seconds on shutdown and exits immediately on a second Ctrl+C.
- Updated dependencies [b206943]
- Updated dependencies [5ce8e40]
  - @hangtime/grip-connect-runtime@0.15.3

## 0.15.0

### Patch Changes

- Updated dependencies [a43528e]
  - @hangtime/grip-connect-runtime@0.15.0

## 0.14.0

### Patch Changes

- @hangtime/grip-connect-runtime@0.14.0

## 0.13.0

### Minor Changes

- 71d401e: Add CTS500 support to the runtime, Capacitor, and React Native packages, and expose it through the CLI device
  registry.

### Patch Changes

- Updated dependencies [71d401e]
  - @hangtime/grip-connect-runtime@0.13.0

## 0.12.0

### Minor Changes

- b2e4c32: Add Climbro device information reads, Progressor v2 calibration and reboot support, and new CLI device
  actions and interactive flows. Also includes connection robustness fixes such as case-insensitive UUID matching.

### Patch Changes

- Updated dependencies [b2e4c32]
  - @hangtime/grip-connect-runtime@0.12.0

## 0.11.2

### Patch Changes

- 0e0bb4b: Complete interactive CLI locale coverage by filling missing translation keys across supported languages.

## 0.11.1

### Patch Changes

- 186913e: Refactor CLI translations to a key-based `t(...)` system with dedicated locale files, add persistent
  language/unit preferences, and localize interactive prompts and session status output across menus and stream actions.
- b7cb784: Align CLI session/config naming with the new training preset schema (for Repeaters, Endurance, RFD, and
  Critical Force), replace old non-interactive flags with the new canonical flags (no backward aliases), and update
  CLI/docs examples accordingly. Also make Training Programs `Load Preset` execute Repeaters directly when
  `repeatersPreset` exists and localize Training Programs UI/messages across interactive languages.

## 0.11.0

### Minor Changes

- 831fc6d: Improve interactive stream-test workflows and add persistent measurement tracking.
  - Implement full `Peak Force / MVC` session flow (single or left/right) with live charting during capture and
    post-test summaries.
  - Add optional Peak/MVC calculations for torque and body-weight comparison, with options sourced from test settings
    and unit behavior aligned to CLI settings.
  - Add nested `Options` submenus across stream tests for clearer configuration UX.
  - Add `Measurements` in stream test start menus and persist saved results per test to
    `~/.grip-connect/measurements.json`.
  - Prompt to save measurements at the end of implemented tests (`Peak Force / MVC`, `RFD`, `Critical Force`).
  - Add CLI startup splash rendering for interactive (non-JSON) runs.
  - Align non-interactive test commands with interactive options by adding dedicated commands/flags for
    `peak-force-mvc`, `rfd`, and `critical-force`.
  - Simplify streaming command surface to `live` in command registration and docs.

### Patch Changes

- 9f12ad1: Refactor CLI `RunOptions` into grouped option objects (`stream`, `export`, `calibration`, `session`) for
  cleaner and more scalable stream/session configuration.

  Add configurable stream-session options in interactive flows:

  - `Peak Force / MVC`: mode selection (`Single mode` / `Left/Right`)
  - `Endurance`: duration and countdown
  - `RFD`: countdown and new `Enable Left/Right mode` toggle
  - `Repeaters`: countdown
  - `Critical Force`: countdown

  Update stream start prompts to support an `Options` path and show current option values directly in the menu label.

## 0.10.10

### Patch Changes

- ac0a035: Refactor and improve interactive CLI workflows.
  - Reorganize interactive menu code under `menus/*` for clearer structure and single-file stream actions.
  - Add and stabilize Critical Force workflow behavior (countdowns, bright status labels, result view, and stop
    handling).
  - Improve RFD stop behavior to return cleanly to the menu on `Esc`.
  - Move `Tare` into `Settings` and add one-time per-connection auto-tare before first stream action.
  - Run Progressor `sleep()` automatically when disconnecting from interactive mode.

## 0.10.9

### Patch Changes

- 9bb474b: Improve package publishing reliability by setting scoped packages to publish as public, normalizing the CLI
  bin path, and adding an npm auth preflight check in the release workflow.
- Updated dependencies [9bb474b]
  - @hangtime/grip-connect-runtime@0.10.9

## 0.10.8

### Patch Changes

- 4c6fc9c: CLI: stream renamed to live with babar chart; tare for stream devices starts stream first
  - CLI: Add `live` command (alias `stream`) with real-time babar chart visualization
  - CLI: Tare command for stream devices (Progressor, ForceBoard, Motherboard) now starts a stream first, waits for
    data, then tares
  - CLI: Interactive mode gains Settings (Unit, Calibration, Errors), Live Data replaces Stream
  - CLI: Use readline keypress events for Esc-to-stop
  - Core: Progressor `tareScale()` removed; use shared `tare()` which requires active stream for hardware tare
  - Core: Add `clearTareOffset()` and `usesHardwareTare` to Progressor
  - Docs: Progressor example and tare docs updated

## 0.10.7

### Patch Changes

- Release 0.10.7

  - Core: Add RFD interface (`RfdMode`, `RfdOptions`, `RFD_TIME_WINDOWS`)
  - Core: RFD callback fields and device model updates
  - CLI: RFD and stream/live refinements

- Updated dependencies
  - @hangtime/grip-connect-runtime@0.10.7

## 0.10.5

### Patch Changes

- CLI: stream renamed to live with babar chart; tare for stream devices starts stream first
  - CLI: Add `live` command (alias `stream`) with real-time babar chart visualization
  - CLI: Tare command for stream devices (Progressor, ForceBoard, Motherboard) now starts a stream first, waits for
    data, then tares
  - CLI: Interactive mode gains Settings (Unit, Calibration, Errors), Live Data replaces Stream
  - CLI: Use readline keypress events for Esc-to-stop
  - Core: Progressor `tareScale()` removed; use shared `tare()` which requires active stream for hardware tare
  - Core: Add `clearTareOffset()` and `usesHardwareTare` to Progressor
  - Docs: Progressor example and tare docs updated

### Patch Changes

- @hangtime/grip-connect-runtime@0.10.5

## 0.10.4

### Patch Changes

- Progressor improvements: CLI streaming, interface updates, and documentation

## 0.10.2

### Patch Changes

- Add `--unit n` (newton) option for stream/watch output.
- Fix Ctrl+C handling in interactive mode and stream/watch.
- Add CLI support/capabilities sheet to README.
- Improve interactive mode, stream, and watch commands.
- Add Progressor info methods (tare, calibration, RFD) to `grip-connect info`.
- Updated dependencies
  - @hangtime/grip-connect-runtime@0.10.2

## 0.10.1

### Patch Changes

- Document kg/lbs (ForceUnit) in README, get-started, and Chart example. Clarify notify() default unit and optional
  "lbs" argument; add Units section to Chart example docs; fix README example comment.
- Updated dependencies
  - @hangtime/grip-connect-runtime@0.10.1

## 0.10.0

### Minor Changes

- Add runtime package for Node.js/Deno/Bun environments. Refactor CLI to use runtime adapters. Improve CLI with clean
  builds, engine requirements, consistent device keys, and expanded README. Fix release workflow to publish runtime
  package in correct order. Add build step to PR checks.

### Patch Changes

- Updated dependencies
  - @hangtime/grip-connect@0.10.0
  - @hangtime/grip-connect-runtime@0.10.0

## 0.9.1

### Patch Changes

- Add NSD PB-700BT Support
- Updated dependencies
  - @hangtime/grip-connect@0.9.1
