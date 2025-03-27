/**
 * checks wether a requesting resource has access to a requested resource by checking for active policies and if they apply to this request
 * @param {object} resourceData data object of the resource that is requested, e.g. page, post, article
 * @param {object} requestResourceData data object of the requesting resource, e.g. advisor or member
 * @param {import("@hubsome/types").ResourceIdentifier} [resource] string representation of the resource that is requesting, e.g. "member", "guest"
 * @returns {boolean} wether or not access is granted
 */
export default function (resourceData, requestResourceData, resource) {
    try {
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
                if (!policy.item[policyResource]) {
                    continue;
                }
                switch (policyResource) {
                    case "advisor":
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
                                    item.uuid ===
                                    requestResourceData.business_uuid
                                );
                            })
                                ? true
                                : false;
                        break;
                    case "division":
                        verified =
                            requestResourceData.division_uuid &&
                            policy.item[policyResource]?.find(function (item) {
                                return (
                                    item.uuid ===
                                    requestResourceData.division_uuid
                                );
                            })
                                ? true
                                : false;
                        break;
                    case "membership":
                        verified =
                            (requestResourceData.membership_uuid ||
                                requestResourceData.business
                                    ?.membership_uuid) &&
                            policy.item[policyResource]?.find(function (item) {
                                return (
                                    item.uuid ===
                                        requestResourceData.membership.uuid ||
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
    } catch (error) {
        throw error;
    }
}
