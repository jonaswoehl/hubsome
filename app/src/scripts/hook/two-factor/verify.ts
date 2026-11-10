import type { ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import { takeCode } from "./shared.js";

/**
 * checks a code of the authenticator app or a recovery code of an account and uses it up - e.g. to confirm that it is
 * the account itself that removes its second factor. false for an account without one
 */
export default async function (resource: ResourceIdentifier, resourceUuid: ResourceUUID, code: string): Promise<boolean> {
    const item = await database.two_factor.data.getByResource(resource, resourceUuid);
    if (!item?.active) {
        return false;
    }
    return await takeCode(item, code);
}
