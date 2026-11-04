import fs from "fs/promises";
import path from "path";

import core from "@src/scripts/core/index.js";
import linkage from "@src/scripts/linkage/index.js";
import locale from "@src/scripts/locale/index.js";
import theme from "@src/scripts/theme/index.js";
import shared from "@src/scripts/shared/index.js";
import * as config from "@src/config.js";
import { initialize as initializeLocaleCache } from "../helper/localize.js";
import hook from "@src/scripts/hook/index.js";
import { clearEventHandlerRegistered } from "@src/scripts/webhook/handler.js";
import * as issuer from "@src/scripts/database/setup/issuer.js";
import { clearAppClientRegistered } from "@src/scripts/session/app-client.js";
import { clearMemberAccessExtension, loadMemberAccessAdmin } from "@src/scripts/member-access/rules.js";
import { clearMemberAccessValidator } from "@src/scripts/member-access/validator.js";
import { clearMemberAccessContext } from "@src/scripts/member-access/context.js";

export let maintenanceMode = false;

type MaintenanceProcessResource = "theme" | "cache" | "locale" | "extension";

type MaintenanceStatus = {
    active: boolean;
    progress: number;
    processed: {
        [x in MaintenanceProcessResource]: boolean;
    };
    started_at: Date;
    updated_at: Date;
};

export const maintenanceStatus: MaintenanceStatus = {
    active: maintenanceMode,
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
 */
export async function execute(): Promise<void> {
    referenceTime = performance.now();
    setMaintenanceMode(true);
    setMaintenanceStatus();

    try {
        await issuer.ensure();
    } catch (error) {
        console.log("[scripts/core/boot] unable to set up the issuer resource columns", error);
    }
    logPerformance("issuer", "initialized");

    // before the theme is read, as this may change which one is active
    try {
        await theme.initialize.activateInitialTheme();
    } catch (error) {
        console.log("[scripts/core/boot] unable to activate the theme of APP_THEME", error);
    }
    await theme.active.initializeConfig();
    await theme.active.initializeExtensionConfig();
    await theme.active.initializeExtensionToDatabase();
    logPerformance("extension");

    buildCache();

    // settings are necessary e.g. for session initialization
    await core.cache.core.initializeResource("setting");
    logPerformance("setting");

    // settings are necessary e.g. for session initialization
    await core.cache.core.initializeResource("collection");
    logPerformance("collection");

    await core.cache.theme.initialize();
    logPerformance("theme cache");
    await core.cache.core.initializeResource("template");
    core.engine.initializeFrontend();
    logPerformance("engine");
    setMaintenanceStatus("theme");
}

/**
 * (re)builds the core cache, spins up all necessary servers and resets the system status
 */
async function buildCache(): Promise<void> {
    // ----------
    // caches
    // ----------
    core.cache.session.clear();
    core.cache.core.clear();
    // theme
    await core.cache.core.initialize();
    // the rules an admin set - those of the extensions follow when they are initialized, below
    await loadMemberAccessAdmin();
    setMaintenanceStatus("cache");
    logPerformance("core cache");
    await locale.dictionary.index();
    logPerformance("locale");
    core.cache.theme.initialize();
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
        await fs.writeFile(
            filePath.replace(regexExtension, ".min.js"),
            scriptContent ? await shared.minify.minifyJS(scriptContent) : "",
            {
                encoding: "utf-8"
            }
        );
    }
    logPerformance("client scripts", "minified");
    linkage.client.initialize();
    logPerformance("linkage", "initialized");
    const extensionAll = await theme.active.getExtension();
    theme.active.clearApiCustomEndpointRegistered();
    theme.active.clearApiInfoRegistered();
    clearAppClientRegistered();
    clearMemberAccessExtension();
    clearMemberAccessValidator();
    clearMemberAccessContext();
    theme.active.clearHttpRouteRegistered();
    clearEventHandlerRegistered();
    for (const key in extensionAll) {
        if (!extensionAll[key]?.init) {
            continue
        }
        await extensionAll[key].init(
            await core.context.shared.get(null, "frontend", key)
        )
    };
    // the extensions declared their rules just now - nothing evaluated before holds
    clearMemberAccessContext();
    setMaintenanceStatus("extension");
    try {
        await hook["setup/complete"]();
    } catch (error) {}
    core.cache.session.clear();
    setMaintenanceMode(false);
}

function setMaintenanceMode(active: boolean) {
    maintenanceMode = active;
    console.log(`[scripts/core/boot] set maintenance mode to ${active}`);
}

function setMaintenanceStatus(processCompleted?: MaintenanceProcessResource) {
    if (processCompleted && processCompleted in maintenanceStatus.processed) {
        // Here, we assert that processCompleted is a valid key
        maintenanceStatus.processed[
            processCompleted as MaintenanceProcessResource
        ] = true;
    }

    const totalProcesses = Object.keys(maintenanceStatus.processed).length;
    let doneProcesses = 0;
    for (const key in maintenanceStatus.processed) {
        if (!maintenanceStatus.processed[key as MaintenanceProcessResource]) {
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

let referenceTime: number;

function logPerformance(resource: string, action?: string) {
    const executionTime = performance.now() - referenceTime;
    console.log(
        `[scripts/core/boot] ${resource} ${action ?? "cached"} within ${executionTime.toFixed(2)} ms`
    );
    referenceTime = performance.now();
}
