import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { handleOnDelete } from "@src/scripts/hook/shared/on-delete.js";

export default async function (policyUuid: ResourceUUID): Promise<void> {
    const policyData = await database.policy.data.get(policyUuid);
    if (!policyData) {
        throw `policy with uuid ${policyUuid} not found`;
    }
    await handleOnDelete("policy", policyUuid);
    await database.policy.data.remove(policyUuid);
    await core.cache.core.initializeResource("policy");
    // the resources it guarded carry it - the collections first, see policy verification
    for (const resource of ["collection", "page", "post"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
}
