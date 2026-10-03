import type { ResourceBase, ResourceIdentifier } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import hook from "@src/scripts/hook/index.js";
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
    const { issuer, resource } = await hook["password/reset/verify"](token);

    await hook["shared/update-password"](resource, issuer.uuid, password);
    await database.token.data.destroyByResource(resource, issuer.uuid, "password_reset");

    return { issuer, resource };
}
