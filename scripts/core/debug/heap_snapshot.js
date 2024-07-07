import { writeHeapSnapshot, getHeapSnapshot } from "node:v8";
import fs from "fs";
import * as config from "../../../config.js";
import path from "path";
const snapshotStream = getHeapSnapshot();
const fileName = path.join(config.app.root, config.app.debug.path, config.app.debug.directory, `${Date.now()}.heapsnapshot`);

import * as v8 from "v8";

const fileStream = fs.createWriteStream(fileName);
snapshotStream.pipe(fileStream);
fileStream.on("finish", function() {
    console.log(`wrote snapshot stream to ${fileName}`)
    console.log(process.memoryUsage())
    console.log(v8.getHeapCodeStatistics())

})