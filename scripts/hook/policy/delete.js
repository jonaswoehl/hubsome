import { get, remove } from "../../database/policy/data.js";
const database = {
    policy: {
        data: {
            get,
            remove
        }
    }
}

import { initializeDatabasePolicy } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}


export default async function (policyUuid) {
    try {
        const policyData = await database.policy.data.get(policyUuid);
        if (!policyData) {
            throw `policy with uuid ${policyUuid} not found`
        }
        await database.policy.data.remove(policyUuid);
        await initializeDatabasePolicy();
        await core.cache.session.rebuild();
        return true
    } catch(error) {
        throw error
    }
}