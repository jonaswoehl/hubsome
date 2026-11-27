import type {
    Business,
    Collection,
    Membership,
    Policy,
    PolicyResource,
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
    // whether the requesting resource is one of the entries of a resource of the policy
    const match: Record<PolicyResource, (policy: Policy) => boolean> = {
        member: policy => Boolean(policy.item?.member?.some(item => item.uuid === requestResourceData.uuid)),
        business: policy => Boolean(requestResourceData.business_uuid)
            && Boolean(policy.item?.business?.some(item => item.uuid === requestResourceData.business_uuid)),
        // its own membership or the one of its business
        membership: policy => {
            const membership = [
                requestResourceData.membership_uuid,
                requestResourceData.membership?.uuid,
                requestResourceData.business?.membership_uuid
            ].filter(Boolean);
            return Boolean(policy.item?.membership?.some(item => membership.includes(item.uuid)));
        }
    };
    // a policy applies if the requesting resource is one of the granted entries (or there are none to grant, only ones
    // to exclude) and none of the excluded - e.g. "every member of business x, but not member y and z"
    return policies.some(function (policy) {
        if (!policy.item) {
            return false;
        }
        const resources = (["member", "business", "membership"] as PolicyResource[])
            .filter(resource => (policy.item?.[resource]?.length ?? 0) > 0);
        const granted = resources.filter(resource => !policy.inverse?.includes(resource));
        const excluded = resources.filter(resource => policy.inverse?.includes(resource));
        if (granted.length === 0 && excluded.length === 0) {
            return false;
        }
        if (granted.length > 0 && !granted.some(resource => match[resource](policy))) {
            return false;
        }
        return !excluded.some(resource => match[resource](policy));
    });
}
