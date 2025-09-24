import type { ResourceUUID } from "@src/types/index.js";

import express from "express";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import theme from "@src/scripts/theme/index.js";

export default async function (themeUuid: ResourceUUID): Promise<void> {
    await database.theme.all.setActive(false);
    await database.theme.data.setActive(themeUuid, true);
    await core.cache.core.initializeResource("theme");
    await theme.active.initializeConfig();
    await theme.active.initializeExtensionConfig();
    await theme.active.initializeExtensionToDatabase();
    await core.cache.theme.initialize();
    core.engine.initializeFrontend();
    await core.cache.session.rebuild();
    const { app } = await import("../../../index.js");
    const themeData = core.cache.theme.get("data");
    if (!themeData) {
        throw "can not find active theme data";
    }
    app.use("/assets", express.static(`dist/content/themes/${themeData.name}`));
}
