import type {
    Business,
    Collection,
    Membership,
    Policy,
    ResourceBase,
    ResourceIdentifier,
    ResourceUUID
} from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

/**
 * the active policies that guard a resource: its own and those of the collections it belongs to - a
 * collection of pages is secured as a whole, its pages need no policy of their own
 */
function getPolicies(resourceData: ResourceBase): Policy[] {
    const policies: Policy[] = [...((resourceData.policy as Policy[] | null | undefined) ?? [])];
    const collections = (resourceData as { collection?: { uuid: ResourceUUID }[] | null }).collection;
    if (collections?.length) {
        const cached = core.cache.core.get<Collection>("collection") ?? [];
        for (const { uuid } of collections) {
            const collection = cached.find(item => item.uuid === uuid) as (Collection & { policy?: Policy[] | null }) | undefined;
            for (const policy of collection?.policy ?? []) {
                if (!policies.some(item => item.uuid === policy.uuid)) {
                    policies.push(policy);
                }
            }
        }
    }
    return policies.filter(policy => policy.active);
}

/**
 * checks wether a requesting resource has access to a requested resource by checking for active policies and if they apply to this request
 * - only active policies count, those of the collections of the resource included
 * - access is granted if any of them applies to the requesting resource
 * @returns a boolean indicating wether or not access is granted
 */
export default function (
    /** data object of the resource that is requested, e.g. page, post, article */
    resourceData: ResourceBase,
    /** data object of the requesting resource, e.g. a member */
    requestResourceData?: {
        uuid: ResourceUUID;
        _resource?: ResourceIdentifier | null;
        business_uuid?: ResourceUUID | null;
        business?: Business | null;
        membership_uuid?: ResourceUUID | null;
        membership?: Membership | null;
    },
    /** string representation of the resource that is requesting, e.g. "member", "guest" */
    resource?: ResourceIdentifier
): boolean {
    const policies = getPolicies(resourceData);
    if (policies.length === 0) {
        return true;
    }
    if (!requestResourceData) {
        return false;
    }
    if (!requestResourceData._resource && !resource) {
        throw "can not detect resource";
    }
    const requestResource = requestResourceData._resource || resource;
    switch (requestResource) {
        case "guest":
            return false;
    }
    return policies.some(function (policy) {
        if (!policy.item) {
            return false;
        }
        const member = policy.item.member?.some(function (item) {
            return item.uuid === requestResourceData.uuid;
        });
        const business = Boolean(requestResourceData.business_uuid) && policy.item.business?.some(item => item.uuid === requestResourceData.business_uuid);
        const membership = Boolean(requestResourceData.membership_uuid || requestResourceData.business?.membership_uuid) && policy.item.membership?.some(item => item.uuid === requestResourceData.membership?.uuid || item.uuid === requestResourceData.business?.membership_uuid);
        return Boolean(member || business || membership);
    });
}
