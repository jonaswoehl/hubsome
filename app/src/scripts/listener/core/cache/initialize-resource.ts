import type { Context, ListenerTarget, ResourceIdentifier } from "@src/types/index.js";
import { initializeResource } from "../../../core/cache/core.js";
import { rebuild } from "../../../core/cache/session.js";

type ListenerOptions = {
    resource: ResourceIdentifier;
}

export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
    const { client, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        await initializeResource(options.resource);
        await rebuild();
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Cache resource {resource} initialized successfully.", { resource: options.resource })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while initializing the cache resource: {error}", { error })
        );
        client.execute("toggleLoadingOverlay", false);
    }
}
