import { update } from "../../database/policy/data.js";
import { update as policyHasResourceUpdate } from "../../database/policy_has_resource/data.js";
import { clear } from "../../database/policy_has_resource/all.js";
const database = {
    policy: {
        data: {
            update
        }
    },
    policyHasResource: {
        all: {
            clear
        },
        data: {
            update: policyHasResourceUpdate
        }
    }
}

import { getResourceByKey, initializeDatabasePage, initializeDatabasePolicy, initializeDatabasePost } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (policyData) {
    try {
        if (!policyData) {
            throw "no policy data provided"
        }
        const { uuid } = policyData;
        await database.policy.data.update(policyData);
        if (policyData.item) {
            for (const item of policyData.item) {
                await database.policyHasResource.data.update(uuid, item.resource, item.resource_uuid)
            }
        } else {
            await database.policyHasResource.all.clear(uuid)
        }
        await initializeDatabasePolicy();
        await initializeDatabasePage();
        await initializeDatabasePost();
        await core.cache.session.rebuild();
        return getResourceByKey("policy", "uuid", uuid)
    } catch(error) {
        throw error
    }
}