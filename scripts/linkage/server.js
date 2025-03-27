import * as core from "../core/index.js";
import { getFetchOptions } from "./shared.js";

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @returns {Promise<void>}
 */
async function triggerUpdate(resource) {
    const setting = core.cache.core.get("setting");
    if (!setting.core.linkage.client) {
        return;
    }
    for (const { domain, active, api } of setting.core.linkage.client) {
        try {
            if (!active) {
                continue;
            }
            const response = await fetch(
                `${domain}/api/linkage/initialize`,
                getFetchOptions(api.token, "post", {
                    resource: resource
                })
            );
            const responseData = await response.json();
            if (responseData.status !== "success") {
                throw `error triggering linkage update for ${domain}`;
            }
        } catch (error) {}
    }
}

export { triggerUpdate };
