import type { ResourceIdentifier, ResourceUUID, Setting, TwoFactorRaw } from "@src/types/index.js";

import crypto from "crypto";

import * as config from "@src/config.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";
import { decrypt } from "@src/scripts/shared/password.js";
import { attemptValid } from "@src/scripts/shared/attempt-limit.js";
import { resolve } from "@src/scripts/shared/issuer.js";

/** 
 * the alphabet of the recovery codes - no letters or digits that look alike 
 */
const recoveryAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** 
 * a recovery code as it is stored - they are random enough that a hash without salt suffices 
 */
export function hashRecoveryCode(code: string): string {
    return crypto.createHash("sha256").update(normalizeRecoveryCode(code)).digest("hex");
}

/**
 * 
 */
function normalizeRecoveryCode(code: string): string {
    return String(code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** 
 * new recovery codes, `XXXXX-XXXXX`, in plain text for the account once - stored are their hashes 
 */
export function createRecoveryCodes(): { plain: string[]; hash: string[] } {
    const plain = Array.from({ length: config.signin.two_factor.recovery_count }, function () {
        const bytes = crypto.randomBytes(10);
        const chars = Array.from(bytes, byte => recoveryAlphabet[byte % recoveryAlphabet.length]).join("");
        return `${chars.slice(0, 5)}-${chars.slice(5)}`;
    });
    return { plain, hash: plain.map(hashRecoveryCode) };
}

/** 
 * who the authenticator app names as the issuer - the name of the instance 
 */
export function getIssuerName(): string {
    const setting = core.cache.core.get<Setting>("setting");
    return setting.core.link.root.name || config.app.name || "hubsome";
}

/**
 * checks a code of the authenticator app or a recovery code against the factor of an account and takes it, so it
 * works once only. every try counts against the account (`signin.two_factor.attempt_limit`)
 * @returns whether the code fit
 */
export async function takeCode(item: TwoFactorRaw, code: string): Promise<boolean> {
    const { attempt_limit: limit, window } = config.signin.two_factor;
    if (!attemptValid(`two_factor:${item.resource}:${item.resource_uuid}`, limit.account, limit.window_ms)) {
        throw new shared.status.Status(429, "too many codes tried - try again later");
    }
    const value = String(code ?? "").trim();
    if (/^\d{3}\s?\d{3}$/.test(value)) {
        const step = shared.totp.findStep(decrypt(item.secret), value, window);
        return step !== null && await database.two_factor.data.takeStep(item.uuid, step);
    }
    if (normalizeRecoveryCode(value).length === 10) {
        return await database.two_factor.data.takeRecoveryCode(item.uuid, hashRecoveryCode(value));
    }
    return false;
}

/**
 * notes in the history of the account that its second factor was switched on or off - by whom comes from the
 * listener or request it happens in, else the account itself
 */
export async function recordEvent(resource: ResourceIdentifier, resourceUuid: ResourceUUID, event: "two_factor/enable" | "two_factor/disable"): Promise<void> {
    let createdBy: string = resourceUuid;
    try {
        createdBy = resolve(null, "created_by");
    } catch (error) {}
    await database.event.data.create({ resource, resource_uuid: resourceUuid, event, created_by: createdBy });
}

/**
 * builds the caches anew that show whether an account has a second factor (`has_two_factor`) - the item of the
 * account and every session
 */
export async function refreshAccount(resource: ResourceIdentifier, resourceUuid: ResourceUUID): Promise<void> {
    if (resource === "member" || resource === "user") {
        await core.cache.core.updateResource(resource, resourceUuid);
    } else {
        const written = await core.cache.core.setCustomResourceItem(resource, resourceUuid);
        await locale.dictionary.syncResourceItem(resource, resourceUuid, written);
    }
    await core.cache.session.rebuild();
}
