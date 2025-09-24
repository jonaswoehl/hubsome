import type { ExtendableResource, Policy, PolicyRaw } from "@types";

import { extend as sharedExtend } from "@src/scripts/database/shared/data.js";

export const extendableResources: ExtendableResource[] = [
    {
        resource: "business",
        code: "business"
    },
    {
        resource: "member",
        code: "member"
    },
    {
        resource: "membership",
        code: "membership"
    }
];

export async function extend(policyItem: PolicyRaw): Promise<Policy> {
    policyItem.item = {
        uuid: policyItem.uuid
    };
    await sharedExtend(policyItem.item, "policy", extendableResources);
    delete policyItem.item.uuid;
    policyItem._resource = "policy";
    return policyItem as Policy;
}
