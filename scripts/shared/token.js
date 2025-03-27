import crypto from "crypto";
import * as core from "../core/index.js";

/**
 * creates a random token with a specified length
 * @param {number} length the character length of the token
 * @returns {string} the token
 */
function create(length) {
    // the token needs to be converted to hex to be readable appropriately
    return crypto.randomBytes(length).toString("hex");
}

/**
 * calculates the expirey date for a token by its creation or last update date
 * @param {Date | string} date the creation or last updated date
 * @param {number} [minutes] overwrite the core settings signin token window
 * @returns {Date} the expiration date
 */
function getExpiryDate(date, minutes) {
    const setting = core.cache.core.get("setting");
    const duration = minutes
        ? minutes * 60 * 1000
        : setting.core.security.session.signin.token.window;
    const inputDate = typeof date !== "object" ? new Date(date) : date;
    const expiryDate = new Date(inputDate.getTime() + duration);
    return expiryDate;
}

export { create, getExpiryDate };
