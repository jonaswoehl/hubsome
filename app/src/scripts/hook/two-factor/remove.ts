import type { ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import { recordEvent, refreshAccount } from "./shared.js";

/**
 * removes the second factor of an account - the account itself (after its password, see the listeners) or an
 * administrator, e.g. for a lost phone. the next signin with the password asks for no code
 */
export default async function (resource: ResourceIdentifier, resourceUuid: ResourceUUID): Promise<void> {
    const item = await database.two_factor.data.getByResource(resource, resourceUuid);
    await database.two_factor.data.removeByResource(resource, resourceUuid);
    if (item?.active) {
        await recordEvent(resource, resourceUuid, "two_factor/disable");
    }
    await refreshAccount(resource, resourceUuid);
}
