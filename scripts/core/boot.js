import * as coreCache from "./cache/index.js";
const core = {
    cache: coreCache
}
import * as locale from "../locale/index.js";
import * as database from "../database/index.js";
import { promises as fs } from "fs";
import path from "path";
import * as config from "../../config.js";
import * as ssh2 from "../ssh2/index.js";

function execute() {
    return new Promise(async function(resolve, reject) {
        try {
            const t1 = performance.now();
            // caches
            await cacheInitialization();
            const t2 = performance.now() - t1;
            console.log(`[performance/boot] cache initialized within ${t2.toFixed(2)} ms`)
            // extensions
            await extensionInitialization();
            const t3 = performance.now() - t2;
            console.log(`[performance/boot] extensions initialized within ${t3.toFixed(2)} ms`)
            // locales
            await localeIndexing();
            const t4 = performance.now() - t3;
            console.log(`[performance/boot] locales initialized within ${t4.toFixed(2)} ms`);
            // theme
            const t5 = performance.now() - t4;
            await themeIndexing();
            console.log(`[performance/boot] themes initialized within ${t5.toFixed(2)} ms`);
            // ssh2
            ssh2.startServer();
            resolve();
        } catch(error) {
            console.log(`error booting: ${error}`)
            reject(error)
        }
    })
}

function extensionInitialization() {
    return new Promise(async function(resolve, reject) {
        try {
            const pathDirectory = path.join(config.app.root, "content/themes/partner.elaskon.de-theme/extensions/");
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

function cacheInitialization() {
    return new Promise(async function(resolve, reject) {
        try {
            core.cache.session.clear();
            core.cache.core.clear();
            await core.cache.core.initialize();
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function localeIndexing() {
    return new Promise(async function(resolve, reject) {
        try {
            await locale.dictionary.index();
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function themeIndexing() {
    return new Promise(async function(resolve, reject) {
        try {
            await core.cache.theme.initialize();
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

export { execute }