import type { ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";
import { createRecoveryCodes } from "./shared.js";

/** 
 * new recovery codes for an account with a second factor - the former ones stop working. answered in plain text once 
 */
export default async function (resource: ResourceIdentifier, resourceUuid: ResourceUUID): Promise<{ recovery_code: string[] }> {
    const item = await database.two_factor.data.getByResource(resource, resourceUuid);
    if (!item?.active) {
        throw new shared.status.Status(404, "no second factor set up");
    }
    const recovery = createRecoveryCodes();
    await database.two_factor.data.updateRecoveryCode(item.uuid, recovery.hash);
    return { recovery_code: recovery.plain };
}
