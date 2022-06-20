// --------------------------------------------------
// converts a file size in bytes into the appropriate format
// --------------------------------------------------
import * as shared from "../shared/index.js";

export default function(byteSize) {
  let megaByte = byteSize / (1024 * 1024);
  // default
  let fileSizeConverted = megaByte;
  let unit = "mb";
  if (megaByte > 1024) {
    fileSizeConverted = megaByte / 1024;
    unit = "gb";
  } else if (megaByte < 1 ) {
    fileSizeConverted = megaByte * 1024;
    unit = "kb";
  }
  return fileSizeConverted.toFixed(2) + " " + unit;
}
