import * as sessionCache from "../../core/cache/session.js";

/**
 * checks, wether the script is valid for the session issuer, depending on its cookie consent and the cookies required permissions
 * @param {string} code
 * @param {import("@hubsome/types").HelperOptions} options
 * @returns
 */
export default function (code, options) {
    const sessionId = options.data.root.session.id;
    const consent = sessionCache
        .get(sessionId, "frontend")
        .session.script?.some(function (item) {
            return item.code === code;
        });
    if (!options.fn) {
        return consent;
    }
    return consent ? options.fn(this) : options.inverse(this);
}
