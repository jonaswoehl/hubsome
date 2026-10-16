import type { ThemeRaw } from "@src/types/index.js";

import fs from "fs/promises";
import path from "path";
import AdmZip from "adm-zip";

import * as config from "@src/config.js";
import database from "@src/scripts/database/index.js";
import hook from "@src/scripts/hook/index.js";

/**
 * registers every theme of the content/themes directory that is not registered yet
 * @returns the registered themes including the ones registered before
 */
export async function registerThemes(options?: { log?: boolean }): Promise<ThemeRaw[]> {
    const log = (message: string) => options?.log && console.log(message);
    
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
        if (themesCurrent.some(item => item.file?.name === directoryName)) {
            log(`theme '${directoryName}' already initialized`);
            continue;
        }
        const zip = new AdmZip();
        zip.addLocalFolder(themePath);
        await hook["file/theme/create"](zip.toBuffer(), "setup");
        log(`theme '${directoryName}' initialized successfully`);
    }
    const themes = await database.theme.all.get() ?? [];
    for (const item of themes) {
        await database.theme.shared.extend(item);
    }
    return themes;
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
    const themes = await registerThemes();
    const theme = themes.find(item => item.file?.name === themeName);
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
