import { AsyncLocalStorage } from "node:async_hooks";
import crypto from "node:crypto";

/**
 * the content security policy of the pages: a script only runs with the nonce of the request - so one that got into a page
 * by a gap (a value that was not escaped) does not. the nonce is put into the `<script>` tags of the templates before they
 * are compiled (`withNonce`), never into a page that is rendered: what a value brings along has none. a script with it may
 * load others (`strict-dynamic`), e.g. the ones of a payment provider
 */
export const cspMode = ["off", "report", "enforce"] as const;
export type CspMode = (typeof cspMode)[number];

/** the policy of a setting from before that has none: the backend is protected, the website is not (a theme may bring scripts it blocks) */
export const cspDefault: { backend: CspMode; frontend: CspMode } = { backend: "enforce", frontend: "off" };

/** where the browser sends what the policy blocked (or would block) */
export const cspReportPath = "/csp-report";

const storage = new AsyncLocalStorage<{ nonce: string }>();

/**
 * runs a request with a nonce of its own - everything rendered in it finds it
 */
export function runWithNonce<T>(run: (nonce: string) => T): T {
    const nonce = crypto.randomBytes(16).toString("base64");
    return storage.run({ nonce }, () => run(nonce));
}

/**
 * ` nonce="…"` for a script tag that is written by code - nothing outside of a request, e.g. in a mail
 */
export function getNonceAttribute(): string {
    const nonce = storage.getStore()?.nonce;
    return nonce ? ` nonce="${nonce}"` : "";
}

/** the helper the script tags of a template ask for the nonce, see `withNonce` */
export const nonceHelperName = "cspNonce";

/**
 * the source of a template with the nonce in its script tags - not those that have one already
 */
export function withNonce(source: string): string {
    return source.includes("<script") ? source.replace(/<script(?=[\s>])(?![^>]*\snonce=)/g, `<script{{{${nonceHelperName}}}}`) : source;
}

/**
 * the scripts hubsome puts into the html of a description - known ones, allowed by their hash as that html has no
 * nonce. in the order they were last made: the html of an item is made anew whenever it is read into the cache, so a
 * script of the current content is renewed while one of a version edited since falls out first
 */
const scriptHash = new Set<string>();

/** how many hashes the policy names at most - every one makes the header longer */
const scriptHashMax = 50;

export function allowScript(script: string): void {
    const hash = `'sha256-${crypto.createHash("sha256").update(script).digest("base64")}'`;
    scriptHash.delete(hash);
    scriptHash.add(hash);
    if (scriptHash.size > scriptHashMax) {
        scriptHash.delete(scriptHash.values().next().value as string);
    }
}

export function getPolicy(option: { target: "backend" | "frontend"; nonce: string; host: string }): string {
    const { target, nonce, host } = option;
    const socket = /^[\w.:[\]-]+$/.test(host) ? ` wss://${host} ws://${host}` : "";
    const script = `script-src 'nonce-${nonce}' ${[...scriptHash].join(" ")}${scriptHash.size > 0 ? " " : ""}'strict-dynamic'`;
    const directive = target === "backend"
        ? [
            "default-src 'self'",
            script,
            // inline styles are everywhere (style attributes, the styles of the views)
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: blob: https: http:",
            "font-src 'self' data:",
            `connect-src 'self'${socket}`,
            "media-src 'self' blob: https:",
            // the preview of the theme, a video in the editor
            "frame-src 'self' blob: https:",
            "worker-src 'self' blob:",
            "frame-ancestors 'self'"
        ]
        : [
            "default-src 'self' https: data: blob:",
            script,
            "style-src 'self' 'unsafe-inline' https:",
            `connect-src 'self' https:${socket}`
        ];
    return [...directive, "object-src 'none'", "base-uri 'self'", `report-uri ${cspReportPath}`].join("; ");
}

/**
 * the header of a mode - null while it is off
 */
export function getPolicyHeader(mode: CspMode | undefined): string | null {
    switch (mode) {
        case "enforce":
            return "Content-Security-Policy";
        case "report":
            return "Content-Security-Policy-Report-Only";
        default:
            return null;
    }
}

export interface CspReport {
    /** the directive that was violated, e.g. `script-src-elem` */
    directive: string;
    /** what was blocked - an address, or `inline` */
    blocked: string;
    /** the page, without its query */
    page: string;
    /** the place in the page */
    source: string | null;
    count: number;
    last_at: Date;
}

const report = new Map<string, CspReport>();
const reportMax = 100;

const clip = (value: unknown, max = 300) => (typeof value === "string" ? value.replace(/[?#].*$/, "").slice(0, max) : "");

/**
 * notes what a browser reported - each violation once with how often, the latest ones only
 */
export function addReport(body: unknown): void {
    const data = (body as { "csp-report"?: Record<string, unknown> } | null)?.["csp-report"];
    if (!data || typeof data !== "object") {
        return;
    }
    const directive = clip(data["effective-directive"] ?? data["violated-directive"], 60);
    const blocked = clip(data["blocked-uri"]);
    const page = clip(data["document-uri"]);
    // an extension of the browser puts its scripts into every page
    if (!directive || /^(chrome|moz|safari-web)-extension/.test(blocked) || /^(chrome|moz|safari-web)-extension/.test(String(data["source-file"] ?? ""))) {
        return;
    }
    const line = Number(data["line-number"]);
    const key = `${directive}\u0000${blocked}\u0000${page}\u0000${line || ""}`;
    const known = report.get(key);
    report.delete(key);
    report.set(key, {
        directive,
        blocked,
        page,
        source: data["source-file"] ? `${clip(data["source-file"])}${line ? `:${line}` : ""}` : (line ? `:${line}` : null),
        count: (known?.count ?? 0) + 1,
        last_at: new Date()
    });
    if (report.size > reportMax) {
        report.delete(report.keys().next().value as string);
    }
}

/**
 * the violations since the start of this instance, the latest first
 */
export function getReports(): CspReport[] {
    return [...report.values()].reverse();
}

export function clearReports(): void {
    report.clear();
}
