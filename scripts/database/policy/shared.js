import { get, getByResource } from "../policy_has_resource/all.js";
import * as advisor from "../advisor/index.js";
import * as business from "../business/index.js";
import * as division from "../division/index.js";
import * as member from "../member/index.js";
import * as membership from "../membership/index.js";
const database = {
    advisor,
    business,
    division,
    member,
    membership,
    policy_has_resource: {
        all: {
            get,
            getByResource
        }
    }
}

async function extend(policyItem) {
    try {
        policyItem.item = await database.policy_has_resource.all.get(policyItem.uuid);
        if (policyItem.item) {
            const sorted = {};
            for (const item of policyItem.item) {
                if (!sorted[item.resource]) {
                    sorted[item.resource] = []
                }
                const resourceData = await database[item.resource].data.get(item.resource_uuid);
                await database[item.resource].shared.extend(resourceData);
                sorted[item.resource].push(resourceData)
            }
            policyItem.item = sorted;
        }
        policyItem._resource = "policy";
        return policyItem
    } catch (error) {
        throw error
    }
}

export {
    extend
}