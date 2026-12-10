import type { Policy, PolicyUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

export default async function (policyData: PolicyUpdate): Promise<Policy> {
    if (!policyData) {
        throw "no policy data provided";
    }
    const { uuid } = policyData;
    shared.identifier.assert("policy", policyData.code, { uuid: policyData.uuid });
    await database.policy.data.update(policyData);
    if (policyData.item) {
        for (const { resource, code } of database.policy.shared
            .extendableResources) {
            await database.resource_has_resource.all.update(
                "policy",
                uuid,
                code,
                // a policy holds one list of entries per resource - rows of the same resource are merged, not dropped
                [...new Set(policyData.item
                    .filter(item => item.resource === code)
                    .flatMap(item => item.resource_uuid))]
                    .map(function (item) {
                        return {
                            target_resource_uuid: item,
                            target_resource: resource,
                            config: null
                        };
                    })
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
