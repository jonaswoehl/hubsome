import type { Context, ListenerTarget, ResourceIdentifier } from "@src/types/index.js";

import { runWithStatus } from "../../shared.js";

type ListenerOptions = {
    resource: ResourceIdentifier;
}

/**
 * reads the items of a resource into the cache anew, as a background job
 */
export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
    await runWithStatus(utility, async function () {
        await utility.hook["background_job/start"](null, "cache", { resource: options.resource }, { created_by: utility.session.getIssuer().uuid });
        return null;
    }, "Error while initializing the cache resource: {error}", { refresh: false });
}
