import * as coreCache from "./cache/index.js";
import * as coreEngine from "./engine/index.js";
const core = {
    cache: coreCache,
    engine: coreEngine
}
import * as locale from "../locale/index.js";
import * as theme from "../theme/index.js";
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
            await theme.active.initializeExtensionToDatabase();
            logPerformance("extension");
            core.engine.initializeFrontend();
            logPerformance("engine");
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

export { execute }