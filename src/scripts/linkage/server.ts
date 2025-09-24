import type {
    APIResponse,
    ResourceIdentifier,
    Setting
} from "@src/types/index.js";
import core from "../core/index.js";
import { getFetchOptions } from "./shared.js";

/**
 * triggers all external instances to synchronize the specified resource with this instance
 */
export async function triggerUpdate(
    resource: ResourceIdentifier
): Promise<void> {
    const setting = core.cache.core.get<Setting>("setting");
    if (!setting.core.linkage.client) {
        return;
    }
    for (const item of setting.core.linkage.client) {
        const { domain, active, api } = item;
        try {
            if (!active) {
                continue;
            }
            const response = await fetch(
                `${domain}/api/linkage/initialize`,
                getFetchOptions(item, "client", "post", {
                    resource
                })
            );
            const responseData = (await response.json()) as APIResponse;
            if (responseData.status !== "success") {
                throw `error triggering linkage update for ${domain}`;
            }
        } catch (error) {}
    }
}
