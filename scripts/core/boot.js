import * as coreCache from "./cache/index.js";
import * as coreEngine from "./engine/index.js";
import * as coreServer from "./server/index.js";
import * as coreContext from "./context/index.js";
const core = {
    cache: coreCache,
    context: coreContext,
    engine: coreEngine,
    server: coreServer
};
import * as linkage from "../linkage/index.js";
import * as locale from "../locale/index.js";
import * as theme from "../theme/index.js";
import { initializeCache as initializeMediaCache } from "./cache/media.js";
import { minify } from "terser";
import { promises as fs } from "fs";
import path from "path";
import * as config from "../../config.js";
import { initialize as initializeLocaleCache } from "../helper/localize.js";
import hook from "../hook/index.js";
import { initializeResource } from "./cache/core.js";

let maintanceMode = false;
const maintenanceStatus = {
    active: maintanceMode,
    progress: 0,
    processed: {
        theme: false,
        cache: false,
        locale: false,
        extension: false
    },
    started_at: new Date(),
    updated_at: new Date()
};

/**
 * executes the boot sequence of the whole app
 * @returns {Promise<void>}
 */
async function execute() {
    referenceTime = performance.now();
    setMaintenanceMode(true);
    setMaintenanceStatus();

    await theme.active.initializeConfig();
    await theme.active.initializeExtensionConfig();
    await theme.active.initializeExtensionToDatabase();
    logPerformance("extension");

    buildCache();

    // settings are necessary e.g. for session initialization
    await initializeResource("setting");
    logPerformance("setting");

    // settings are necessary e.g. for session initialization
    await initializeResource("collection");
    logPerformance("collection");

    await core.cache.theme.initialize();
    logPerformance("theme cache");
    await initializeResource("template");
    core.engine.initializeFrontend();
    logPerformance("engine");
    setMaintenanceStatus("theme");
}

/**
 * (re)builds the core cache, spins up all necessary servers and resets the system status
 * @returns {Promise<void>}
 */
async function buildCache() {
    try {
        // ----------
        // caches
        // ----------
        core.cache.session.clear();
        core.cache.core.clear();
        // theme
        await core.cache.core.initialize();
        setMaintenanceStatus("cache");
        logPerformance("core cache");
        await locale.dictionary.index();
        logPerformance("locale");
        initializeMediaCache();
        await initializeLocaleCache();
        setMaintenanceStatus("locale");
        logPerformance("helper");
        await core.server.ssh.create();
        // client scripts
        const clientScripts = await fs.readdir(
            path.join(
                config.app.root,
                config.app.runtime.path,
                config.app.runtime.directory
            )
        );
        const regexExtension = /(?<!\.min)\.js$/gm;
        for (const script of clientScripts) {
            if (!regexExtension.test(script)) {
                continue;
            }
            const filePath = path.join(
                config.app.root,
                config.app.runtime.path,
                config.app.runtime.directory,
                script
            );
            const scriptContent = await fs.readFile(filePath, {
                encoding: "utf-8"
            });
            const { code } = await minify(scriptContent);
            if (!code) {
                continue;
            }
            await fs.writeFile(
                filePath.replace(regexExtension, ".min.js"),
                code,
                {
                    encoding: "utf-8"
                }
            );
        }
        logPerformance("client scripts", "minified");
        linkage.client.initialize();
        logPerformance("linkage", "initialized");
        const extension = core.cache.core.get("extension");
        const extensionAll = await theme.active.getExtension();
        if (extension) {
            for (const item of extension) {
                if (!item.config.setting?.core?.callback?.boot) {
                    continue;
                }
                extensionAll[item.code][item.config.setting.core.callback.boot](
                    await core.context.shared.get(null, "frontend")
                );
            }
        }
        setMaintenanceStatus("extension");
        try {
            await hook["setup/complete"]();
        } catch (error) {}
        core.cache.session.clear();
        setMaintenanceMode(false);
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {boolean} active
 */
function setMaintenanceMode(active) {
    maintanceMode = active;
    console.log(`[scripts/core/boot] set maintenance mode to ${active}`);
}

/**
 *
 * @param {"theme" | "cache" | "locale" | "extension"} [processCompleted]
 */
function setMaintenanceStatus(processCompleted) {
    if (processCompleted && processCompleted in maintenanceStatus.processed) {
        maintenanceStatus.processed[processCompleted] = true;
    }
    const totalProcesses = Object.keys(maintenanceStatus.processed).length;
    let doneProcesses = 0;
    for (const key in maintenanceStatus.processed) {
        if (!maintenanceStatus.processed[key]) {
            continue;
        }
        doneProcesses++;
    }
    const progress = doneProcesses / totalProcesses;
    if (progress === 0) {
        maintenanceStatus.started_at = new Date();
    }
    maintenanceStatus.updated_at = new Date();
}

let referenceTime;
/**
 *
 * @param {string} resource
 * @param {string} [action]
 */
function logPerformance(resource, action) {
    const executionTime = performance.now() - referenceTime;
    console.log(
        `[scripts/core/boot] ${resource} ${action ?? "cached"} within ${executionTime.toFixed(2)} ms`
    );
    referenceTime = performance.now();
}

export { execute, maintanceMode, maintenanceStatus };
