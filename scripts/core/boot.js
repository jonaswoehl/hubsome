import * as coreCache from "./cache/index.js";
import * as coreEngine from "./engine/index.js";
import * as coreServer from "./server/index.js";
import * as coreContext from "./context/index.js";
const core = {
    cache: coreCache,
    context: coreContext,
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
import { initializeDatabaseSetting } from "./cache/core.js";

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
    started_at: null,
    updated_at: null
}

async function execute() {
    referenceTime = performance.now();
    setMaintenanceMode(true);
    setMaintenanceStatus();
    await theme.active.initializeConfig();
    await theme.active.initializeExtensionConfig();
    await theme.active.initializeExtensionToDatabase();
    logPerformance("extension");
    await core.cache.theme.initialize();
    setMaintenanceStatus("theme");
    logPerformance("theme cache");
    core.engine.initializeFrontend();
    logPerformance("engine");
    buildCache();
    // settings are necessary e.g. for session initialization
    await initializeDatabaseSetting();
    logPerformance("setting");
}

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
                extensionAll[item.code][item.config.setting.core.callback.boot](await core.context.shared.get(null, "frontend"))
            }
        }
        setMaintenanceStatus("extension");
        try {
            await hook["setup/complete"]();
        } catch(error) {
            console.log(`switching into setup mode due to error: ${error}`)
        }
        core.cache.session.clear();
        setMaintenanceMode(false);
        return
    } catch(error) {
        console.log(error)
        throw error
    }
}

function setMaintenanceMode(active) {
    maintanceMode = active;
    console.log(`[scripts/core/boot] set maintenance mode to ${active}`);
    return true
}

function setMaintenanceStatus(processCompleted) {
    if (processCompleted && processCompleted in maintenanceStatus.processed) {
        maintenanceStatus.processed[processCompleted] = true;
    }
    const totalProcesses = Object.keys(maintenanceStatus.processed).length;
    let doneProcesses = 0;
    for (const key in maintenanceStatus.processed) {
        if (!maintenanceStatus.processed[key]) {
            continue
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
function logPerformance(resource, action) {
    const executionTime = performance.now() - referenceTime;
    console.log(`[scripts/core/boot] ${resource} ${action ?? "cached"} within ${executionTime.toFixed(2)} ms`);
    referenceTime = performance.now()
}

export { 
    execute,
    maintanceMode,
    maintenanceStatus
}