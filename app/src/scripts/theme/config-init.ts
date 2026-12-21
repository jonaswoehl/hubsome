import core from "@src/scripts/core/index.js";

/**
 * the initial config data of the active theme for guests and members (`setting.guest.config.init`,
 * `setting.member.config.init` of its config.json): what a new guest or member starts with, and the values a stored
 * config lacks - read in a listener with `session.getIssuerConfig()`. a value that is stored wins
 */

/** the initial config data of the active theme for guests or members (and the custom resources on the member template) */
export function getConfigInit(kind: "guest" | "member"): Record<string, unknown> | null {
    let init: unknown;
    try {
        init = core.cache.theme.active?.config?.setting?.[kind]?.config?.init;
    } catch {
        return null;
    }
    return typeof init === "object" && init !== null && !Array.isArray(init)
        ? structuredClone(init as Record<string, unknown>)
        : null;
}

/** the stored config data with the initial values it lacks - a stored value wins, also `null` */
export function withConfigInit(kind: "guest" | "member", data: unknown): Record<string, unknown> | null {
    const init = getConfigInit(kind);
    const stored = typeof data === "object" && data !== null && !Array.isArray(data) ? data as Record<string, unknown> : null;
    if (!init) {
        return stored;
    }
    return { ...init, ...(stored ?? {}) };
}
