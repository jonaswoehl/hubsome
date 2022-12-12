import * as coreCache from "./cache/index.js";
const core = {
    cache: coreCache
}
import * as locale from "../locale/index.js";
import * as database from "../database/index.js";
import { promises as fs } from "fs";
import path from "path";
import * as config from "../../config.js";
import { initializeCache as initializeMediaCache } from "../helper/media.js"
import * as ssh2 from "../ssh2/index.js";

function execute() {
    return new Promise(async function(resolve, reject) {
        try {
            referenceTime = performance.now();
            // ----------
            // caches
            // ----------
            // session
            core.cache.session.clear();
            // core
            core.cache.core.clear();
            await core.cache.core.initialize();
            logPerformance("core cache");
            // theme
            await core.cache.theme.initialize();
            logPerformance("theme cache");
            await extensionInitialization();
            logPerformance("extension");
            initializeMediaCache();
            logPerformance("helper");
            // ----------
            // locales
            // ----------
            await locale.dictionary.index();
            logPerformance("locale");
            // ssh2
            ssh2.startServer();
            resolve();
        } catch(error) {
            console.log(`error booting: ${error}`)
            reject(error)
        }
    })
}

let referenceTime;
function logPerformance(resource) {
    const executionTime = performance.now() - referenceTime;
    console.log(`[scripts/core/boot] ${resource} cached within ${executionTime.toFixed(2)} ms`);
}

function extensionInitialization() {
    return new Promise(async function(resolve, reject) {
        try {
            const themeActive = core.cache.theme.get("data");
            if (themeActive === null) {
                throw "no active theme found"
            }
            const pathDirectory = path.join(config.app.root, `content/themes/${themeActive.file.name}/extensions/`);
            // get the extensions in the directory
            const extensionDirectory = await fs.readdir(pathDirectory);
            // iterate over the extensions
            extensionDirectory.map(async function(extensionItem) {
                try {
                    // construct the path of the expected config.json
                    const configPath = path.join(pathDirectory, extensionItem, "config.json");
                    // check if the file exists
                    // if not, an error is thrown
                    await fs.access(configPath);
                    // read the content of the config.json
                    const configContent = await fs.readFile(configPath);
                    // parse the content to json
                    const config = JSON.parse(configContent);
                    // try to insert the extension to the database
                    // if it already exists, an error is thrown
                    await database.extension.data.create(extensionItem, config.information.name, config.information.version, config, null, true);
                } catch(error) {}
            });
            resolve()
        } catch(error) {
            reject(error)
        }
    })
}

export { execute }