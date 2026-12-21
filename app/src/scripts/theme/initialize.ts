import type { ResourceUUID, ThemeRaw } from "@src/types/index.js";

import fs from "fs/promises";
import path from "path";
import AdmZip from "adm-zip";

import * as config from "@src/config.js";
import database from "@src/scripts/database/index.js";
import hook from "@src/scripts/hook/index.js";
import { getDirectoryName } from "./update.js";

/**
 * the directory name a theme of content/themes is registered under - the one derived from its config.json,
 */
async function getRegisteredName(directoryName: string): Promise<string> {
    try {
        const themeConfig = JSON.parse(
            await fs.readFile(path.join(config.app.theme.path_absolute, directoryName, "config.json"), "utf8")
        );
        return getDirectoryName(themeConfig);
    } catch (error) {
        return directoryName;
    }
}

type RegisterThemeOptions = { 
    log?: boolean;
    /* the user the new themes are created by - "setup" by default */
    created_by?: ResourceUUID | null;
}

/**
 * registers every theme of the content/themes directory that is not registered yet - by `npm run theme:initialize`
 * and by the theme page of the backend (listener setting/theme/initialize)
 * @returns the registered themes including the ones registered before, and the directory names of the new ones
 */
export async function registerThemes(options?: RegisterThemeOptions): Promise<{ themes: ThemeRaw[], registered: string[] }> {
    const log = (message: string) => options?.log && console.log(message);
    const registered: string[] = [];
    
    const directoryContent = await fs.readdir(config.app.theme.path_absolute);
    const themesCurrent = await database.theme.all.get() ?? [];
    for (const item of themesCurrent) {
        await database.theme.shared.extend(item);
    }
    for (const directoryName of directoryContent) {
        const themePath = path.join(config.app.theme.path_absolute, directoryName);
        if (!(await fs.stat(themePath)).isDirectory()) {
            continue;
        }
        // registering extracts a theme into the directory named after its config.json (e.g. "My Theme" into
        // my-theme), while the default theme is inserted with the database under its own directory name
        const registeredName = await getRegisteredName(directoryName);
        if (themesCurrent.some(item => item.file?.name === directoryName || item.file?.name === registeredName)) {
            log(`theme '${directoryName}' already initialized`);
            continue;
        }
        const zip = new AdmZip();
        zip.addLocalFolder(themePath);
        await hook["file/theme/create"](zip.toBuffer(), options?.created_by ?? "setup");
        registered.push(directoryName);
        log(`theme '${directoryName}' initialized successfully`);
    }
    const themes = await database.theme.all.get() ?? [];
    for (const item of themes) {
        await database.theme.shared.extend(item);
    }
    return { themes, registered };
}

/**
 * activates the theme named in the env variable `APP_THEME` (its directory name in content/themes) as long as the setup is not complete
 */
export async function activateInitialTheme(): Promise<void> {
    const themeName = config.app.theme.initial;
    if (!themeName) {
        return;
    }
    const status = await database.setting.core.status.get();
    if (status.setup.complete) {
        return;
    }
    const { themes } = await registerThemes();
    // APP_THEME names the directory in content/themes, the theme may be registered under another one
    const registeredName = await getRegisteredName(themeName);
    const theme = themes.find(item => item.file?.name === registeredName || item.file?.name === themeName);
    if (!theme) {
        console.log(`[scripts/theme/initialize] theme '${themeName}' of APP_THEME not found in ${config.app.theme.path_absolute}`);
        return;
    }
    if (theme.active) {
        return;
    }
    await database.theme.all.setActive(false);
    await database.theme.data.setActive(theme.uuid, true);
    console.log(`[scripts/theme/initialize] activated theme '${themeName}' of APP_THEME for the setup`);
}
