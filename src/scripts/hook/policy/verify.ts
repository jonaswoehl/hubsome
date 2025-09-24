import type {
    Business,
    Membership,
    Policy,
    ResourceBase,
    ResourceIdentifier,
    ResourceUUID
} from "@src/types/index.js";

/**
 * checks wether a requesting resource has access to a requested resource by checking for active policies and if they apply to this request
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
    if (!resourceData.policy) {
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
    let verified = false;
    for (const policy of resourceData.policy) {
        if (!policy.item) {
            continue;
        }
        for (const policyResource in policy.item) {
            if (!policy.item[policyResource as keyof Policy["item"]]) {
                continue;
            }
            switch (policyResource) {
                case "member":
                    verified = policy.item[policyResource]?.find(
                        function (item) {
                            return item.uuid === requestResourceData.uuid;
                        }
                    )
                        ? true
                        : false;
                    break;
                case "business":
                    verified =
                        requestResourceData.business_uuid &&
                        policy.item[policyResource]?.find(function (item) {
                            return (
                                item.uuid === requestResourceData.business_uuid
                            );
                        })
                            ? true
                            : false;
                    break;
                case "membership":
                    verified =
                        (requestResourceData.membership_uuid ||
                            requestResourceData.business?.membership_uuid) &&
                        policy.item[policyResource]?.find(function (item) {
                            return (
                                item.uuid ===
                                    requestResourceData.membership?.uuid ||
                                item.uuid ===
                                    requestResourceData.business
                                        ?.membership_uuid
                            );
                        })
                            ? true
                            : false;
                    break;
            }
            // if (verified) {
            //     break;
            // }
        }
        // if (verified) {
        //     break;
        // }
    }
    return verified;
}
