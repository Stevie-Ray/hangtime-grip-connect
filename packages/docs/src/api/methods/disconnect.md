---
title: disconnect
description: Disconnects from the device and cleans up listeners.
---

# disconnect

Disconnects from the device and cleans up. Removes all notification listeners from the device's characteristics, removes
the `gattserverdisconnected` event listener, and attempts to gracefully disconnect the GATT server.

## Signature

### Base device

```ts
disconnect(): void
```

### CTS500 and asynchronous platform adapters

```ts
disconnect(): Promise<void>
```

## Returns

`void` for the base browser device. The [CTS500](/devices/cts500#disconnecting) and asynchronous platform adapters
return `Promise<void>`. Awaiting `disconnect()` works with either signature.

## Example

```ts
await device.connect(
  async () => {
    await device.stream(5000)
    device.notify((data) => console.log(data.current))
    // ... later
    await device.disconnect()
  },
  (err) => console.error(err),
)
```
