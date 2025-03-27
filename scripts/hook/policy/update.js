import { update } from "../../database/policy/data.js";
import { update as resourceHasResourceUpdate } from "../../database/resource_has_resource/all.js";
import { extendableResources } from "../../database/policy/shared.js";
const database = {
    policy: {
        data: {
            update
        }
    },
    resource_has_resource: {
        all: {
            update: resourceHasResourceUpdate
        }
    }
};

import {
    getResourceByKey,
    updateResource,
    initializeResource
} from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").Policy} policyData
 * @returns {Promise<import("@hubsome/types").Policy>}
 */
export default async function (policyData) {
    try {
        if (!policyData) {
            throw "no policy data provided";
        }
        const { uuid } = policyData;
        await database.policy.data.update(policyData);
        if (policyData.item) {
            for (const { resource, code } of extendableResources) {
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
                                target_resource: resource
                            };
                        })
                );
            }
        }
        await updateResource("policy", uuid);
        for (const resource of ["page", "post"]) {
            await initializeResource(resource);
        }
        await core.cache.session.rebuild();
        return getResourceByKey("policy", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
