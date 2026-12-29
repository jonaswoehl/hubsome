import type { ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import { applyOnDelete, assertDeleteAllowed } from "@src/scripts/shared/on-delete.js";

/**
 * the `on_delete` of the relation fields pointing at an item of a resource of hubsome - for its delete hook, after
 * the checks of the hook (nothing goes along with an item that stays) and before it deletes anything. what goes
 * along runs as the system, the sessions are rebuilt once for all of it
 */
export async function handleOnDelete(resource: ResourceIdentifier, uuid: ResourceUUID): Promise<void> {
    assertDeleteAllowed(resource, uuid);
    await core.cache.session.runWithDeferredRebuild(() =>
        applyOnDelete(resource, uuid, (item, itemResource) => hook["shared/delete"](item, itemResource, { as: "system" }))
    );
}
