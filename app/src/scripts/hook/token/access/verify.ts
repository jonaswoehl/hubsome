import type { APIToken } from "@src/types/index.js";

import crypto from "crypto";

import { hashToken } from "@src/scripts/database/token/data.js";

import { getAccessToken, toAccessToken } from "./shared.js";

/**
 * the access token a secret belongs to, if it has not expired - of an api or of a member, see `resource`
 */
export default function (token: string): APIToken | null {
    if (!token) {
        return null;
    }
    const hash = Buffer.from(hashToken(token), "hex");
    const match = getAccessToken().find(function (item) {
        const stored = Buffer.from(item.token, "hex");
        return stored.length === hash.length && crypto.timingSafeEqual(stored, hash);
    });
    return match ? toAccessToken(match) : null;
}
