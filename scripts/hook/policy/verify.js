import { getResourceByKey } from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            getResourceByKey
        }
    }
}

/**
 * 
 * @param {object} resourceData data object of the resource that is requested, e.g. page, post, article
 * @param {object} requestResourceData data object of the requesting resource, e.g. advisor or member
 * @param {string} resource string representation of the resource that is requesting, e.g. "member", "guest"
 * @returns 
 */
export default function (resourceData, requestResourceData, resource) {
    try {
        if (!resourceData.policy) {
            return true
        }
        if (!requestResourceData) {
            return false
        }
        if (!requestResourceData._resource && !resource) {
            throw "can not detect resource"
        }
        const requestResource = requestResourceData._resource || resource;
        switch (requestResource) {
            case "guest":
                return false;
        }
        let verified = false;
        for (const policy of resourceData.policy) {
            if (!policy.item) {
                continue
            }
            for (const policyResource in policy.item) {
                switch (policyResource) {
                    case "advisor":
                    case "member":
                        verified = policy.item[policyResource].find(function(item) {
                            return item.uuid === requestResourceData.uuid
                        }) ? true : false;
                        console.log(`member, advisor verified: ${verified}`)
                        break;
                    case "business":
                        verified = requestResourceData.business_uuid && policy.item[policyResource].find(function(item) {
                            return item.uuid === requestResourceData.business_uuid
                        }) ? true : false
                        console.log(`business verified: ${verified}`)
                        break;
                    case "division":
                        verified = requestResourceData.division_uuid && policy.item[policyResource].find(function(item) {
                            return item.uuid === requestResourceData.division_uuid
                        }) ? true : false
                        console.log(`division verified: ${verified}`)
                        break;
                    case "membership":
                        verified = (requestResourceData.membership_uuid || requestResourceData.business?.membership_uuid) && policy.item[policyResource].find(function(item) {
                            return item.uuid === requestResourceData.membership.uuid || item.uuid === requestResourceData.business?.membership_uuid
                        }) ? true : false
                        console.log(`membership verified: ${verified}`)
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
        console.log(`verified at end: ${verified}`)
        return verified
    } catch(error) {
        console.log(error)
        throw error
    }
}