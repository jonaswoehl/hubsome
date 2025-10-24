import type { Extension } from "@types";

import path from "path";

import * as config from "@src/config.js";
import core from "@src/scripts/core/index.js";

export async function get(extensionId: string): Promise<Extension> {
    const themeActive = core.cache.theme.get("data");
    if (!themeActive) {
        throw "no active theme found";
    }
    const extensionAll = await import(path.join(config.app.theme.path_absolute, themeActive.file.name, "extensions/index.js"))
    if (extensionId in extensionAll === false) {
        throw "extension not found";
    }
    return extensionAll[extensionId];
}
