import type { PasskeyRaw, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

/**
 * lists the passkeys of a user, member or of a custom resource built on the member template, oldest first
 */
export default async function (
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<Omit<PasskeyRaw, "public_key">[]> {
    const passkeyList = await database.passkey.data.getByResource(resource, resourceUuid);
    // the public key is of no use outside of the verification and is therefore not handed out
    return passkeyList.map(function ({ public_key, ...item }) {
        return item;
    });
}
