import { get, remove } from "../../database/policy/data.js";
const database = {
    policy: {
        data: {
            get,
            remove
        }
    }
};

import { initializeResource } from "../../core/cache/core.js";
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
 * @param {import("@hubsome/types").ResourceUUID} policyUuid
 */
export default async function (policyUuid) {
    try {
        const policyData = await database.policy.data.get(policyUuid);
        if (!policyData) {
            throw `policy with uuid ${policyUuid} not found`;
        }
        await database.policy.data.remove(policyUuid);
        await initializeResource("policy");
        await core.cache.session.rebuild();
    } catch (error) {
        throw error;
    }
}
