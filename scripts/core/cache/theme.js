import path from "path";
import { promises as fs } from "fs";
import NodeCache from "node-cache";
const cache = new NodeCache();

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
            const themeDirectory = path.join(config.app.root, config.app.theme.path, config.app.theme.directory, "partner.elaskon.de-theme", "views");
            try {
                await fs.access(themeDirectory)
            } catch(error) {
                throw `can not access path ${themeDirectory}`
            }
            const themeDirectoryContent = await fs.readdir(themeDirectory);
            const view = [];
            const regex = /\.hbs$/gm;
            for (const fileItem of themeDirectoryContent) {
                if (regex.test(fileItem)) {
                    view.push(fileItem.replace(regex, ""))
                }
            }
            cache.set("view", view)
            resolve()
        } catch(error) {
            reject(`[core/cache] initializeTheme() error: ${error}`)
        }
    })
}

export {cache, get, clear, initialize}