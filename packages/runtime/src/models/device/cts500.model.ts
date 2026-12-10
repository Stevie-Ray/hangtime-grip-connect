import { CTS500 as CTS500Base } from "@hangtime/grip-connect"
import process from "node:process"
import { bluetooth, type Bluetooth } from "webbluetooth"
import { writeDownloadFile } from "../../download.js"

/**
 * Represents the Huaying Scales CTS-300/CTS-500 smart training scales.
 * {@link https://www.huaying-scales.com/}
 */
export class CTS500 extends CTS500Base {
  override download = async (format: "csv" | "json" | "xml" = "csv"): Promise<void> => {
    let content = ""

    if (format === "csv") {
      content = this.downloadToCSV()
    } else if (format === "json") {
      content = this.downloadToJSON()
    } else if (format === "xml") {
      content = this.downloadToXML()
    }

    return writeDownloadFile(format, content)
  }

  protected override async getBluetooth(): Promise<Bluetooth> {
    if (typeof process !== "undefined" && process.versions?.node) {
      return bluetooth
    }

    throw new Error("Bluetooth not available.")
  }
}
