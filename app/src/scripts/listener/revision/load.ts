import type { Context, ListenerTarget, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import { showRevisions } from "./shared.js";

/**
 * the versions of an item, when the tab is rendered
 */
export default async function (target: ListenerTarget[], options: { resource: ResourceIdentifier; uuid: ResourceUUID }, utility: Context) {
    await showRevisions(utility, options.resource, options.uuid);
}
