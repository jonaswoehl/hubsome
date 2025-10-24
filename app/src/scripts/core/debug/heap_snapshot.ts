import { getHeapSnapshot } from "node:v8";
import fs from "fs";
import path from "path";
import * as v8 from "v8";

import * as config from "@src/config.js";

const snapshotStream = getHeapSnapshot();
const fileName = path.join(
    config.app.root,
    config.app.debug.path,
    config.app.debug.directory,
    `${Date.now()}.heapsnapshot`
);

const fileStream = fs.createWriteStream(fileName);
snapshotStream.pipe(fileStream);
fileStream.on("finish", function () {
    console.log(v8.getHeapStatistics());
    console.log(`wrote snapshot stream to ${fileName}`);
});
