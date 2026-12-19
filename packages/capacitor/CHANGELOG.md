# @hangtime/grip-connect-capacitor

## 0.16.0

### Minor Changes

- 66b27c7: Require Node.js 24 or newer for the CLI and runtime when running on Node.js.

  Upgrade to Capacitor 9 and Bluetooth LE 9. Capacitor apps now require Node.js 24 or newer to build.

## 0.15.3

### Patch Changes

- b206943: Document the Huaying Scales CTS-300/CTS-500 models and their differences.
- 5ce8e40: Stop CTS500 weight uploads before closing the Bluetooth connection, even if the current session never started
  a stream. Await `disconnect()` before exiting to give the scale time to acknowledge the stop command. The CLI gives
  disconnect up to three seconds on shutdown and exits immediately on a second Ctrl+C.
- Updated dependencies [b206943]
- Updated dependencies [fb7d1b8]
- Updated dependencies [5ce8e40]
- Updated dependencies [441fc14]
- Updated dependencies [7afc24f]
- Updated dependencies [b80ed05]
- Updated dependencies [6e7f67d]
  - @hangtime/grip-connect@0.15.3

## 0.15.2

### Patch Changes

- e78b4a7: Require Grip Connect core 0.15.1 or newer so Frez Dyno coefficient lookups use the updated API endpoint on
  every supported platform.

## 0.15.0

### Patch Changes

- Updated dependencies [32d8f13]
  - @hangtime/grip-connect@0.15.0

## 0.14.0

### Minor Changes

- 7e5beb8: Update Frez Dyno support to the official protocol v1 packet, command, coefficient API, tare, and
  device-timestamp contracts, harden React Native scanning and connection cleanup, and document Developer Portal
  enrollment and secure access-key integration.

### Patch Changes

- Updated dependencies [7e5beb8]
  - @hangtime/grip-connect@0.14.0

## 0.13.4

### Patch Changes

- 618f721: Correct Frez Dyno's transport: use the `0x01`/`0x02` command bytes with acknowledged writes, parse its raw
  ADC packet counters, tare in software, and load calibration by serial before Bluetooth remote ID. Add an explicit
  serial override for browsers that cannot read the standard serial characteristic. The example app offers this recovery
  directly in the tare dialog and remembers the serial for later sessions.

  Add Frez Dyno to the Capacitor and React Native packages and examples. Native transports read the device serial and
  use it for automatic factory-calibration lookup before streaming.

- Updated dependencies [618f721]
  - @hangtime/grip-connect@0.13.4

## 0.13.1

### Patch Changes

- 68791aa: Export the missing `AuroraLedPlacement`, `IAurora`, and `IPB700BT` types (Capacitor previously exported no
  types at all), and harden React Native notification parsing by constructing `DataView`s with the Buffer's
  `byteOffset`/`byteLength`.
- Updated dependencies [034f0a9]
- Updated dependencies [68791aa]
- Updated dependencies [f671de3]
  - @hangtime/grip-connect@0.13.1

## 0.13.0

### Minor Changes

- 71d401e: Add CTS500 support to the runtime, Capacitor, and React Native packages, and expose it through the CLI device
  registry.

### Patch Changes

- Updated dependencies [aacc937]
  - @hangtime/grip-connect@0.13.0

## 0.12.0

### Minor Changes

- b2e4c32: Add Climbro device information reads, Progressor v2 calibration and reboot support, and new CLI device
  actions and interactive flows. Also includes connection robustness fixes such as case-insensitive UUID matching.

### Patch Changes

- Updated dependencies [b2e4c32]
  - @hangtime/grip-connect@0.12.0

## 0.10.9

### Patch Changes

- 9bb474b: Improve package publishing reliability by setting scoped packages to publish as public, normalizing the CLI
  bin path, and adding an npm auth preflight check in the release workflow.
- Updated dependencies [9bb474b]
  - @hangtime/grip-connect@0.10.9

## 0.10.7

### Patch Changes

- Release 0.10.7

  - Core: Add RFD interface (`RfdMode`, `RfdOptions`, `RFD_TIME_WINDOWS`)
  - Core: RFD callback fields and device model updates
  - CLI: RFD and stream/live refinements

- Updated dependencies
  - @hangtime/grip-connect@0.10.7

## 0.10.5

### Patch Changes

- Updated dependencies
  - @hangtime/grip-connect@0.10.5

## 0.10.2

### Patch Changes

- Update device docs (Climbro, Kilter Board, WH-C06): clarify auto-streaming, remove deprecated stream()/stop() from
  examples, simplify method tables. Bump Capacitor dependencies (@capacitor/filesystem ^8.1.1, example splash-screen
  ^8.0.1).
- Updated dependencies
  - @hangtime/grip-connect@0.10.2

## 0.10.1

### Patch Changes

- Document kg/lbs (ForceUnit) in README, get-started, and Chart example. Clarify notify() default unit and optional
  "lbs" argument; add Units section to Chart example docs; fix README example comment.
- Updated dependencies
  - @hangtime/grip-connect@0.10.1

## 0.10.0

### Minor Changes

- Add runtime package for Node.js/Deno/Bun environments. Refactor CLI to use runtime adapters. Improve CLI with clean
  builds, engine requirements, consistent device keys, and expanded README. Fix release workflow to publish runtime
  package in correct order. Add build step to PR checks.

### Patch Changes

- Updated dependencies
  - @hangtime/grip-connect@0.10.0

## 0.9.1

### Patch Changes

- Add NSD PB-700BT Support
- Updated dependencies
  - @hangtime/grip-connect@0.9.1
