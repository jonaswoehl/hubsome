import type { EventHookOptions, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import hook from "@src/scripts/hook/index.js";

import { getLabel, recordEvent, takeSnapshot } from "../event/shared.js";

export default async function (
    uuid: ResourceUUID,
    resourceCode: ResourceIdentifier,
    /** `event.created_by` names who deleted it - a delete carries no dataset to take it from */
    options?: EventHookOptions
): Promise<void> {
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
