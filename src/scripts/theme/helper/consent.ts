import type { HelperOptions } from "handlebars";
import * as sessionCache from "@src/scripts/core/cache/session.js";

/**
 * checks, wether the script is valid for the session issuer, depending on its cookie consent and the cookies required permissions
 */
export default function (this: any, code: string, options: HelperOptions) {
    const sessionId = options.data.root.session.id;
    const consent = sessionCache
        ?.get(sessionId, "frontend")
        ?.session.script?.some(function (item) {
            return item.code === code;
        });
    if (!options.fn) {
        return consent;
    }
    return consent ? options.fn(this) : options.inverse(this);
}
