import type { MemberTemplate, Resource, Setting } from "@src/types/index.js";

import * as config from "@src/config.js";
import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";
import { verify, hash } from "@src/scripts/shared/credential.js";
import { attemptValid } from "@src/scripts/shared/attempt-limit.js";
import { StatusError } from "@src/scripts/shared/status.js";
import { isBusinessActive } from "@src/scripts/session/member-template.js";

/**
 * a hash of nothing anybody knows - compared against when an address has no password at all, so a wrong address
 * takes as long as a wrong password and the answer time tells nobody which addresses exist
 */
let credentialDummy: Promise<string> | null = null;

function getCredentialDummy(): Promise<string> {
    credentialDummy ??= hash(shared.token.create(32));
    return credentialDummy;
}

/**
 * checks email and password of a signin and answers the issuer - for the frontend a member or a member of a resource
 * on the member template, for the backend a user. it signs nothing in, see `session/signin/execute`
 *
 * - every attempt counts against the address and, given its id, the session (`config.signin.password.attempt_limit`):
 *   429 once one of them is used up
 * - members only while the member access of the frontend is active, like the signin by mail
 * - one answer for a wrong address, a wrong password and an inactive account
 * - an account with a second factor is never answered: once its password fit, a `StatusError` 401 with the reason
 *   `two_factor_required` is thrown, its `data.challenge` goes with the code to `session/signin/two-factor`. the
 *   challenge belongs to the session, so without the id of one there is no signin for such an account
 */
export default async function (
    email: string,
    password: string,
    sessionId?: string,
    /** `frontend` (default) signs in members and the members of resources on the member template, `backend` users */
    target: "frontend" | "backend" = "frontend"
): Promise<MemberTemplate> {
    const address = String(email ?? "").trim();
    if (
        !attemptValid(`signin:password:${address.toLowerCase()}`, config.signin.password.attempt_limit.address, config.signin.password.attempt_limit.window_ms) ||
        (sessionId && !attemptValid(`signin:password:session:${sessionId}`, config.signin.password.attempt_limit.session, config.signin.password.attempt_limit.window_ms))
    ) {
        throw new shared.status.Status(429, "too many signin attempts - try again later");
    }
    if (!address || typeof password !== "string" || password.length === 0) {
        throw "invalid combination of email and password";
    }
    const memberActive = core.cache.core.get<Setting>("setting").core.access.frontend.member.active;
    const resourceTemplate =
        core.cache.core.get<Resource>("resource")?.filter(function (item) {
            return item.template === "member";
        }) ?? [];
    const resourceAll = target === "backend"
        ? ["user"]
        : memberActive
            ? ["member", ...resourceTemplate.map(item => item.code)]
            : [];

    let compared = false;
    let twoFactor: { resource: string; uuid: string } | null = null;
    for (const resource of resourceAll) {
        try {
            // the credential is read from the database as it is not part of the cache
            const credential = await database.member.data.getCredential(address, resource);
            if (!credential?.password) {
                continue;
            }
            compared = true;
            const result = await verify(password, credential.password);
            if (!result.valid) {
                continue;
            }
            if (result.rehash) {
                // hashed with lower parameters than a new hash gets - replaced now, as this is the
                // only moment the plain password is at hand
                try {
                    await database.shared.data.updateProperty(resource, credential.uuid, "password", await hash(password));
                } catch (error) {
                    console.error(`rehashing the password of ${resource} ${credential.uuid} failed`, error);
                }
            }
            const issuerData = core.cache.core.getResourceByKey<MemberTemplate>(
                resource,
                "uuid",
                credential.uuid
            );
            if (!issuerData.active || !isBusinessActive(resource, issuerData)) {
                throw "resource is inactive";
            }
            if (await database.two_factor.data.isActive(resource, credential.uuid)) {
                twoFactor = { resource, uuid: credential.uuid };
                break;
            }
            return issuerData;
        } catch (error) {}
    }
    if (twoFactor) {
        if (!sessionId) {
            throw "invalid combination of email and password";
        }
        const challenge = shared.token.create(48);
        await database.token.data.create({
            resource: twoFactor.resource,
            resource_uuid: twoFactor.uuid,
            type: "two_factor",
            token: challenge,
            config: { session: sessionId, attempts: 0 },
            expires_at: new Date(Date.now() + config.signin.two_factor.challenge_ms)
        });
        throw new StatusError(401, "two_factor_required", "the code of the authenticator app is needed", { challenge });
    }
    if (!compared) {
        await verify(password, await getCredentialDummy());
    }
    throw "invalid combination of email and password";
}
