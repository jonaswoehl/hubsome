import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import linkage from "@src/scripts/linkage/index.js";
import locale from "@src/scripts/locale/index.js";
import theme from "@src/scripts/theme/index.js";
import { warmAssets } from "@src/scripts/shared/asset-version.js";
import { initialize as initializeLocaleCache } from "../helper/localize.js";
import hook from "@src/scripts/hook/index.js";
import { clearEventHandlerRegistered } from "@src/scripts/webhook/handler.js";
import { clearToolRegistered } from "@src/scripts/ai/tool/catalog.js";
import { clearSearchSourceRegistered } from "@src/scripts/search/entry.js";
import * as issuer from "@src/scripts/database/setup/issuer.js";
import { clearAppClientRegistered } from "@src/scripts/session/app-client.js";
import { clearMemberAccessExtension, loadMemberAccessAdmin } from "@src/scripts/member-access/rules.js";
import { clearMemberAccessValidator } from "@src/scripts/member-access/validator.js";
import { clearMemberDeleteHandler } from "@src/scripts/hook/member/delete-handler.js";
import { clearMemberExportHandler } from "@src/scripts/hook/member/export-handler.js";
import { clearMemberAccessContext } from "@src/scripts/member-access/context.js";
import { clearEditorCardRegistered, hasEditorCardRegistered } from "@src/scripts/editor/editor-card.js";
import { clearEditorPatternRegistered } from "@src/scripts/editor/pattern.js";
import { clearExtensionScheduleJob } from "@src/scripts/core/schedule_job/registry.js";
import { clearExtensionBackgroundJob } from "@src/scripts/core/background_job/registry.js";
import { startHotReload } from "@src/scripts/theme/hot-reload.js";
import { startRedirectWatch } from "@src/scripts/route/redirect-watch.js";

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
    // the extensions write terms while they are initialized - every language needs its column by then
    await database.locale.data.updateLanguageAvailable();
    core.cache.theme.initialize();
    await initializeLocaleCache();
    setMaintenanceStatus("locale");
    logPerformance("helper");
    // the stylesheets and scripts of the backend, the theme and the client runtime, minified ahead in the background
    // while MINIFY is on - served from memory under their own url
    for (const environment of ["backend", "frontend", "runtime"] as const) {
        warmAssets(environment).catch(error => console.warn(`can not minify the assets of the ${environment}: ${error}`));
    }
    linkage.client.initialize();
    logPerformance("linkage", "initialized");
    const extensionAll = await theme.active.getExtension();
    theme.active.clearApiCustomEndpointRegistered();
    theme.active.clearApiInfoRegistered();
    clearAppClientRegistered();
    clearMemberAccessExtension();
    clearMemberAccessValidator();
    clearMemberDeleteHandler();
    clearMemberExportHandler();
    clearMemberAccessContext();
    theme.active.clearHttpRouteRegistered();
    clearEventHandlerRegistered();
    clearToolRegistered();
    clearSearchSourceRegistered();
    clearEditorCardRegistered();
    clearEditorPatternRegistered();
    clearExtensionScheduleJob();
    clearExtensionBackgroundJob();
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
    // the content of pages, posts and the descriptions was compiled above, before the cards of the extensions were
    // there - their cards would be left out until each item is saved again
    if (hasEditorCardRegistered()) {
        await core.cache.core.initialize();
        // the partials made in the backend are registered with their compiled content
        core.engine.initializeFrontend();
        logPerformance("core cache", "rebuilt with the cards of the extensions");
    }
    // the terms of the content are known once it holds the cards of the extensions - indexed before, the translations of
    // their texts would be removed as unused
    await locale.dictionary.index();
    logPerformance("locale", "indexed");
    setMaintenanceStatus("extension");
    try {
        await hook["setup/complete"]();
    } catch (error) {}
    core.cache.session.clear();
    startRedirectWatch();
    startHotReload();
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
