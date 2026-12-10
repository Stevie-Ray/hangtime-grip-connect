import assert from "node:assert/strict"
import { describe, it } from "node:test"

import {
  Climbro,
  CTS500,
  Entralpi,
  ForceBoard,
  FrezDyno,
  Motherboard,
  PB700BT,
  Progressor,
  SmartBoardPro,
} from "../dist/index.js"
import {
  assertAlmostEqual,
  captureNotifications,
  cts500Frame,
  cts500FrameBytes,
  cts500WeightFrameBytes,
  dataView,
  forceBoardPacket,
  frezRawWeightPacket,
  int16LePacket,
  muteConsole,
  offsetDataView,
  progressorWeightPacket,
  textView,
  uint32BePacket,
} from "./helpers.mjs"
import { createDeviceMockFromGripDevice, installWebBluetoothMock, WebBluetoothMock } from "./web-bluetooth-helpers.mjs"

function segmentPullupTrace(points, startMs, endMs, startForce, endForce, stepMs = 40) {
  const duration = Math.max(stepMs, endMs - startMs)
  for (let elapsedMs = startMs; elapsedMs <= endMs; elapsedMs += stepMs) {
    const progress = Math.min(1, Math.max(0, (elapsedMs - startMs) / duration))
    const eased = 0.5 - Math.cos(progress * Math.PI) / 2
    const ripple = Math.sin(elapsedMs / 61) * 0.6
    points.push({ elapsedMs, force: startForce + (endForce - startForce) * eased + ripple })
  }
}

function threeRepPullupTrace({ unloadTail = true } = {}) {
  const points = []
  segmentPullupTrace(points, 0, 2000, 2, 2)
  segmentPullupTrace(points, 2000, 3500, 2, 105)
  segmentPullupTrace(points, 3500, 4700, 105, 58)
  segmentPullupTrace(points, 4700, 6200, 58, 112)
  segmentPullupTrace(points, 6200, 7400, 112, 60)
  segmentPullupTrace(points, 7400, 9000, 60, 108)
  if (unloadTail) {
    segmentPullupTrace(points, 9000, 10300, 108, 2)
    segmentPullupTrace(points, 10300, 11600, 2, 2)
  } else {
    segmentPullupTrace(points, 9000, 9950, 108, 72)
  }
  return points
}

function motherboardPacket(sampleIndex, force) {
  const bytes = new Uint8Array(16)
  const view = new DataView(bytes.buffer)
  view.setUint16(0, sampleIndex, true)
  view.setUint16(2, 0x012c, true)
  view.setUint8(13, 0)
  view.setUint8(14, 0)
  view.setUint8(15, 0)
  setInt24Le(bytes, 4, Math.round(force))
  setInt24Le(bytes, 7, 0)
  setInt24Le(bytes, 10, 0)
  return `${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}\n`
}

function setInt24Le(bytes, offset, value) {
  let raw = value
  if (raw < 0) raw += 0x1000000
  bytes[offset] = raw & 0xff
  bytes[offset + 1] = (raw >> 8) & 0xff
  bytes[offset + 2] = (raw >> 16) & 0xff
}

describe("device notification parsers", () => {
  it("ignores truncated Progressor packets before emitting any samples", () => {
    const device = new Progressor()
    const notifications = captureNotifications(device)
    const complete = progressorWeightPacket([
      { weight: 10, timestampUs: 1000 },
      { weight: 20, timestampUs: 2000 },
    ])

    for (let length = 0; length < complete.byteLength; length++) {
      assert.doesNotThrow(() => device.handleNotifications(new DataView(complete.buffer, 0, length)))
    }
    assert.equal(notifications.length, 0)
    assert.equal(device.downloadPackets.length, 0)

    device.handleNotifications(complete)
    assert.equal(notifications.length, 2)
    assert.equal(notifications[1].mean, 15)
    assert.equal(notifications[1].performance.packetIndex, 1)
  })

  it("ignores incomplete Progressor battery responses", () => {
    const device = new Progressor()
    const responses = []
    device.writeLast = device.commands.GET_BATTERY_VOLTAGE
    device.writeCallback = (response) => responses.push(response)

    for (let length = 0; length < 4; length++) {
      assert.doesNotThrow(() => device.handleNotifications(dataView([0, length, ...Array(length).fill(0)])))
    }
    assert.deepEqual(responses, [])
    device.handleNotifications(dataView([0, 4, 0x74, 0x0e, 0, 0]))
    assert.deepEqual(responses, ["3700"])
  })

  it("ignores non-finite Progressor weights without poisoning session statistics", () => {
    const device = new Progressor()
    const notifications = captureNotifications(device)
    device.handleNotifications(
      progressorWeightPacket([
        { weight: Infinity, timestampUs: 1000 },
        { weight: -Infinity, timestampUs: 2000 },
        { weight: NaN, timestampUs: 3000 },
        { weight: 10, timestampUs: 4000 },
        { weight: 15, timestampUs: 5000 },
      ]),
    )

    assert.equal(notifications.length, 2)
    assert.equal(notifications[1].current, 15)
    assert.equal(notifications[1].peak, 15)
    assert.equal(notifications[1].mean, 12.5)
    assert.equal(notifications[1].min, 10)
    assert.equal(device.downloadPackets.length, 2)
    assert.equal(device.downloadPackets[1].mean, 12.5)
  })

  it("ignores truncated Entralpi notifications and recovers on the next valid packet", () => {
    const device = new Entralpi()
    const notifications = captureNotifications(device)
    for (const bytes of [[], [0x04]]) {
      assert.doesNotThrow(() => device.handleNotifications(dataView(bytes)))
    }
    assert.equal(notifications.length, 0)
    device.handleNotifications(dataView([0x04, 0xce]))
    assert.equal(notifications[0].current, 12.3)
    assert.equal(notifications[0].performance.packetIndex, 1)
  })

  it("preserves a zero Motherboard zone peak after force becomes negative", () => {
    const device = new Motherboard()
    const notifications = captureNotifications(device)
    device.calibrationData = Array.from({ length: 4 }, () => [
      [0, 0, 0],
      [1, 100, 100],
    ])

    device.handleNotifications(textView(motherboardPacket(1, 0)))
    device.handleNotifications(textView(motherboardPacket(2, -10)))

    const zone = notifications[1].distribution.left
    assert.equal(zone.current, -10)
    assert.equal(zone.peak, 0)
    assert.equal(zone.mean, -5)
    assert.equal(zone.min, -10)
    assert.equal(device.downloadPackets[1].distribution.left.peak, 0)
  })

  it("resets measured sampling rates when a ForceBoard stream restarts", async (t) => {
    const device = new ForceBoard()
    const notifications = captureNotifications(device)
    device.write = async () => undefined
    let now = 1000
    t.mock.method(Date, "now", () => now)

    device.handleNotifications(forceBoardPacket([10]))
    now = 2000
    device.handleNotifications(forceBoardPacket([20]))
    assert.equal(notifications[1].performance.samplingRateHz, 2)

    now = 12000
    await device.stream()
    device.handleNotifications(forceBoardPacket([30]))
    assert.equal(notifications[2].performance.samplingRateHz, undefined)
    assert.equal(notifications[2].performance.packetIndex, 1)
    assert.equal(notifications[2].performance.notifyIntervalMs, undefined)
    assert.equal(device.downloadPackets[0].performance.samplingRateHz, undefined)

    now = 13000
    device.handleNotifications(forceBoardPacket([40]))
    assert.equal(notifications[3].performance.samplingRateHz, 2)
  })

  it("parses Climbro battery and sensor packets", async () => {
    const device = new Climbro()
    const notifications = captureNotifications(device)

    device.handleNotifications(dataView([0xf0, 112, 0xf5, 10, 0xf6, 20]))

    assert.equal(await device.battery(), "0")
    assert.equal(notifications.length, 3)
    assert.equal(notifications[0].current, 10)
    assert.equal(notifications[1].current, 36)
    assert.equal(notifications[2].current, 20)
    assert.equal(notifications[2].peak, 36)
    assert.equal(notifications[2].mean, 22)
    assert.equal(notifications[2].min, 10)
    assert.equal(notifications[2].performance.packetIndex, 1)
    assert.equal(notifications[2].performance.sampleIndex, 3)
    assert.equal(notifications[2].performance.samplesPerPacket, 3)
  })

  it("parses Climbro packets from DataView slices without reading prefix bytes", () => {
    const device = new Climbro()
    const notifications = captureNotifications(device)

    device.handleNotifications(offsetDataView([0xf5, 10], [0xf5, 99]))

    assert.equal(notifications.length, 1)
    assert.equal(notifications[0].current, 10)
  })

  it("parses Entralpi weight notifications", () => {
    const device = new Entralpi()
    const notifications = captureNotifications(device)

    device.handleNotifications(dataView([0x04, 0xce]))

    assert.equal(notifications.length, 1)
    assert.equal(notifications[0].unit, "kg")
    assert.equal(notifications[0].current, 12.3)
    assert.equal(notifications[0].peak, 12.3)
    assert.equal(notifications[0].mean, 12.3)
    assert.equal(notifications[0].min, 12.3)
    assert.equal(notifications[0].performance.packetIndex, 1)
    assert.equal(notifications[0].performance.sampleIndex, 1)
    assert.equal(notifications[0].performance.samplesPerPacket, 1)
  })

  it("parses ForceBoard multi-sample packets in pounds", () => {
    const device = new ForceBoard()
    const notifications = captureNotifications(device, "lbs")

    device.handleNotifications(forceBoardPacket([1000, 1200]))

    assert.equal(notifications.length, 2)
    assert.equal(notifications[0].current, 1000)
    assert.equal(notifications[1].current, 1200)
    assert.equal(notifications[1].peak, 1200)
    assert.equal(notifications[1].mean, 1100)
    assert.equal(notifications[1].min, 1000)
    assert.equal(notifications[1].performance.packetIndex, 1)
    assert.equal(notifications[1].performance.sampleIndex, 2)
    assert.equal(notifications[1].performance.samplesPerPacket, 2)
  })

  it("parses ForceBoard packets from DataView slices without reading prefix bytes", () => {
    const device = new ForceBoard()
    const notifications = captureNotifications(device, "lbs")

    device.handleNotifications(offsetDataView(forceBoardPacket([42]), [99, 99]))

    assert.equal(notifications.length, 1)
    assert.equal(notifications[0].current, 42)
  })

  it("parses SmartBoard Pro little-endian samples", (t) => {
    muteConsole(t)

    const device = new SmartBoardPro()
    const notifications = captureNotifications(device)

    device.handleNotifications(int16LePacket([100, 150]))

    assert.equal(notifications.length, 2)
    assert.equal(notifications[0].current, 100)
    assert.equal(notifications[1].current, 150)
    assert.equal(notifications[1].peak, 150)
    assert.equal(notifications[1].mean, 125)
    assert.equal(notifications[1].min, 100)
    assert.equal(notifications[1].performance.packetIndex, 1)
    assert.equal(notifications[1].performance.samplesPerPacket, 2)
  })

  it("parses Progressor weight packets and device-timestamp sampling rate", () => {
    const device = new Progressor()
    const notifications = captureNotifications(device)

    device.handleNotifications(
      progressorWeightPacket([
        { weight: 10, timestampUs: 1000 },
        { weight: 12.5, timestampUs: 500000 },
      ]),
    )

    assert.equal(notifications.length, 2)
    assert.equal(notifications[0].current, 10)
    assert.equal(notifications[1].current, 12.5)
    assert.equal(notifications[1].peak, 12.5)
    assert.equal(notifications[1].mean, 11.25)
    assert.equal(notifications[1].min, 10)
    assert.equal(notifications[1].performance.packetIndex, 1)
    assert.equal(notifications[1].performance.sampleIndex, 2)
    assert.equal(notifications[1].performance.samplesPerPacket, 2)
    assert.equal(notifications[1].performance.samplingRateHz, 2)
  })

  it("parses Frez Dyno protocol v1 packets after the 100-sample tare", () => {
    const device = new FrezDyno({ coefficient: 0.01 })
    const notifications = captureNotifications(device)

    let elapsedMs = 0
    for (let packet = 0; packet < 11; packet++) {
      device.handleNotifications(
        frezRawWeightPacket(
          Array.from({ length: 9 }, () => {
            const sample = { raw: -1000, elapsedMs }
            elapsedMs += 4
            return sample
          }),
        ),
      )
    }
    device.handleNotifications(
      frezRawWeightPacket([
        { raw: -1000, elapsedMs: elapsedMs },
        ...Array.from({ length: 8 }, (_, index) => ({ raw: -500 + index * 100, elapsedMs: elapsedMs + 4 + index * 4 })),
      ]),
    )

    assert.equal(notifications.length, 8)
    assert.equal(notifications[0].current, 5)
    assert.equal(notifications[7].current, 12)
    assert.equal(notifications[7].peak, 12)
    assert.equal(notifications[7].mean, 8.5)
    assert.equal(notifications[1].min, 5)
    assert.equal(notifications[7].performance.packetIndex, 12)
    assert.equal(notifications[7].performance.sampleIndex, 428)
    assert.equal(notifications[7].performance.samplesPerPacket, 9)
    assert.equal(notifications[7].performance.samplingRateHz, 8)
  })

  it("rejects truncated, malformed, and non-monotonic Frez Dyno packets", () => {
    const device = new FrezDyno({ coefficient: 0.01 })
    const validPacket = frezRawWeightPacket(
      Array.from({ length: 9 }, (_, index) => ({ raw: 1000, elapsedMs: index * 4 })),
    )

    assert.throws(() => device.handleNotifications(dataView(new Uint8Array(73))), /expected 74 bytes/)

    const badReserved = new Uint8Array(validPacket.buffer.slice(0))
    badReserved[1] = 1
    assert.throws(() => device.handleNotifications(dataView(badReserved)), /reserved byte/)

    const repeatedClock = new Uint8Array(validPacket.buffer.slice(0))
    const repeatedClockView = new DataView(repeatedClock.buffer)
    repeatedClockView.setUint32(14, 0, true)
    assert.throws(() => device.handleNotifications(dataView(repeatedClock)), /clock regressed or repeated/)
  })

  it("routes Progressor command responses through the write callback", () => {
    const device = new Progressor()
    const responses = []

    device.writeLast = device.commands.GET_PROGRESSOR_ID
    device.writeCallback = (response) => {
      responses.push(response)
    }

    device.handleNotifications(dataView([0, 3, 0x01, 0x02, 0x03]))

    assert.deepEqual(responses, ["030201"])
  })

  it("rejects Frez Dyno notifications with a non-measurement response code", () => {
    const device = new FrezDyno({ coefficient: 0.01 })
    const packet = new Uint8Array(74)
    packet[0] = 2

    assert.throws(() => device.handleNotifications(dataView(packet)), /response code/)
  })

  it("reads the CTS500 weight sign from status bit 0x10", async () => {
    const device = new CTS500()
    const notifications = captureNotifications(device)
    // Real frames: an empty scale after a tare under 2 kg sends 0x50 and 0x10. The same scale under 2 kg sends 0x40 and
    // 0x00. Bit 0x10 is the sign.
    const frames = [
      [0x05, 0x50, 0x00, 0x00, 0x00, 0xc8],
      [0x05, 0x10, 0x00, 0x00, 0x00, 0xcd],
      [0x05, 0x40, 0x00, 0x00, 0x00, 0xd2],
      [0x05, 0x00, 0x00, 0x00, 0x00, 0xcd],
      [0x05, 0x10, 0x00, 0x00, 0x00, 0x00],
    ]

    for (const frame of frames) {
      device.handleNotifications(cts500Frame(frame))
    }

    assert.deepEqual(
      notifications.map((notification) => notification.current),
      [-2, -2.05, 2.1, 2.05, 0],
    )

    device.queryFrame = async () => cts500FrameBytes(frames[1])
    assert.equal(await device.weight(), -2.05)
  })

  it("parses CTS500 fragmented weight frames and ignores invalid checksums", () => {
    const device = new CTS500()
    const notifications = captureNotifications(device)
    const frame = cts500WeightFrameBytes(12.34)

    device.handleNotifications(dataView(frame.slice(0, 3)))
    assert.equal(notifications.length, 0)

    device.handleNotifications(dataView(frame.slice(3)))
    assert.equal(notifications.length, 1)
    assert.equal(notifications[0].current, 12.34)
    assert.equal(notifications[0].peak, 12.34)
    assert.equal(notifications[0].mean, 12.34)
    assert.equal(notifications[0].min, 12.34)
    assert.equal(notifications[0].performance.packetIndex, 1)
    assert.equal(notifications[0].performance.sampleIndex, 1)
    assert.equal(notifications[0].performance.samplesPerPacket, 1)

    const invalidFrame = cts500WeightFrameBytes(20)
    invalidFrame[invalidFrame.length - 1] ^= 0xff
    device.handleNotifications(dataView(invalidFrame))

    assert.equal(notifications.length, 1)
  })

  it("decodes a CTS500 weight frame with the 0x40 status byte that real hardware sends", () => {
    const device = new CTS500()
    const notifications = captureNotifications(device)

    // Captured from a real device at zero load.
    device.handleNotifications(dataView([0x05, 0x40, 0x00, 0x00, 0x00, 0x00, 0x45]))
    device.handleNotifications(dataView(cts500WeightFrameBytes(12.34)))

    assert.deepEqual([...cts500WeightFrameBytes(0)], [0x05, 0x40, 0x00, 0x00, 0x00, 0x00, 0x45])
    assert.equal(notifications.length, 2)
    assert.equal(notifications[0].current, 0)
    assert.equal(notifications[1].current, 12.34)
  })

  it("still decodes a CTS500 weight frame with another status byte", () => {
    const device = new CTS500()
    const notifications = captureNotifications(device)

    device.handleNotifications(dataView(cts500WeightFrameBytes(12.34, 0x01)))

    assert.equal(notifications.length, 1)
    assert.equal(notifications[0].current, 12.34)
  })

  it("routes CTS500 command responses through the write callback", () => {
    const device = new CTS500()
    const responses = []

    device.writeCallback = (response) => {
      responses.push(response)
    }

    device.handleNotifications(cts500Frame([0x05, 0x80, 0xc4, 0x00, 0x01, 0x63]))

    assert.deepEqual(responses, ["3.55"])
  })

  it("sends opcode 0x86 in CTS500 zero() and resolves on the 6-byte echo", async (t) => {
    const device = new CTS500()
    const bluetoothDevice = createDeviceMockFromGripDevice(device)
    installWebBluetoothMock(t, new WebBluetoothMock([bluetoothDevice]))

    await device.connect(
      () => undefined,
      (error) => assert.fail(error.message),
    )

    const cts500Service = bluetoothDevice.getServiceMock("0000ffe0-0000-1000-8000-00805f9b34fb")
    const rx = cts500Service.getCharacteristicMock("0000ffe1-0000-1000-8000-00805f9b34fb")
    const writes = []
    device.write = async (_service, _characteristic, value) => {
      writes.push([...value])
      rx.emitValueChanged(cts500Frame([0x05, 0x86, 0x00, 0x00, 0x00]))
    }

    await assert.doesNotReject(() => device.zero())

    // ZERO_SCALE is a full frame. Passing the whole frame as the opcode sends the malformed frame 05 00 00 00 00 05.
    assert.deepEqual(writes, [[0x05, 0x86, 0x00, 0x00, 0x00, 0x8b]])
  })

  it("resolves CTS500 stop() on a typed command response", async (t) => {
    const device = new CTS500()
    const bluetoothDevice = createDeviceMockFromGripDevice(device)
    installWebBluetoothMock(t, new WebBluetoothMock([bluetoothDevice]))

    await device.connect(
      () => undefined,
      (error) => assert.fail(error.message),
    )

    const cts500Service = bluetoothDevice.getServiceMock("0000ffe0-0000-1000-8000-00805f9b34fb")
    const rx = cts500Service.getCharacteristicMock("0000ffe1-0000-1000-8000-00805f9b34fb")
    // The MCU that answers 0xA4 with 20 3A 96 answers STOP with 05 80 AB 00 00 00 30. It sends no 6-byte echo.
    device.write = async () => {
      rx.emitValueChanged(cts500Frame([0x05, 0x80, 0xab, 0x00, 0x00, 0x00]))
    }

    await assert.doesNotReject(() => device.stop())
  })

  it("still resolves CTS500 stop() on a 6-byte echo", async (t) => {
    const device = new CTS500()
    const bluetoothDevice = createDeviceMockFromGripDevice(device)
    installWebBluetoothMock(t, new WebBluetoothMock([bluetoothDevice]))

    await device.connect(
      () => undefined,
      (error) => assert.fail(error.message),
    )

    const cts500Service = bluetoothDevice.getServiceMock("0000ffe0-0000-1000-8000-00805f9b34fb")
    const rx = cts500Service.getCharacteristicMock("0000ffe1-0000-1000-8000-00805f9b34fb")
    device.write = async () => {
      rx.emitValueChanged(cts500Frame([0x05, 0xab, 0x00, 0x00, 0x00]))
    }

    await assert.doesNotReject(() => device.stop())
  })

  it("resolves CTS500 zero() on a typed command response and sends opcode 0x86", async (t) => {
    const device = new CTS500()
    const bluetoothDevice = createDeviceMockFromGripDevice(device)
    installWebBluetoothMock(t, new WebBluetoothMock([bluetoothDevice]))

    await device.connect(
      () => undefined,
      (error) => assert.fail(error.message),
    )

    const cts500Service = bluetoothDevice.getServiceMock("0000ffe0-0000-1000-8000-00805f9b34fb")
    const rx = cts500Service.getCharacteristicMock("0000ffe1-0000-1000-8000-00805f9b34fb")
    const writes = []
    device.write = async (_service, _characteristic, value) => {
      writes.push([...value])
      rx.emitValueChanged(cts500Frame([0x05, 0x80, 0x86, 0x00, 0x00, 0x00]))
    }

    await assert.doesNotReject(() => device.zero())

    assert.deepEqual(writes, [[0x05, 0x86, 0x00, 0x00, 0x00, 0x8b]])
  })

  it("resolves CTS500 peakMode() on a typed command response", async (t) => {
    const device = new CTS500()
    const bluetoothDevice = createDeviceMockFromGripDevice(device)
    installWebBluetoothMock(t, new WebBluetoothMock([bluetoothDevice]))

    await device.connect(
      () => undefined,
      (error) => assert.fail(error.message),
    )

    const cts500Service = bluetoothDevice.getServiceMock("0000ffe0-0000-1000-8000-00805f9b34fb")
    const rx = cts500Service.getCharacteristicMock("0000ffe1-0000-1000-8000-00805f9b34fb")
    const writes = []
    device.write = async (_service, _characteristic, value) => {
      writes.push([...value])
      rx.emitValueChanged(cts500Frame([0x05, 0x80, 0xca, 0x00, 0x00, 0x00]))
    }

    await assert.doesNotReject(() => device.peakMode(true))

    assert.deepEqual(writes, [[0x05, 0xca, 0x00, 0x00, 0x01, 0xd0]])
  })

  it("resolves CTS500 powerOnReset() on a typed command response", async (t) => {
    const device = new CTS500()
    const bluetoothDevice = createDeviceMockFromGripDevice(device)
    installWebBluetoothMock(t, new WebBluetoothMock([bluetoothDevice]))

    await device.connect(
      () => undefined,
      (error) => assert.fail(error.message),
    )

    const cts500Service = bluetoothDevice.getServiceMock("0000ffe0-0000-1000-8000-00805f9b34fb")
    const rx = cts500Service.getCharacteristicMock("0000ffe1-0000-1000-8000-00805f9b34fb")
    const writes = []
    device.write = async (_service, _characteristic, value) => {
      writes.push([...value])
      rx.emitValueChanged(cts500Frame([0x05, 0x80, 0x85, 0x00, 0x00, 0x00]))
    }

    await assert.doesNotReject(() => device.powerOnReset(true))

    assert.deepEqual(writes, [[0x05, 0x85, 0x00, 0x00, 0x01, 0x8b]])
  })

  it("completes CTS500 stream() when start sends weight frames and stop gets a typed response", async (t) => {
    const device = new CTS500()
    const bluetoothDevice = createDeviceMockFromGripDevice(device)
    installWebBluetoothMock(t, new WebBluetoothMock([bluetoothDevice]))

    await device.connect(
      () => undefined,
      (error) => assert.fail(error.message),
    )

    const cts500Service = bluetoothDevice.getServiceMock("0000ffe0-0000-1000-8000-00805f9b34fb")
    const rx = cts500Service.getCharacteristicMock("0000ffe1-0000-1000-8000-00805f9b34fb")
    captureNotifications(device)
    // As on the real device, START sends weight frames only and STOP gets a typed answer.
    device.write = async (_service, _characteristic, value) => {
      if (value[1] === 0xaa) {
        rx.emitValueChanged(dataView(cts500WeightFrameBytes(1)))
      } else if (value[1] === 0xab) {
        rx.emitValueChanged(cts500Frame([0x05, 0x80, 0xab, 0x00, 0x00, 0x00]))
      }
    }

    // Before the fix, the stop() call inside stream() timed out after the device had answered.
    await assert.doesNotReject(() => device.stream(1))
  })

  it("sends CTS500 STOP after stream() and waits for the answer before it closes the link", async (t) => {
    const device = new CTS500()
    const bluetoothDevice = createDeviceMockFromGripDevice(device)
    installWebBluetoothMock(t, new WebBluetoothMock([bluetoothDevice]))

    await device.connect(
      () => undefined,
      (error) => assert.fail(error.message),
    )

    const cts500Service = bluetoothDevice.getServiceMock("0000ffe0-0000-1000-8000-00805f9b34fb")
    const rx = cts500Service.getCharacteristicMock("0000ffe1-0000-1000-8000-00805f9b34fb")
    captureNotifications(device)
    const events = []
    const disconnectGatt = bluetoothDevice.gatt.disconnect.bind(bluetoothDevice.gatt)
    bluetoothDevice.gatt.disconnect = () => {
      events.push("gatt disconnect")
      disconnectGatt()
    }
    device.write = async (_service, _characteristic, value) => {
      events.push(`write ${value[1].toString(16)}`)
      if (value[1] === 0xaa) {
        rx.emitValueChanged(dataView(cts500WeightFrameBytes(1)))
      } else if (value[1] === 0xab) {
        // The real device answers STOP in about 50 ms.
        setTimeout(() => {
          events.push("stop answer")
          rx.emitValueChanged(cts500Frame([0x05, 0x80, 0xab, 0x00, 0x00, 0x00]))
        }, 50)
      }
    }
    t.mock.timers.enable({ apis: ["setTimeout"] })

    await device.stream()
    const disconnect = device.disconnect()
    await new Promise((resolve) => setImmediate(resolve))

    // The link stays up until the device answers STOP.
    assert.deepEqual(events, ["write aa", "write ab"])
    assert.equal(device.isConnected(), true)

    t.mock.timers.tick(50)
    await disconnect

    assert.deepEqual(events, ["write aa", "write ab", "stop answer", "gatt disconnect"])
    assert.equal(device.isConnected(), false)
  })

  it("sends CTS500 STOP before it closes the link when the device uploads from an earlier session", async (t) => {
    const device = new CTS500()
    const bluetoothDevice = createDeviceMockFromGripDevice(device)
    installWebBluetoothMock(t, new WebBluetoothMock([bluetoothDevice]))

    await device.connect(
      () => undefined,
      (error) => assert.fail(error.message),
    )

    const cts500Service = bluetoothDevice.getServiceMock("0000ffe0-0000-1000-8000-00805f9b34fb")
    const rx = cts500Service.getCharacteristicMock("0000ffe1-0000-1000-8000-00805f9b34fb")
    const notifications = captureNotifications(device)
    const events = []
    const disconnectGatt = bluetoothDevice.gatt.disconnect.bind(bluetoothDevice.gatt)
    bluetoothDevice.gatt.disconnect = () => {
      events.push("gatt disconnect")
      disconnectGatt()
    }
    device.write = async (_service, _characteristic, value) => {
      events.push(`write ${value[1].toString(16)}`)
      if (value[1] === 0xab) {
        // The upload goes on until the device handles STOP, so a weight frame arrives before the answer.
        rx.emitValueChanged(dataView(cts500WeightFrameBytes(1)))
        setTimeout(() => {
          events.push("stop answer")
          rx.emitValueChanged(cts500Frame([0x05, 0x80, 0xab, 0x00, 0x00, 0x00]))
        }, 50)
      }
    }
    t.mock.timers.enable({ apis: ["setTimeout"] })

    // The device keeps the upload state across a power cycle, so it sends weight frames before this client sends START.
    rx.emitValueChanged(dataView(cts500WeightFrameBytes(1)))
    rx.emitValueChanged(dataView(cts500WeightFrameBytes(1)))
    assert.equal(notifications.length, 2)

    const disconnect = device.disconnect()
    await new Promise((resolve) => setImmediate(resolve))
    t.mock.timers.tick(50)
    await disconnect

    assert.deepEqual(events, ["write ab", "stop answer", "gatt disconnect"])
    assert.equal(device.isConnected(), false)
  })

  it("closes the CTS500 link after the STOP timeout when the device does not answer", async (t) => {
    const device = new CTS500()
    const bluetoothDevice = createDeviceMockFromGripDevice(device)
    installWebBluetoothMock(t, new WebBluetoothMock([bluetoothDevice]))

    await device.connect(
      () => undefined,
      (error) => assert.fail(error.message),
    )

    const events = []
    const disconnectGatt = bluetoothDevice.gatt.disconnect.bind(bluetoothDevice.gatt)
    bluetoothDevice.gatt.disconnect = () => {
      events.push("gatt disconnect")
      disconnectGatt()
    }
    device.write = async (_service, _characteristic, value) => {
      events.push(`write ${value[1].toString(16)}`)
    }
    t.mock.timers.enable({ apis: ["setTimeout"] })

    const disconnect = device.disconnect()
    // The STOP request starts in a microtask. Let it register its timeout before the clock moves.
    await new Promise((resolve) => setImmediate(resolve))
    assert.deepEqual(events, ["write ab"])
    t.mock.timers.tick(2000)

    await assert.doesNotReject(disconnect)
    assert.deepEqual(events, ["write ab", "gatt disconnect"])
    assert.equal(device.isConnected(), false)
  })

  it("does not send CTS500 STOP when the link is already down", async (t) => {
    const device = new CTS500()
    const bluetoothDevice = createDeviceMockFromGripDevice(device)
    installWebBluetoothMock(t, new WebBluetoothMock([bluetoothDevice]))

    await device.connect(
      () => undefined,
      (error) => assert.fail(error.message),
    )

    t.mock.method(console, "warn", () => undefined)
    const writes = []
    device.write = async (_service, _characteristic, value) => {
      writes.push(value[1])
    }
    t.mock.timers.enable({ apis: ["setTimeout"] })

    // The device drops the link. The gattserverdisconnected handler calls disconnect() itself.
    bluetoothDevice.gatt.disconnect()
    assert.equal(device.isConnected(), false)

    let settled = false
    void Promise.resolve(device.disconnect()).then(() => {
      settled = true
    })
    // The clock stands still, so a wait for a STOP answer keeps the promise pending.
    await new Promise((resolve) => setImmediate(resolve))

    assert.equal(settled, true)
    assert.deepEqual(writes, [])
  })

  it("frees the CTS500 request queue when tare() gets the single weight frame that the device sends", async (t) => {
    const device = new CTS500()
    const bluetoothDevice = createDeviceMockFromGripDevice(device)
    installWebBluetoothMock(t, new WebBluetoothMock([bluetoothDevice]))

    await device.connect(
      () => undefined,
      (error) => assert.fail(error.message),
    )

    const cts500Service = bluetoothDevice.getServiceMock("0000ffe0-0000-1000-8000-00805f9b34fb")
    const rx = cts500Service.getCharacteristicMock("0000ffe1-0000-1000-8000-00805f9b34fb")
    captureNotifications(device)
    const writes = []
    device.write = async (_service, _characteristic, value) => {
      writes.push(value[1])
      if (value[1] === 0xa6) {
        // Captured on hardware: an idle device answers TARE with one weight frame, not with a typed answer or an echo.
        rx.emitValueChanged(cts500Frame([0x05, 0x40, 0x00, 0x00, 0x00, 0x00]))
      } else if (value[1] === 0xc4) {
        rx.emitValueChanged(cts500Frame([0x05, 0x80, 0xc4, 0x00, 0x01, 0x63]))
      }
    }
    // The clock stands still, so only the weight frame can free the queue for the battery request.
    t.mock.timers.enable({ apis: ["setTimeout"] })

    assert.equal(device.tare(), true)
    const battery = device.battery()
    await new Promise((resolve) => setImmediate(resolve))

    assert.deepEqual(writes, [0xa6, 0xc4])
    assert.equal(await battery, "3.55")
  })

  it("frees the CTS500 request queue when tare() gets a typed command response", async (t) => {
    const device = new CTS500()
    const bluetoothDevice = createDeviceMockFromGripDevice(device)
    installWebBluetoothMock(t, new WebBluetoothMock([bluetoothDevice]))

    await device.connect(
      () => undefined,
      (error) => assert.fail(error.message),
    )

    const cts500Service = bluetoothDevice.getServiceMock("0000ffe0-0000-1000-8000-00805f9b34fb")
    const rx = cts500Service.getCharacteristicMock("0000ffe1-0000-1000-8000-00805f9b34fb")
    captureNotifications(device)
    const writes = []
    device.write = async (_service, _characteristic, value) => {
      writes.push(value[1])
      if (value[1] === 0xa6) {
        rx.emitValueChanged(cts500Frame([0x05, 0x80, 0xa6, 0x00, 0x00, 0x00]))
      } else if (value[1] === 0xc4) {
        rx.emitValueChanged(cts500Frame([0x05, 0x80, 0xc4, 0x00, 0x01, 0x63]))
      }
    }
    // The clock stands still, so only the typed tare answer can free the queue for the battery request.
    t.mock.timers.enable({ apis: ["setTimeout"] })

    assert.equal(device.tare(), true)
    const battery = device.battery()
    await new Promise((resolve) => setImmediate(resolve))

    assert.deepEqual(writes, [0xa6, 0xc4])
    assert.equal(await battery, "3.55")
  })

  it("waits for a CTS500 tare acknowledgment even when weight frames are arriving", async (t) => {
    const device = new CTS500()
    const bluetoothDevice = createDeviceMockFromGripDevice(device)
    installWebBluetoothMock(t, new WebBluetoothMock([bluetoothDevice]))

    await device.connect(
      () => undefined,
      (error) => assert.fail(error.message),
    )

    const cts500Service = bluetoothDevice.getServiceMock("0000ffe0-0000-1000-8000-00805f9b34fb")
    const rx = cts500Service.getCharacteristicMock("0000ffe1-0000-1000-8000-00805f9b34fb")
    captureNotifications(device)
    const writes = []
    device.write = async (_service, _characteristic, value) => {
      writes.push(value[1])
      if (value[1] === 0xaa) {
        rx.emitValueChanged(dataView(cts500WeightFrameBytes(1)))
      } else if (value[1] === 0xc4) {
        rx.emitValueChanged(cts500Frame([0x05, 0x80, 0xc4, 0x00, 0x01, 0x63]))
      }
    }
    t.mock.timers.enable({ apis: ["setTimeout"] })

    await device.stream()
    const responses = []
    device.writeCallback = (response) => {
      responses.push(response)
    }

    assert.equal(device.tare(), true)
    const battery = device.battery()
    await new Promise((resolve) => setImmediate(resolve))
    rx.emitValueChanged(dataView(cts500WeightFrameBytes(1)))
    await new Promise((resolve) => setImmediate(resolve))
    assert.deepEqual(writes, [0xaa, 0xa6])
    assert.deepEqual(responses, ["1.00"])

    rx.emitValueChanged(cts500Frame([0x05, 0x80, 0xa6, 0x00, 0x00, 0x00]))
    assert.equal(await battery, "3.55")
    assert.deepEqual(writes, [0xaa, 0xa6, 0xc4])
  })

  it("keeps the raw bytes of unmatched CTS500 typed replies", () => {
    const device = new CTS500()
    const responses = []

    device.writeCallback = (response) => {
      responses.push(response)
    }

    device.handleNotifications(cts500Frame([0x05, 0x80, 0xa4, 0x20, 0x3a, 0x96]))
    device.handleNotifications(cts500Frame([0x05, 0x80, 0xab, 0x00, 0x00, 0x00]))

    assert.deepEqual(responses, ["05 80 A4 20 3A 96 19", "05 80 AB 00 00 00 30"])
  })

  it("warns when the device does not confirm the CTS500 tare() command", async (t) => {
    const device = new CTS500()
    const bluetoothDevice = createDeviceMockFromGripDevice(device)
    installWebBluetoothMock(t, new WebBluetoothMock([bluetoothDevice]))

    await device.connect(
      () => undefined,
      (error) => assert.fail(error.message),
    )

    device.write = async () => undefined
    const error = t.mock.method(console, "error", () => undefined)
    const warn = t.mock.method(console, "warn", () => undefined)
    t.mock.timers.enable({ apis: ["setTimeout"] })

    assert.equal(device.tare(), true)
    // The tare request starts in a microtask. Let it register its timeout before the clock moves.
    await new Promise((resolve) => setImmediate(resolve))
    t.mock.timers.tick(2000)
    await new Promise((resolve) => setImmediate(resolve))

    assert.equal(warn.mock.calls.length, 1)
    assert.match(String(warn.mock.calls[0].arguments[0]), /tare/)
    assert.equal(error.mock.calls.length, 0)
  })

  it("rejects CTS500 stop() with a CTS500TimeoutError that names the command", async (t) => {
    const device = new CTS500()
    device.write = async () => undefined
    t.mock.timers.enable({ apis: ["setTimeout"] })

    const stop = device.stop()
    // The stop request starts in a microtask. Let it register its timeout before the clock moves.
    await new Promise((resolve) => setImmediate(resolve))
    t.mock.timers.tick(2000)

    await assert.rejects(stop, (error) => {
      assert.equal(error.name, "CTS500TimeoutError")
      assert.ok(error.message.startsWith("Timed out waiting for CTS500 response"))
      assert.match(error.message, /0xAB/)
      assert.doesNotMatch(error.message, /repair/)
      return true
    })
  })

  it("resolves CTS500 setSamplingRate() when the device sends no answer", async (t) => {
    const device = new CTS500()
    device.write = async () => undefined
    t.mock.timers.enable({ apis: ["setTimeout"] })

    const setSamplingRate = device.setSamplingRate(80)
    await new Promise((resolve) => setImmediate(resolve))
    t.mock.timers.tick(2000)

    await assert.doesNotReject(setSamplingRate)
  })

  it("rejects CTS500 setSamplingRate() on an error that is not a timeout", async () => {
    const device = new CTS500()
    device.write = async () => {
      throw new Error("write failed")
    }

    await assert.rejects(() => device.setSamplingRate(80), /write failed/)
  })

  it("rejects a CTS500 command whose write fails without an unhandled rejection", async (t) => {
    const device = new CTS500()
    const unhandled = []
    const onUnhandled = (reason) => unhandled.push(reason)
    process.on("unhandledRejection", onUnhandled)
    t.after(() => process.off("unhandledRejection", onUnhandled))
    device.write = async () => {
      throw new Error("write failed")
    }

    await assert.rejects(() => device.battery(), /write failed/)
    // Node reports an unhandled rejection after the microtask queue drains.
    await new Promise((resolve) => setImmediate(resolve))

    assert.deepEqual(unhandled, [])
  })

  it("rejects a slow CTS500 write with a timeout without an unhandled rejection", async (t) => {
    const device = new CTS500()
    const unhandled = []
    const onUnhandled = (reason) => unhandled.push(reason)
    process.on("unhandledRejection", onUnhandled)
    t.after(() => process.off("unhandledRejection", onUnhandled))
    t.mock.timers.enable({ apis: ["setTimeout"] })
    // The write outlasts the 2000 ms response timeout, so the timeout fires while the write is still pending.
    device.write = () => new Promise((resolve) => setTimeout(resolve, 3000))

    const battery = device.battery()
    await new Promise((resolve) => setImmediate(resolve))
    t.mock.timers.tick(2000)
    await new Promise((resolve) => setImmediate(resolve))
    t.mock.timers.tick(1000)

    await assert.rejects(battery, { name: "CTS500TimeoutError" })
    assert.deepEqual(unhandled, [])
  })

  it("sends the mapped CTS500 baud rate payload without a console warning", async (t) => {
    const device = new CTS500()
    const writes = []
    device.write = async (_service, _characteristic, value) => {
      writes.push([...value])
      device.handleNotifications(dataView(value))
    }
    const warn = t.mock.method(console, "warn", () => undefined)

    await device.setBaudRate(19200)

    // The baud rate 19200 maps to the payload byte 0x01.
    assert.deepEqual(writes, [[0x05, 0xc0, 0x00, 0x00, 0x01, 0xc6]])
    assert.equal(warn.mock.calls.length, 0)
  })

  it("parses PB-700BT RPM notifications", () => {
    const device = new PB700BT()
    const notifications = captureNotifications(device)

    device.handleNotifications(uint32BePacket([4000, 42]))

    assert.equal(notifications.length, 1)
    assert.equal(notifications[0].current, 10000)
    assert.equal(notifications[0].peak, 10000)
    assert.equal(notifications[0].mean, 10000)
    assert.equal(notifications[0].min, 10000)
    assert.equal(notifications[0].performance.packetIndex, 1)
    assert.equal(notifications[0].performance.sampleIndex, 1)
  })

  it("parses Motherboard calibrated distribution packets", () => {
    const device = new Motherboard()
    const notifications = captureNotifications(device)

    device.calibrationData = [
      [
        [0, 0, 0],
        [1, 100, 100],
      ],
      [
        [0, 0, 0],
        [1, 100, 100],
      ],
      [
        [0, 0, 0],
        [1, 100, 100],
      ],
      [
        [0, 0, 0],
        [1, 100, 100],
      ],
    ]

    device.handleNotifications(textView("01002C010A0000ECFFFFE2FFFF000000\n"))

    assert.equal(notifications.length, 1)
    assert.equal(notifications[0].current, 60)
    assert.equal(notifications[0].peak, 60)
    assert.equal(notifications[0].mean, 60)
    assert.equal(notifications[0].min, 60)
    assert.equal(notifications[0].performance.packetIndex, 1)
    assert.equal(notifications[0].performance.sampleIndex, 1)
    assert.equal(notifications[0].performance.samplesPerPacket, 3)

    assertAlmostEqual(notifications[0].distribution.left.current, 10)
    assertAlmostEqual(notifications[0].distribution.center.current, 20)
    assertAlmostEqual(notifications[0].distribution.right.current, 30)
  })

  it("tracks Motherboard per-zone session minimums across packets", () => {
    const device = new Motherboard()
    const notifications = captureNotifications(device)

    device.calibrationData = [
      [
        [0, 0, 0],
        [1, 100, 100],
      ],
      [
        [0, 0, 0],
        [1, 100, 100],
      ],
      [
        [0, 0, 0],
        [1, 100, 100],
      ],
      [
        [0, 0, 0],
        [1, 100, 100],
      ],
    ]

    // left: 10 -> 5 -> 20, center: 20 -> 10 -> 40, right: 30 -> 15 -> 60
    device.handleNotifications(textView("01002C010A0000ECFFFFE2FFFF000000\n"))
    device.handleNotifications(textView("02002C01050000F6FFFFF1FFFF000000\n"))
    device.handleNotifications(textView("03002C01140000D8FFFFC4FFFF000000\n"))

    assert.equal(notifications.length, 3)
    const left = notifications[2].distribution.left
    assertAlmostEqual(left.current, 20)
    assertAlmostEqual(left.peak, 20)
    // The minimum was seen in the second packet, not the latest one
    assertAlmostEqual(left.min, 5)
    assertAlmostEqual(left.mean, (10 + 5 + 20) / 3)

    const center = notifications[2].distribution.center
    assertAlmostEqual(center.peak, 40)
    assertAlmostEqual(center.min, 10)
  })

  it("resets Motherboard session stats when a new stream starts", async () => {
    const device = new Motherboard()
    const notifications = captureNotifications(device)

    device.calibrationData = [
      [
        [0, 0, 0],
        [1, 100, 100],
      ],
      [
        [0, 0, 0],
        [1, 100, 100],
      ],
      [
        [0, 0, 0],
        [1, 100, 100],
      ],
      [
        [0, 0, 0],
        [1, 100, 100],
      ],
    ]

    device.handleNotifications(textView("01002C01140000D8FFFFC4FFFF000000\n"))
    assert.equal(notifications[0].peak, 120)

    // Start a new streaming session without reconnecting
    device.write = async () => undefined
    await device.stream()

    device.handleNotifications(textView("01002C010A0000ECFFFFE2FFFF000000\n"))

    const measurement = notifications[1]
    // Stats from the previous session must not leak into the new one
    assert.equal(measurement.current, 60)
    assert.equal(measurement.peak, 60)
    assert.equal(measurement.mean, 60)
    assert.equal(measurement.min, 60)
    assertAlmostEqual(measurement.distribution.left.peak, 10)
    assertAlmostEqual(measurement.distribution.left.min, 10)
  })

  it("runs Motherboard pull-up callbacks from live force packets", (t) => {
    const device = new Motherboard()
    const notifications = captureNotifications(device)
    const pullups = []
    const trace = threeRepPullupTrace()
    const startedAt = 1_000_000
    let now = startedAt

    t.mock.method(Date, "now", () => now)

    device.calibrationData = [
      [
        [0, 0, 0],
        [1, 1000, 1000],
      ],
      [
        [0, 0, 0],
        [1, 1000, 1000],
      ],
      [
        [0, 0, 0],
        [1, 1000, 1000],
      ],
      [
        [0, 0, 0],
        [1, 1000, 1000],
      ],
    ]

    device.pullup((index) => {
      pullups.push(index)
    })

    trace.forEach((sample, index) => {
      now = startedAt + sample.elapsedMs
      device.handleNotifications(textView(motherboardPacket(index + 1, sample.force)))
    })

    assert.equal(pullups.length, 3)
    assert.deepEqual(pullups, [1, 2, 3])
    assert.equal(notifications.length, trace.length)
  })

  it("finalizes a pending Motherboard pull-up callback when streaming stops", async (t) => {
    const device = new Motherboard()
    captureNotifications(device)
    const pullups = []
    const trace = threeRepPullupTrace({ unloadTail: false })
    const writes = []
    const startedAt = 2_000_000
    let now = startedAt

    t.mock.method(Date, "now", () => now)

    device.calibrationData = [
      [
        [0, 0, 0],
        [1, 1000, 1000],
      ],
      [
        [0, 0, 0],
        [1, 1000, 1000],
      ],
      [
        [0, 0, 0],
        [1, 1000, 1000],
      ],
      [
        [0, 0, 0],
        [1, 1000, 1000],
      ],
    ]

    device.write = async (_serviceId, _characteristicId, message) => {
      writes.push(message)
    }
    device.pullup((index) => {
      pullups.push(index)
    })

    trace.forEach((sample, index) => {
      now = startedAt + sample.elapsedMs
      device.handleNotifications(textView(motherboardPacket(index + 1, sample.force)))
    })

    assert.equal(pullups.length, 2)

    await device.stop()

    assert.deepEqual(writes, [device.commands.STOP_WEIGHT_MEAS])
    assert.deepEqual(pullups, [1, 2, 3])
  })
})
