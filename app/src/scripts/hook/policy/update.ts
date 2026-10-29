import type { Policy, PolicyUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (policyData: PolicyUpdate): Promise<Policy> {
    if (!policyData) {
        throw "no policy data provided";
    }
    const { uuid } = policyData;
    await database.policy.data.update(policyData);
    if (policyData.item) {
        for (const { resource, code } of database.policy.shared
            .extendableResources) {
            await database.resource_has_resource.all.update(
                "policy",
                uuid,
                code,
                policyData.item
                    .find(function (item) {
                        return item.resource === code;
                    })
                    ?.resource_uuid.map(function (item) {
                        return {
                            target_resource_uuid: item,
                            target_resource: resource,
                            config: null
                        };
                    }) ?? null
            );
        }
    }
    await core.cache.core.updateResource("policy", uuid);
    // the collections first - their policies guard their pages, see policy verification
    for (const resource of ["collection", "page", "post"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("policy", "uuid", uuid);
}
