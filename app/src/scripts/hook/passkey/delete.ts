import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";

/**
 * removes a passkey, only if it belongs to the requesting user
 */
export default async function (
    userUuid: ResourceUUID,
    passkeyUuid: ResourceUUID
): Promise<void> {
    const passkeyData = await database.passkey.data.get(passkeyUuid);
    if (!passkeyData ) {
        throw new shared.status.Status(403, "passkey not found");
    }
    if (passkeyData.resource_uuid !== userUuid) {
        throw new shared.status.Status(403, `passkey ${passkeyUuid} does not belong to user ${userUuid}`);
    }
    await database.passkey.data.remove(passkeyUuid);
}
