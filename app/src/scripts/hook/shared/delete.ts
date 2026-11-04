import type { EventHookOptions, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import hook from "@src/scripts/hook/index.js";
import shared from "@src/scripts/shared/index.js";

import { getLabel, recordEvent, takeSnapshot } from "../event/shared.js";
import { checkDelete, runEnforced } from "@src/scripts/member-access/enforce.js";

export default async function (
    uuid: ResourceUUID,
    resourceCode: ResourceIdentifier,
    /** `event.created_by` names who deleted it - a delete carries no dataset to take it from */
    options?: EventHookOptions
): Promise<void> {
    // a listener of an extension under the member access rules deletes as its member - what goes along with it
    // (`on_delete`) runs as the system
    return await runEnforced(options?.as === "system", me => checkDelete(resourceCode, uuid, me), () => remove(uuid, resourceCode, options));
}

async function remove(
    uuid: ResourceUUID,
    resourceCode: ResourceIdentifier,
    options?: EventHookOptions
): Promise<void> {
    // what points at it with `on_delete` - refused, deleted along or cleared first
    shared.onDelete.assertDeleteAllowed(resourceCode, uuid);
    await shared.onDelete.applyOnDelete(resourceCode, uuid, (item, resource) => hook["shared/delete"](item, resource, options), options);
    // taken before it is gone, so the history can still tell what was deleted
    const label = getLabel(takeSnapshot(resourceCode, uuid));
    const sharedData = await database.shared.data.get(uuid, resourceCode);
    if (!sharedData) {
        throw `shared with uuid ${uuid} not found`;
    }
    await database.shared.data.remove(uuid, resourceCode);
    await hook["file/media/delete-for-resource"](resourceCode, uuid, null, { event: false });
    await core.cache.core.initializeResource("file");
    const written = await core.cache.core.removeCustomResourceItem(resourceCode, uuid);
    await locale.dictionary.removeResourceItem(resourceCode, uuid, written);
    await core.cache.session.rebuild();
    // the history stays - it is removed along with the resource by `event/delete-by-resource`
    await recordEvent({
        resource: resourceCode,
        resource_uuid: uuid,
        event: "delete",
        data: label ? { label } : null
    }, options?.event);
}
