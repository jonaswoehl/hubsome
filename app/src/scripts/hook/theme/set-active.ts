import type { ResourceUUID } from "@src/types/index.js";

import express from "express";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { isEditorCardStyleActive } from "@src/scripts/editor/editor-card.js";
import theme from "@src/scripts/theme/index.js";
import { startHotReload } from "@src/scripts/theme/hot-reload.js";
import { warmAssets } from "@src/scripts/shared/asset-version.js";

export default async function (themeUuid: ResourceUUID): Promise<void> {
    await database.theme.all.setActive(false);
    await database.theme.data.setActive(themeUuid, true);
    await applyActiveTheme();
}

/**
 * takes the theme that is active in the database over - also on the other instances of a cluster, see core/cluster/sync.ts
 */
export async function applyActiveTheme(): Promise<void> {
    const style = isEditorCardStyleActive();
    await theme.active.initializeConfig();
    await theme.active.initializeExtensionConfig();
    await theme.active.initializeExtensionToDatabase();
    // after the config.json files are taken over, which change both
    await core.cache.core.initializeResource("theme");
    await core.cache.core.initializeResource("extension");
    await core.cache.theme.initialize();
    // the css of the content holds the basic styles of its cards, unless the theme has its own
    if (isEditorCardStyleActive() !== style) {
        await core.cache.core.initialize();
    }
    core.engine.initializeFrontend();
    await core.cache.session.rebuild();
    startHotReload();
    // the stylesheets and scripts of the new theme, minified ahead in the background
    warmAssets("frontend").catch(error => console.warn(`can not minify the assets of the theme: ${error}`));
    const { app } = await import("../../../index.js");
    const themeData = core.cache.theme.get("data");
    if (!themeData) {
        throw "can not find active theme data";
    }
    app.use("/assets", express.static(`content/themes/${themeData.name}`));
}
