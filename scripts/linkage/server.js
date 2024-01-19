import * as core from "../core/index.js";
import { getFetchOptions } from "./shared.js";

/**
 * 
 * @param {string} resource 
 * @returns 
 */
async function triggerUpdate(resource) {
    const setting = core.cache.core.get("setting");
    if (!setting.core.linkage.client) {
        return
    }
    for (const { domain, active, api } of setting.core.linkage.client) {
        try {
            if (!active) {
                continue
            }
            const response = await fetch(`${domain}/api/linkage/initialize`, getFetchOptions(api.token, "post", { 
                resource: resource
             }))
            const responseData = await response.json();
            if (responseData.status !== "success") {
                throw `error triggering linkage update for ${domain}`
            }
        } catch(error) {
            console.log(error)
        }
    }
    return true
}

export {
    triggerUpdate
}