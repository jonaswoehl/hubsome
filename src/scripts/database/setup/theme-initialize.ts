/**
 * reads the content/themes directory and initializes all valid themes to the database that are not initialized yet
 */

import fs from "fs/promises";
import path from "path";
import AdmZip from "adm-zip";

import * as config from "@src/config.js";
import database from "@src/scripts/database/index.js";
import hook from "@src/scripts/hook/index.js";

const directoryContent = await fs.readdir(config.app.theme.path_absolute);
const currentThemes = await database.theme.all.get();
if (currentThemes) {
    for (const item of currentThemes) {
        await database.theme.shared.extend(item);
    }
}
for (const directoryName of directoryContent) {
    const themePath = path.join(config.app.theme.path_absolute, directoryName);
    if (!(await fs.stat(themePath)).isDirectory()) {
        continue;
    }
    if (
        currentThemes?.some(function (item) {
            return item.file.name === directoryName;
        })
    ) {
        console.log(`theme '${directoryName}' already initialized`);
        continue;
    }
    const zip = new AdmZip();
    zip.addLocalFolder(themePath);
    await hook["file/theme/create"](zip.toBuffer(), "setup");
    console.log(`theme '${directoryName}' initialized successfully`);
}
