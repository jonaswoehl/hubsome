import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { handleOnDelete } from "@src/scripts/hook/shared/on-delete.js";

/**
 * deletes a membership along with its links, e.g. to the policies it is assigned to
 */
export default async function (membershipUuid: ResourceUUID): Promise<void> {
    if (!(await database.membership.data.get(membershipUuid))) {
        throw `can not find membership with uuid ${membershipUuid}`;
    }
    await handleOnDelete("membership", membershipUuid);
    await database.resource_has_resource.all.removeResource("membership", membershipUuid);
    await database.membership.data.remove(membershipUuid);
    await core.cache.core.initializeResource("membership");
    await core.cache.session.rebuild();
}
