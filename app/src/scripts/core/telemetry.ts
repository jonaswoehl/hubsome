import type { Setting, Theme } from "@src/types/index.js";

import crypto from "crypto";
import fs from "fs";

import * as config from "@src/config.js";
import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import connection from "@src/scripts/database/setup/connection.js";
import locale from "@src/scripts/locale/index.js";

/**
 * the anonymous heartbeat of an instance: once a day, every instance tells hubsome.dev that it runs, so the
 * maintainer knows how many instances there are and which versions they run - one that has not sent a heartbeat
 * for 30 days counts as inactive there.
 *
 * on by default. `HUBSOME_TELEMETRY=false` switches it off: no id is created and nothing is sent.
 * `HUBSOME_TELEMETRY_URL` sends it elsewhere, e.g. to a local website to try it out
 */

const urlDefault = "https://hubsome.dev/api/telemetry/heartbeat";

/** the first heartbeat after a start - a while later, so an instance that restarts over and over sends little */
const delayFirstMin = 60 * 1000;
const delayFirstMax = 10 * 60 * 1000;

/** a day, give or take an hour - so the instances do not all send at the same moment */
const interval = 24 * 60 * 60 * 1000;
const intervalJitter = 60 * 60 * 1000;

const timeout = 5000;

export interface TelemetryPayload {
    /** the version of this payload - the website refuses one it does not know */
    schema: 1;
    id: string;
    version: string;
    node: string;
    /** the major version of postgres, e.g. 18 - null when it can not be read */
    postgres: number | null;
    /** `image`: the official image (`HUBSOME_IMAGE`), `container`: another container, `source`: anything else */
    install: "image" | "container" | "source";
    /** the architecture of the processor as node names it, e.g. `x64` or `arm64` */
    arch: string;
    setup: boolean;
    /**
     * the active theme - its name and version only when its config.json allows it (`setting.telemetry`), both null
     * otherwise. null without a theme
     */
    theme: {
        name: string | null;
        version: string | null;
    } | null;
    /** whether a feature is in use - an active item of it exists */
    feature: {
        /** the types of the active ai instances, e.g. `anthropic` - never their address, key or model */
        ai_type: string[];
        ai: boolean;
        commerce: boolean;
        membership: boolean;
        webhook: boolean;
    };
    /** the codes of the languages the instance offers, e.g. `de`, `en` */
    language: string[];
    /** exact counts */
    usage: {
        user: number;
        member: number;
        page: number;
        post: number;
        resource: number;
        extension: number;
        language: number;
    };
}

/**
 * the timer of the heartbeat, kept beyond a reload of the module - so a second start never runs two of them
 */
const timerKey = Symbol.for("hubsome.telemetry.timer");
type TimerHolder = { [timerKey]?: ReturnType<typeof setTimeout> | null };

function clearTimer(): void {
    const holder = globalThis as TimerHolder;
    if (holder[timerKey]) {
        clearTimeout(holder[timerKey]);
    }
    holder[timerKey] = null;
}

function setTimer(callback: () => void, delay: number): void {
    clearTimer();
    const timer = setTimeout(callback, delay);
    // a pending heartbeat never keeps the process alive
    timer.unref?.();
    (globalThis as TimerHolder)[timerKey] = timer;
}

function isFalse(value: string | undefined): boolean {
    return ["false", "0", "no", "off"].includes(String(value ?? "").trim().toLowerCase());
}

function isTrue(value: string | undefined): boolean {
    return ["true", "1", "yes", "on"].includes(String(value ?? "").trim().toLowerCase());
}

/** whether this instance sends its heartbeat - see the top of this file */
export function isTelemetryEnabled(): boolean {
    return !isFalse(process.env.HUBSOME_TELEMETRY);
}

function getUrl(): string {
    return process.env.HUBSOME_TELEMETRY_URL?.trim() || urlDefault;
}

/** the theme as the heartbeat names it - by name only when it allows it, see the top of this file */
export function toTheme(theme: Pick<Theme, "name" | "version" | "config"> | null | undefined): TelemetryPayload["theme"] {
    if (!theme) {
        return null;
    }
    if (theme.config?.setting?.telemetry !== true) {
        return { name: null, version: null };
    }
    return {
        name: typeof theme.name === "string" ? theme.name : null,
        version: typeof theme.version === "string" ? theme.version : null
    };
}

function getAll<T>(resource: string): T[] {
    const items = core.cache.core.get<T>(resource);
    return Array.isArray(items) ? items : [];
}

function count(resource: string): number {
    return getAll(resource).length;
}

function hasActive(resource: string): boolean {
    return getAll<{ active?: boolean }>(resource).some(item => item.active === true);
}

/** how hubsome runs - see `TelemetryPayload` */
export function getInstall(): TelemetryPayload["install"] {
    if (isTrue(process.env.HUBSOME_IMAGE)) {
        return "image";
    }
    // docker and podman leave these files in every container
    if (fs.existsSync("/.dockerenv") || fs.existsSync("/run/.containerenv")) {
        return "container";
    }
    return "source";
}

/** the major version of postgres, read once - it does not change while the instance runs */
let postgresMajor: number | null | undefined;

async function getPostgresMajor(): Promise<number | null> {
    if (postgresMajor !== undefined) {
        return postgresMajor;
    }
    try {
        const result = await connection.query<{ server_version_num: string }>("SHOW server_version_num");
        const number = parseInt(result.rows[0]?.server_version_num ?? "", 10);
        postgresMajor = Number.isInteger(number) && number > 0 ? Math.floor(number / 10000) : null;
    } catch {
        // asked again with the next heartbeat
        return null;
    }
    return postgresMajor;
}

/** the types of the active ai instances, each once and sorted */
function getAiType(): string[] {
    const type = getAll<{ active?: boolean; type?: unknown }>("ai_instance")
        .filter(item => item.active === true && typeof item.type === "string")
        .map(item => item.type as string);
    return [...new Set(type)].sort();
}

/** the random id of this instance - created on the first heartbeat */
async function getInstanceId(): Promise<string> {
    const existing = core.cache.core.get<Setting>("setting")?.core.status.telemetry?.instance_id;
    if (typeof existing === "string" && existing.length > 0) {
        return existing;
    }
    // the cache may be behind the database, e.g. right after a restore - the stored one wins
    const stored = (await database.setting.core.status.get()).telemetry?.instance_id;
    if (typeof stored === "string" && stored.length > 0) {
        return stored;
    }
    const id = crypto.randomUUID();
    await database.setting.core.status.updateTelemetryInstanceId(id);
    await core.cache.core.initializeResource("setting");
    return id;
}

/** what the heartbeat sends - see the top of this file */
export async function getTelemetryPayload(): Promise<TelemetryPayload> {
    const setting = core.cache.core.get<Setting>("setting");
    return {
        schema: 1,
        id: await getInstanceId(),
        version: config.app.version,
        node: process.versions.node,
        postgres: await getPostgresMajor(),
        install: getInstall(),
        arch: process.arch,
        setup: setting?.core.status.setup.complete === true,
        theme: toTheme(core.cache.theme.get("data")),
        feature: {
            ai_type: getAiType(),
            ai: hasActive("ai_instance"),
            commerce: hasActive("payment_method"),
            membership: count("membership") > 0,
            webhook: hasActive("webhook")
        },
        language: [...new Set(locale.request.getSupported())].sort(),
        usage: {
            user: count("user"),
            member: count("member"),
            page: count("page"),
            post: count("post"),
            resource: count("resource"),
            extension: getAll<{ active?: boolean }>("extension").filter(item => item.active === true).length,
            language: locale.request.getSupported().length
        }
    };
}

/** sends the heartbeat once - a failure is not retried, the next one comes a day later anyway */
async function send(): Promise<void> {
    const payload = await getTelemetryPayload();
    const response = await fetch(getUrl(), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeout)
    });
    if (!response.ok && config.app.log_level === "debug") {
        console.warn(`[scripts/core/telemetry] the heartbeat was answered with ${response.status}`);
    }
}

/**
 * on the start: the first heartbeat a few minutes later, then once a day - nothing at all with
 * `HUBSOME_TELEMETRY=false`
 */
export function start(): void {
    clearTimer();
    if (!isTelemetryEnabled()) {
        return;
    }
    console.log(`[scripts/core/telemetry] this instance sends an anonymous heartbeat to ${new URL(getUrl()).host} once a day - switch it off with HUBSOME_TELEMETRY=false`);
    const schedule = function (delay: number) {
        setTimer(async function () {
            try {
                await send();
            } catch (error) {
                if (config.app.log_level === "debug") {
                    console.warn("[scripts/core/telemetry] the heartbeat could not be sent", error);
                }
            }
            schedule(interval + (Math.random() * 2 - 1) * intervalJitter);
        }, delay);
    };
    schedule(delayFirstMin + Math.random() * (delayFirstMax - delayFirstMin));
}
