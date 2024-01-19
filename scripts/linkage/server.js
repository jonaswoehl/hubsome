import * as core from "../core/index.js";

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
    for (const { domain, active } of setting.core.linkage.client) {
        try {
            if (!active) {
                continue
            }
            const url = new URL(`${domain}/api/linkage/initialize`);
            url.searchParams.set("resource", resource)
            const response = await fetch(url.toString(), {
                method: "POST"
            })
            const { status } = await response.json();
            if (status !== "success") {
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