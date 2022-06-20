import fs from "fs";
import path from "path";

export default function(filename, content) {
  fs.writeFileSync("debug/" + filename + ".json", JSON.stringify(content, null, "\t"));
  return;
}
