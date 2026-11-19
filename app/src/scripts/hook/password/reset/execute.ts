import type { ResourceBase, ResourceIdentifier } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import hook from "@src/scripts/hook/index.js";
import * as config from "@src/config.js";
import shared from "@src/scripts/shared/index.js";

/**
 * redeems a reset token and sets the new password
 */
export default async function (
    token: string,
    password: string
): Promise<{
    issuer: ResourceBase;
    resource: ResourceIdentifier;
}> {
    if (typeof password !== "string" || password.length === 0) {
        throw new shared.status.Status(400, "no password given");
    }
    // before the link is used up - a password that is too short leaves it for another try
    if (password.length < config.signin.password.length_min) {
        throw new shared.status.Status(400, `a password needs at least ${config.signin.password.length_min} characters`);
    }
    const { issuer, resource } = await hook["password/reset/verify"](token);

    // used up before the password is set, so the link works once - whatever happens after
    await database.token.data.destroyByResource(resource, issuer.uuid, "password_reset");
    await hook["shared/update-password"](resource, issuer.uuid, password);

    return { issuer, resource };
}
