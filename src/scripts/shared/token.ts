import type { Setting } from "@types";

import crypto from "crypto";
import core from "@src/scripts/core/index.js";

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
