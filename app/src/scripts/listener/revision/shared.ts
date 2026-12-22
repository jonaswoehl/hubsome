import type { Context, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";
import { isRevisionCurrent, type RevisionChange } from "@src/scripts/hook/revision/shared.js";

export type RevisionOptions = { resource: ResourceIdentifier; resource_uuid: ResourceUUID; uuid: ResourceUUID };

/**
 * shows the versions of an item in its tab - with `compare` what changes when a version is brought back
 */
export async function showRevisions(
    utility: Context,
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    compare: { uuid: ResourceUUID; change: RevisionChange[] } | null = null
): Promise<void> {
    const { client, hook, setTempValue } = utility;
    // the latest version is marked as the current one only while it is what the item is
    setTempValue("revision_list", { item: await hook["revision/list"](resource, resourceUuid), compare, current: await isRevisionCurrent(resource, resourceUuid) });
    await client.refresh("#revision");
    // only for this refresh - the page loads them anew
    setTempValue("revision_list", null);
}

