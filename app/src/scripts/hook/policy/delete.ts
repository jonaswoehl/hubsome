import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (policyUuid: ResourceUUID): Promise<void> {
    const policyData = await database.policy.data.get(policyUuid);
    if (!policyData) {
        throw `policy with uuid ${policyUuid} not found`;
    }
    await database.policy.data.remove(policyUuid);
    await core.cache.core.initializeResource("policy");
    await core.cache.session.rebuild();
}
