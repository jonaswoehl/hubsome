import type { ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";

/**
 * removes a passkey, only if it belongs to the requesting user, member or of a custom resource built on the member template
 */
export default async function (
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    passkeyUuid: ResourceUUID
): Promise<void> {
    const passkeyData = await database.passkey.data.get(passkeyUuid);
    if (!passkeyData) {
        throw new shared.status.Status(403, "passkey not found");
    }
    if (passkeyData.resource !== resource || passkeyData.resource_uuid !== resourceUuid) {
        throw new shared.status.Status(403, `passkey ${passkeyUuid} does not belong to ${resource} ${resourceUuid}`);
    }
    await database.passkey.data.remove(passkeyUuid);
}
