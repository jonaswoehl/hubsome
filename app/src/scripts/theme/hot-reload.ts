import fs from "node:fs";
import path from "node:path";

import * as config from "@src/config.js";
import core from "@src/scripts/core/index.js";
import { clientSocket } from "@src/scripts/socket/connection.js";

/**
 * shows a change of a file of the theme in every open page of the website at once (`APP_HOT_RELOAD`, for the development of
 * a theme): a stylesheet is swapped without a reload, a view or a script reloads the page. code that runs on the server
 * (listeners, helpers, extensions, config.json) is loaded once by node - hubsome has to be restarted for it
 */
export type HotReloadKind = "style" | "reload" | "restart";

/**
 * what a changed file of the theme needs, by its path in the theme - null for one that shows nothing
 */
export function getKind(filePath: string): HotReloadKind | null {
    const file = filePath.split(path.sep).join("/");
    if (/(^|\/)(node_modules|\.[^/]*)(\/|$)|~$|\.(swp|tmp)$|(^|\/)\d+$/.test(file)) {
        return null;
    }
    if (file.startsWith("assets/")) {
        return file.endsWith(".css") ? "style" : "reload";
    }
    if (file.startsWith("views/")) {
        return "reload";
    }
    if (/^(extensions|helpers|listeners)\//.test(file)) {
        // the views and content files of an extension are read when they are rendered
        return /\.(m?js|json)$/.test(file) ? "restart" : "reload";
    }
    return file === "config.json" ? "restart" : null;
}

let watcher: fs.FSWatcher | null = null;
let watched: string | null = null;

function send(kind: "style" | "reload", file: string[]): void {
    for (const socket of clientSocket.values()) {
        try {
            socket.emit("@hubsome/theme/change", { status: "success", data: { kind, file } });
        } catch {
            // a page that was closed in the meantime
        }
    }
}

/**
 * watches the active theme - called again after another one was activated
 */
export function startHotReload(): void {
    const theme = core.cache.theme.get("data");
    if (!config.app.hot_reload || !theme) {
        return;
    }
    const directory = path.join(config.app.root, config.app.theme.path, config.app.theme.directory, theme.file.name);
    if (watched === directory) {
        return;
    }
    watcher?.close();
    const pending = new Set<string>();
    let timer: NodeJS.Timeout | null = null;
    const flush = async function (): Promise<void> {
        timer = null;
        const files = [...pending];
        pending.clear();
        const kind = new Map(files.map(file => [file, getKind(file)]));
        const restart = files.filter(file => kind.get(file) === "restart");
        if (restart.length > 0) {
            console.log(`[hot-reload] ${restart.join(", ")} changed - restart hubsome to load it`);
        }
        const reload = files.filter(file => kind.get(file) === "reload");
        if (reload.length > 0) {
            if (reload.some(file => file.startsWith("views"))) {
                // a new view or partial, and the ones that are compiled already
                await core.cache.theme.initialize();
                core.engine.initializeFrontend();
            }
            send("reload", reload);
            return;
        }
        const style = files.filter(file => kind.get(file) === "style");
        if (style.length > 0) {
            send("style", style.map(file => file.split(path.sep).join("/")));
        }
    };
    try {
        watcher = fs.watch(directory, { recursive: true }, function (_event, file) {
            if (!file || !getKind(file)) {
                return;
            }
            pending.add(file);
            // an editor writes a file in several steps, and may write several files at once
            timer ??= setTimeout(() => void flush().catch(error => console.error("[hot-reload]", error)), 120);
        });
        watcher.on("error", error => console.error("[hot-reload]", error));
        watched = directory;
        console.log(`[hot-reload] watches the theme ${theme.file.name}`);
    } catch (error) {
        console.error("[hot-reload] the theme can not be watched", error);
    }
}
