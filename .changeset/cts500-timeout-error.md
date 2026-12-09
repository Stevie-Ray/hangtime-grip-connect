---
"@hangtime/grip-connect": patch
---

CTS500 command timeouts now use the error name `CTS500TimeoutError` and include the command opcode. Tare commands that
receive no acknowledgment log a warning.
