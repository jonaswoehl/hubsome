import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import pg from "pg";

import * as config from "@src/config.js";
import connection, { connectionOptions } from "@src/scripts/database/setup/connection.js";
import core from "@src/scripts/core/index.js";

/**
 * several instances of hubsome on one database (`APP_CLUSTER`): each one keeps its data in memory, so one that writes
 * tells the others by `NOTIFY` of postgres which resources changed, and they read them anew. an instance that lost its
 * connection reads everything anew once it is back, as it may have missed something.
 *
 * the requests of a session have to reach the same instance (sticky sessions of the load balancer): the listeners of a page
 * and its socket live in the memory of the instance that rendered it. see docs/operations.md
 */
const channel = "hubsome_cache";
const instanceId = randomUUID();

/** what belongs to one instance only, or to nothing in the cache */
const ignored = new Set(["listener", "guest", "extension"]);

/** a change of these reaches further than their own items */
const structural = new Set(["*", "setting", "resource", "field", "theme"]);

/** the longest message postgres takes is 8000 bytes */
const payloadMax = 7000;

/** set while the cache is written because of a message, which is not announced again */
const applying = new AsyncLocalStorage<true>();

/**
 * the resources the contexts of the website and of the api keys do not read (see route/context.ts) but for their carts,
 * unless the member access opens them - a change of these alone rebuilds the contexts of the backend only, as on the
 * instance that wrote it. a cart changes with every click of a shop, a token with every signin
 */
const backendOnly = new Set(["cart", "order", "token"]);

/** how long a message waits while the instance boots, in milliseconds - the boot may have read the resource before it changed */
const bootRetry = 1000;

type Message = { 
    from?: string; 
    resource?: string[]; 
    rename?: [string, string][]; 
    background_job?: string 
};

let listening = false;
const outgoing = new Set<string>();
const outgoingRename: [string, string][] = [];
let outgoingTimer: NodeJS.Timeout | null = null;
const incoming = new Set<string>();
const incomingRename: [string, string][] = [];
let incomingTimer: NodeJS.Timeout | null = null;
let applyingNow: Promise<void> = Promise.resolve();

/** 
 * tells the other instances that a resource changed - also for what is kept outside of the core cache (`member_access`) 
 */
export function announce(resource: string): void {
    if (!config.app.cluster || applying.getStore() || core.boot.maintenanceMode || ignored.has(resource)) {
        return;
    }
    outgoing.add(resource);
    // a hook writes several resources one after the other - one message for all of them
    outgoingTimer ??= setTimeout(async function () {
        outgoingTimer = null;
        const resources = [...outgoing];
        const rename = outgoingRename.splice(0);
        outgoing.clear();
        const payload = JSON.stringify({ from: instanceId, resource: resources, rename } satisfies Message);
        try {
            await connection.query("SELECT pg_notify($1, $2)", [channel, Buffer.byteLength(payload) > payloadMax ? JSON.stringify({ from: instanceId, resource: ["*"], rename } satisfies Message) : payload]);
        } catch (error) {
            console.error("[cluster] the other instances were not told about a change", resources, error);
        }
    }, 50);
}

/**
 * tells the other instances that the code of a resource changed - they read everything anew and keep the accounts of a
 * resource on the member template signed in (`renameResource` of session/registry.ts), as this one did
 */
export function announceRename(from: string, to: string): void {
    if (!config.app.cluster || applying.getStore() || core.boot.maintenanceMode) {
        return;
    }
    outgoingRename.push([from, to]);
    announce("*");
}

const backgroundJobCallback = new Set<(uuid: string) => void>();

/**
 * tells the other instances that a background job changed - its user may have a page open there
 */
export function announceBackgroundJob(uuid: string): void {
    if (config.app.cluster) {
        connection.query("SELECT pg_notify($1, $2)", [channel, JSON.stringify({ from: instanceId, background_job: uuid } satisfies Message)])
            .catch(error => console.error("[cluster] the other instances were not told about a background job", error));
    }
}

/**
 * calls back for a background job that changed on another instance
 */
export function onBackgroundJobAnnounced(callback: (uuid: string) => void): void {
    backgroundJobCallback.add(callback);
}

function receive(payload: string | undefined): void {
    try {
        const message = JSON.parse(payload ?? "") as Message;
        if (message.from !== instanceId && typeof message.background_job === "string") {
            for (const callback of backgroundJobCallback) {
                callback(message.background_job);
            }
            return;
        }
        if (message.from === instanceId || !Array.isArray(message.resource)) {
            return;
        }
        for (const resource of message.resource) {
            incoming.add(resource);
        }
        for (const item of Array.isArray(message.rename) ? message.rename : []) {
            if (Array.isArray(item) && typeof item[0] === "string" && typeof item[1] === "string") {
                incomingRename.push([item[0], item[1]]);
            }
        }
    } catch {
        // a message of something else on the channel
        return;
    }
    scheduleApply();
}

function scheduleApply(delay = 150): void {
    incomingTimer ??= setTimeout(function () {
        incomingTimer = null;
        const resources = new Set(incoming);
        const rename = incomingRename.splice(0);
        incoming.clear();
        // one after the other - two at the same time would write the cache in turns
        applyingNow = applyingNow.then(() => applying.run(true, () => apply(resources, rename))).catch(error => console.error("[cluster] a change of another instance was not taken over", error));
    }, delay);
}

async function apply(resources: Set<string>, rename: [string, string][]): Promise<void> {
    if (resources.size === 0 && rename.length === 0) {
        return;
    }
    if (core.boot.maintenanceMode) {
        // the boot may have read a resource before it changed - taken over once the boot is done, merged with what
        // arrives in the meantime
        for (const resource of resources) {
            incoming.add(resource);
        }
        incomingRename.unshift(...rename);
        scheduleApply(bootRetry);
        return;
    }
    const { initialize: initializeLocale } = await import("@src/scripts/helper/localize.js");
    const { isMemberAccessResource, loadMemberAccessAdmin } = await import("@src/scripts/member-access/rules.js");
    if (rename.length > 0) {
        const { renameResource: renameSessionResource } = await import("@src/scripts/session/registry.js");
        for (const [from, to] of rename) {
            renameSessionResource(from, to);
            core.cache.core.cache.delete(from);
        }
        // the resources are read last otherwise, and what links to them does not find them - see hook/resource/rename.ts
        await core.cache.core.initializeResourceDefinition();
    }
    if (resources.has("theme")) {
        const { applyActiveTheme } = await import("@src/scripts/hook/theme/set-active.js");
        await applyActiveTheme();
    }
    if (resources.has("*") || resources.has("member_access")) {
        await loadMemberAccessAdmin();
    }
    if ([...resources].some(resource => structural.has(resource))) {
        await core.cache.core.initialize();
        await initializeLocale();
    } else {
        for (const resource of resources) {
            if (resource !== "member_access") {
                await core.cache.core.initializeResource(resource);
            }
        }
        if (resources.has("locale")) {
            await core.cache.core.buildLocaleCache();
            await initializeLocale();
        }
    }
    // the partials made in the backend - their content is compiled again with the settings of the editor as well
    if (["*", "template", "setting"].some(resource => resources.has(resource))) {
        core.engine.initializeFrontend();
    }
    if (resources.has("*") || resources.has("cart")) {
        // a rebuild leaves the cart of the issuer as it is - set by the hooks of the carts on the instance that wrote it
        core.cache.session.refreshCart();
    }
    if ([...resources].every(resource => backendOnly.has(resource) && !isMemberAccessResource(resource))) {
        await core.cache.session.rebuild("backend");
    } else {
        await core.cache.session.rebuild();
    }
}

/** 
 * listens for the changes of the other instances - with `APP_CLUSTER` only. a lost connection is made again 
 */
export async function start(): Promise<void> {
    if (!config.app.cluster || listening) {
        return;
    }
    listening = true;
    core.cache.core.onChange(announce);
    let lost = false;
    const connect = async function (): Promise<void> {
        const client = new pg.Client({ ...connectionOptions, ssl: config.database.connection.ssl });
        let ended = false;
        const reconnect = (error?: unknown) => {
            if (ended) {
                return;
            }
            ended = true;
            lost = true;
            console.warn("[cluster] the connection for the changes of the other instances is lost - trying again", error ?? "");
            client.end().catch(() => {});
            setTimeout(() => void connect(), 2000);
        };
        client.on("error", reconnect);
        client.on("end", () => reconnect());
        client.on("notification", message => receive(message.payload));
        try {
            await client.connect();
            await client.query(`LISTEN ${channel}`);
            if (lost) {
                lost = false;
                incoming.add("*");
                scheduleApply();
            }
            console.log(`[cluster] instance ${instanceId} listens for the changes of the others`);
        } catch (error) {
            reconnect(error);
        }
    };
    await connect();
}
