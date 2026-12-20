import type { Environment, ResourceBase, ResourceIdentifier, TokenRaw } from "@src/types/index.js";

import crypto from "crypto";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import session from "@src/scripts/session/index.js";
import { attemptValid } from "@src/scripts/shared/attempt-limit.js";
import * as config from "@src/config.js";
import { isBusinessActive } from "@src/scripts/session/member-template.js";

/**
 * a member signs in with the 6-digit code of the signin mail instead of its link - for a browser the link would
 * not open in, above all an app signing in through `/signin/authorize`. the code belongs to the signin token of the
 * same mail: it is stored salted with that token and hashed, is valid as long as the link, and dies with it. five
 * wrong codes for an account make every open code of it invalid, so nobody can try all million of them
 */

const attemptsMax = 5;

type StoredCode = { hash: string; attempts: number };

function hashCode(token: string, code: string): string {
    return crypto.createHash("sha256").update(`${token}:${code}`).digest("hex");
}

/** a new code for a signin token - the plain one goes into the mail, the stored one into the token's config */
export function createSigninCode(token: string): { plain: string; stored: StoredCode } {
    const plain = crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
    return { plain, stored: { hash: hashCode(token, plain), attempts: 0 } };
}

function isStoredCode(value: unknown): value is StoredCode {
    return typeof value === "object" && value !== null && typeof (value as StoredCode).hash === "string";
}

/** 
 * the code as it was typed - spaces dropped; null unless it has 6 digits 
 */
export function normalizeCode(code: unknown): string | null {
    const normalized = String(code ?? "").replace(/\s/g, "");
    return /^\d{6}$/.test(normalized) ? normalized : null;
}

/**
 * the open token of a mail whose code is `code` (normalized), among the tokens of one account or address. a wrong code
 * counts against every open code of them, and five wrong ones make them invalid - so nobody tries all million. used
 * by the codes of the signin mail and of the signup mail (`session/signup/code`)
 */
export async function matchCode(tokens: TokenRaw[], code: string): Promise<TokenRaw | null> {
    const open = tokens.filter(item => isStoredCode(item.config?.code));
    const match = open.find(function (item) {
        const stored = item.config!.code as StoredCode;
        const expected = Buffer.from(stored.hash, "hex");
        const given = Buffer.from(hashCode(item.token, code), "hex");
        return stored.attempts < attemptsMax && expected.length === given.length && crypto.timingSafeEqual(expected, given);
    });
    if (match) {
        return match;
    }
    for (const item of open) {
        const stored = item.config!.code as StoredCode;
        const attempts = stored.attempts + 1;
        if (attempts >= attemptsMax) {
            await database.token.data.remove(item.uuid);
        } else {
            await connection.query("UPDATE token SET config = $1 WHERE uuid = $2", [
                JSON.stringify({ ...item.config, code: { ...stored, attempts } }),
                item.uuid
            ]);
        }
    }
    return null;
}

/**
 * checks the code of a signin mail: the account of the email, an open signin token of it whose code matches
 */
export default async function (
    emailAddress: string,
    code: string,
    target: Environment = "frontend"
): Promise<{ issuer: ResourceBase; resource: ResourceIdentifier }> {
    if (target !== "frontend") {
        throw new shared.status.Status(400, "a code signs in members only");
    }
    // on top of the five codes per account - nobody tries the codes of many accounts from one address
    if (!attemptValid(`signin-code:email:${String(emailAddress ?? "").trim().toLowerCase()}`, config.signin.email.code.attempt_limit.address, config.signin.email.code.attempt_limit.window_ms)) {
        throw new shared.status.Status(429, "too many codes tried - try again later");
    }
    const normalized = normalizeCode(code);
    if (!normalized) {
        throw new shared.status.Status(400, "the code has 6 digits");
    }
    const found = await session.memberTemplate.findByEmail(String(emailAddress ?? "").trim());
    if (!found) {
        throw new shared.status.Status(403, "invalid code");
    }
    const { resource, data: recipient } = found;
    const result = await connection.query<TokenRaw>(
        "SELECT * FROM token WHERE resource = $1 AND resource_uuid = $2 AND type = 'signin' AND (expires_at IS NULL OR expires_at > NOW()) ORDER BY created_at DESC",
        [resource, recipient.uuid]
    );
    const match = await matchCode(result.rows, normalized);
    if (!match) {
        throw new shared.status.Status(403, "invalid code");
    }
    if (!recipient.active || !isBusinessActive(resource, recipient)) {
        throw new shared.status.Status(403, "resource is inactive");
    }
    // used up at once, link and code alike - unlike the link there is no grace period, nothing opens it twice
    await database.token.data.remove(match.uuid);
    const issuer = core.cache.core.get<ResourceBase>(resource)?.find(item => item.uuid === recipient.uuid);
    if (!issuer) {
        throw `can not find ${resource} with uuid ${recipient.uuid}`;
    }
    return { issuer, resource };
}
