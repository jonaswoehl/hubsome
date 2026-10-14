import crypto from "crypto";

import { hashToken } from "@src/scripts/database/token/data.js";

import { type GenericToken, getGenericTokenOfScope, toGenericToken } from "./shared.js";

/**
 * the generic token a secret belongs to, if it was created for the scope and has not expired - null
 * otherwise
 */
export default function (scope: string, token: string): GenericToken | null {
    if (!scope || !token) {
        return null;
    }
    const hash = Buffer.from(hashToken(token), "hex");
    const match = getGenericTokenOfScope(scope).find(function (item) {
        const stored = Buffer.from(item.token, "hex");
        return stored.length === hash.length && crypto.timingSafeEqual(stored, hash);
    });
    return match ? toGenericToken(match) : null;
}
