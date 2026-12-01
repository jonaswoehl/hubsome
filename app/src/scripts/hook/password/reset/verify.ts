import type {
    ResourceBase,
    ResourceIdentifier,
    Token
} from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";
import { isBusinessActive } from "@src/scripts/session/member-template.js";

/**
 * checks that a reset token is still valid, without consuming it
 */
export default async function (
    token: string
): Promise<{
    issuer: ResourceBase;
    resource: ResourceIdentifier;
    token: Token;
}> {
    const tokenData = await database.token.data.getValid(token, "password_reset");
    if (!tokenData) {
        throw new shared.status.Status(403, "invalid or expired token");
    }
    const tokenExtended = database.token.shared.extend(tokenData);
    const issuer = core.cache.core
        .get<ResourceBase>(tokenExtended.resource)
        ?.find(function (item) {
            return item.uuid === tokenExtended.resource_uuid;
        });
    if (!issuer) {
        throw new shared.status.Status(403, "invalid or expired token");
    }
    if (issuer.active === false || !isBusinessActive(tokenExtended.resource, issuer)) {
        throw new shared.status.Status(403, "account is inactive");
    }
    return {
        issuer,
        resource: tokenExtended.resource,
        token: tokenExtended
    };
}
