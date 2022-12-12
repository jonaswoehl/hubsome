import path from "path";
import { promises as fs } from "fs";
import NodeCache from "node-cache";
const cache = new NodeCache();
import * as database from "../../database/index.js";

import * as config from "../../../config.js";

function get(key) {
    try {
        const cacheTheme = cache.get(key);
        if (cacheTheme === undefined) {
            return null
        } else {
            return cacheTheme
        }
    } catch(error) {
        throw error
    }
}

function clear() {
    try {
            cache.flushAll();
            return true
        } catch(error) {
            throw error
        }
}

function initialize() {
    return new Promise(async function(resolve, reject) {
        try {
            const themeActive = await database.theme.data.getActive();
            if (themeActive === null) {
                throw "no active theme found"
            }
            await database.theme.shared.extend(themeActive);
            const themeDirectory = path.join(config.app.root, config.app.theme.path, config.app.theme.directory, themeActive.file.name);
            const themeViewDirectory = path.join(themeDirectory, "views");
            themeActive.file.path_absolute = themeDirectory;
            try {
                await fs.access(themeViewDirectory)
            } catch(error) {
                throw `can not access path ${themeViewDirectory}`
            }
            // ----------
            // views
            // ----------
            const themeDirectoryContent = await fs.readdir(themeViewDirectory);
            const view = [];
            const regex = /\.hbs$/gm;
            for (const fileItem of themeDirectoryContent) {
                if (regex.test(fileItem)) {
                    view.push(fileItem.replace(regex, ""))
                }
            }
            cache.set("view", view);
            // ----------
            // data
            // ----------
            cache.set("data", themeActive);
            resolve()
        } catch(error) {
            reject(`[core/cache] initializeTheme() error: ${error}`)
        }
    })
}

export {cache, get, clear, initialize}