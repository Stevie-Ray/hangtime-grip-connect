---
"@hangtime/grip-connect": patch
"@hangtime/grip-connect-capacitor": patch
"@hangtime/grip-connect-react-native": patch
"@hangtime/grip-connect-runtime": patch
"@hangtime/cli": patch
---

Stop CTS500 weight uploads before closing the Bluetooth connection, even if the current session never started a stream.
Await `disconnect()` before exiting to give the scale time to acknowledge the stop command. The CLI gives disconnect up
to three seconds on shutdown and exits immediately on a second Ctrl+C.
