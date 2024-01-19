import * as coreCache from "./cache/index.js";
import * as coreEngine from "./engine/index.js";
import * as coreServer from "./server/index.js";
const core = {
    cache: coreCache,
    engine: coreEngine,
    server: coreServer
}
import * as linkage from "../linkage/index.js";
import * as locale from "../locale/index.js";
import * as theme from "../theme/index.js";
import { initializeCache as initializeMediaCache } from "../helper/media.js";
import { minify } from "terser";
import { promises as fs } from "fs";
import path from "path";
import * as config from "../../config.js";
import { initialize as initializeLocaleCache } from "../helper/localize.js";
import hook from "../hook/index.js";

async function execute() {
    try {
        referenceTime = performance.now();
        // ----------
        // caches
        // ----------
        // session
        core.cache.session.clear();
        // core
        core.cache.core.clear();
        await theme.active.initializeConfig();
        await theme.active.initializeExtensionConfig();
        await theme.active.initializeExtensionToDatabase();
        await core.cache.core.initialize();
        logPerformance("core cache");
        await locale.dictionary.index();
        logPerformance("locale");
        // theme
        await core.cache.theme.initialize();
        logPerformance("theme cache");
        logPerformance("extension");
        core.engine.initializeFrontend();
        logPerformance("engine");
        initializeMediaCache();
        await initializeLocaleCache();
        logPerformance("helper");
        await core.server.ssh.create();
        // client scripts
        const clientScripts = await fs.readdir(path.join(config.app.root, config.app.client.path, config.app.client.directory));
        const regexExtension = /(?<!\.min)\.js$/gm;
        for (const script of clientScripts) {
            if (!regexExtension.test(script)) {
                continue
            }
            const filePath = path.join(config.app.root, config.app.client.path, config.app.client.directory, script);
            const scriptContent = await fs.readFile(filePath, {
                encoding: "utf-8"
            });
            const { code } = await minify(scriptContent);
            await fs.writeFile(filePath.replace(regexExtension, ".min.js"), code, {
                encoding: "utf-8"
            })
        }
        logPerformance("client scripts", "minified");
        linkage.client.initialize();
        logPerformance("linkage", "initialized");
        const extension = core.cache.core.get("extension");
        const extensionAll = await theme.active.getExtension();
        if (extension) {
            for (const item of extension) {
                if (!item.config.setting?.core?.callback?.boot) {
                    continue
                }
                extensionAll[item.code][item.config.setting.core.callback.boot]()
            }
        }
        try {
            await hook["setup/complete"]();
        } catch(error) {
            console.log(`switching into setup mode due to error: ${error}`)
        }
        return
    } catch(error) {
        throw error
    }
}

let referenceTime;
function logPerformance(resource, action) {
    const executionTime = performance.now() - referenceTime;
    console.log(`[scripts/core/boot] ${resource} ${action ?? "cached"} within ${executionTime.toFixed(2)} ms`);
    referenceTime = performance.now()
}

export { execute }