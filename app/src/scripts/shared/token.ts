import type { Setting } from "@types";

import crypto from "crypto";
import core from "@src/scripts/core/index.js";

/**
 * the prefix of every api key hubsome hands out - it tells a key of hubsome apart from other secrets, e.g. for the
 * secret scanning of a code host. keys from before the prefix stay valid: a key is looked up by the hash of all it is
 */
export const apiKeyPrefix = "hubsome_";

/**
 * creates a random token with a specified length
 */
export function create(
    /** the character length of the token */
    length: number
): string {
    // the token needs to be converted to hex to be readable appropriately
    return crypto.randomBytes(length).toString("hex");
}

/**
 * creates an api key: a random token with the prefix of hubsome (see `apiKeyPrefix`)
 */
export function createApiKey(
    /** the length of the random part in bytes, as `create` takes it */
    length: number
): string {
    return `${apiKeyPrefix}${create(length)}`;
}

/**
 * calculates the expirey date for a token by its creation or last update date
 */
export function getExpiryDate(
    /** the creation or last updated date */
    date: Date,
    /** overwrite the core settings signin token window */
    minutes?: number
): Date {
    const setting = core.cache.core.get<Setting>("setting");
    const duration = minutes
        ? minutes * 60 * 1000
        : setting.core.security.session.signin.token.window;
    const inputDate = typeof date !== "object" ? new Date(date) : date;
    const expiryDate = new Date(inputDate.getTime() + duration);
    return expiryDate;
}
