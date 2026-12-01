import type { MemberTemplate, SessionId } from "@src/types/index.js";

import * as config from "@src/config.js";
import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";
import { takeCode } from "@src/scripts/hook/two-factor/shared.js";
import { isBusinessActive } from "@src/scripts/session/member-template.js";

/**
 * the second step of a signin with a password: the code of the authenticator app (or a recovery code) for the
 * challenge `session/signin/validate` threw. answers the issuer like `validate` does - `session/signin/execute` signs
 * the session in. a challenge belongs to the session it was made for, and is gone after `challenge_attempts` wrong
 * codes or `challenge_ms`: then the password is asked for again
 */
export default async function (challenge: string, code: string, sessionId: SessionId): Promise<MemberTemplate> {
    const token = challenge ? await database.token.data.getValid(challenge, "two_factor") : null;
    if (!token || token.config?.session !== sessionId) {
        throw new shared.status.StatusError(401, "two_factor_expired", "the signin expired - enter the password again");
    }
    const item = await database.two_factor.data.getByResource(token.resource, token.resource_uuid);
    if (!item?.active) {
        // removed meanwhile - nothing left to check, the password fit
        await database.token.data.remove(token.uuid);
        return getIssuer(token.resource, token.resource_uuid);
    }
    if (!await takeCode(item, code)) {
        const attempts = Number(token.config?.attempts ?? 0) + 1;
        if (attempts >= config.signin.two_factor.challenge_attempts) {
            await database.token.data.remove(token.uuid);
            throw new shared.status.StatusError(401, "two_factor_expired", "too many wrong codes - enter the password again");
        }
        await database.token.data.update(token.uuid, { config: { ...token.config, attempts } });
        throw new shared.status.StatusError(403, "two_factor_invalid", "the code does not fit");
    }
    await database.token.data.remove(token.uuid);
    return getIssuer(token.resource, token.resource_uuid);
}

function getIssuer(resource: string, uuid: string): MemberTemplate {
    const issuer = core.cache.core.getResourceByKey<MemberTemplate>(resource, "uuid", uuid);
    if (!issuer?.active || !isBusinessActive(resource, issuer)) {
        throw new shared.status.StatusError(401, "two_factor_expired", "the account is inactive");
    }
    return issuer;
}
