# @hangtime/grip-connect

## 0.15.3

### Patch Changes

- b206943: Document the Huaying Scales CTS-300/CTS-500 models and their differences.
- fb7d1b8: CTS500 weights below zero came out positive. The scale sends the sign as bit `0x10` of the status byte, and
  the client ignored it. For example, an empty scale after a tare under 2 kg reported 2.00 kg instead of -2.00 kg.
  Weight frames and `weight()` now return negative values.
- 5ce8e40: Stop CTS500 weight uploads before closing the Bluetooth connection, even if the current session never started
  a stream. Await `disconnect()` before exiting to give the scale time to acknowledge the stop command. The CLI gives
  disconnect up to three seconds on shutdown and exits immediately on a second Ctrl+C.
- 441fc14: CTS500 command timeouts now use the error name `CTS500TimeoutError` and include the command opcode. Tare
  commands that receive no acknowledgment log a warning.
- 7afc24f: Accept typed CTS500 command responses as well as command echoes, so stopping a timed stream can complete on
  firmware that sends a typed response. A weight sample can acknowledge a tare while the scale is idle.
- b80ed05: A CTS500 command whose Bluetooth write fails, or whose write outlasts the response timeout, no longer leaves
  an unhandled promise rejection behind. The command still rejects with the error. Before, with default Node settings, a
  process that uses the runtime or the CLI crashed on the unhandled rejection, even when the caller caught the error.
- 6e7f67d: CTS500 `zero()` sent the malformed frame `05 00 00 00 00 05` and never reached the device. It now sends
  opcode `0x86` and really updates the hardware zero point, which the device can keep after a restart.

## 0.15.1

### Patch Changes

- a541a30: Update the Frez Dyno coefficient API URL before the old endpoint is retired on September 30, 2026.
- 5881042: Ignore truncated Progressor and Entralpi packets and non-finite Progressor weights so malformed readings
  cannot throw or corrupt session statistics. Preserve zero Motherboard zone peaks when force becomes negative, and
  reset sampling-rate calculations when starting a new stream.

## 0.15.0

### Patch Changes

- 32d8f13: Read the Frez Dyno access key from `EXPO_PUBLIC_FREZ_ACCESS_KEY` as well as `FREZ_ACCESS_KEY`, and retry the
  coefficient lookup after a failed attempt instead of rejecting every later `stream()` call.

## 0.14.0

### Minor Changes

- 7e5beb8: Update Frez Dyno support to the official protocol v1 packet, command, coefficient API, tare, and
  device-timestamp contracts, harden React Native scanning and connection cleanup, and document Developer Portal
  enrollment and secure access-key integration.

## 0.13.4

### Patch Changes

- 618f721: Correct Frez Dyno's transport: use the `0x01`/`0x02` command bytes with acknowledged writes, parse its raw
  ADC packet counters, tare in software, and load calibration by serial before Bluetooth remote ID. Add an explicit
  serial override for browsers that cannot read the standard serial characteristic. The example app offers this recovery
  directly in the tare dialog and remembers the serial for later sessions.

  Add Frez Dyno to the Capacitor and React Native packages and examples. Native transports read the device serial and
  use it for automatic factory-calibration lookup before streaming.

## 0.13.2

### Patch Changes

- a68278e: Improve pull-up detection with force-phase output, bodyweight-normalized impulse metrics, and better
  unloaded-noise and dismount filtering.
- 1910e0e: Avoid sending null Frez Dyno serial numbers to the remote calibration lookup.
- 3b54f27: Add a Motherboard pull-up callback helper that reports the running rep count from live force streams.

## 0.13.1

### Patch Changes

- 034f0a9: Add Aurora LED board classes with color-based LED payload encoding, API level 2 support, and automatic V2/V3
  selection from the connected board name.
- 68791aa: Fix session statistics correctness: track real per-zone minimums for Motherboard distribution measurements
  instead of deriving them from peak/current, reset session stats (peak/min/mean/sum) when Motherboard, ForceBoard, and
  CTS500 start a new stream, make `activityCheck` synchronous, add the missing `IPB700BT` interface, and fix a
  service-name typo in ForceBoard.
- f671de3: Speed up Aurora LED board frame updates by writing intermediate BLE chunks without response.

## 0.13.0

### Minor Changes

- aacc937: Add CTS500 by jlyscales across core, docs, and the example app registration.

## 0.12.0

### Minor Changes

- b2e4c32: Add Climbro device information reads, Progressor v2 calibration and reboot support, and new CLI device
  actions and interactive flows. Also includes connection robustness fixes such as case-insensitive UUID matching.

## 0.10.9

### Patch Changes

- 9bb474b: Improve package publishing reliability by setting scoped packages to publish as public, normalizing the CLI
  bin path, and adding an npm auth preflight check in the release workflow.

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

## 0.10.4

### Patch Changes

- Progressor improvements: CLI streaming, interface updates, and documentation

## 0.10.3

### Patch Changes

- Progressor updates and CLI improvements

## 0.10.2

### Patch Changes

- Add ForceUnit `"n"` (newton) to `notify()`, `active()`, and CLI `--unit` option.
- Add missing Progressor commands: `START_PEAK_RFD_MEAS`, `START_PEAK_RFD_MEAS_SERIES`, `ADD_CALIBRATION_POINT`,
  `GET_CALIBRATION`; expose via `commands` and `write()`.
- Update device docs (Climbro, WH-C06, Kilter Board): clarify auto-streaming, remove incorrect `stream()`/`stop()` from
  examples and method tables.
- Add per-method API docs (connect, disconnect, notify, stream, stop, battery, led, tare, etc.).
- Bump Capacitor to 8.1 (@capacitor/filesystem ^8.1.1, example splash-screen ^8.0.1).

## 0.10.1

### Patch Changes

- Document kg/lbs (ForceUnit) in README, get-started, and Chart example. Clarify notify() default unit and optional
  "lbs" argument; add Units section to Chart example docs; fix README example comment.

## 0.10.0

### Minor Changes

- Add runtime package for Node.js/Deno/Bun environments. Refactor CLI to use runtime adapters. Improve CLI with clean
  builds, engine requirements, consistent device keys, and expanded README. Fix release workflow to publish runtime
  package in correct order. Add build step to PR checks.

## 0.9.1

### Patch Changes

- Add NSD PB-700BT Support
