import type { Policy, PolicyInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

export default async function (policyData: PolicyInsert): Promise<Policy> {
    shared.identifier.assert("policy", policyData.code);
    const uuid = await database.policy.data.create(policyData);
    await core.cache.core.addResource("policy", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("policy", "uuid", uuid);
}
