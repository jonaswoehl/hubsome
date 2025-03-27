import { create } from "../../database/policy/data.js";
const database = {
    policy: {
        data: {
            create
        }
    }
};
import { addResource } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey } from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};
import { create as createUuid } from "../../shared/uuid.js";
const shared = {
    uuid: {
        create: createUuid
    }
};

/**
 *
 * @param {import("@hubsome/types").Policy} policyData
 * @returns {Promise<import("@hubsome/types").Policy>}
 */
export default async function (policyData) {
    try {
        const uuid = shared.uuid.create();
        policyData.uuid = uuid;
        await database.policy.data.create(policyData);
        await addResource("policy", uuid);
        await core.cache.session.rebuild();
        return getResourceByKey("policy", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
