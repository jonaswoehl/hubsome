import type {
    EventHookOptions,
    ResourceIdentifier,
    SharedTemplate,
    SharedTemplateUpdate
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import hook from "@src/scripts/hook/index.js";

import { getChanges, recordEvent, takeSnapshot } from "../event/shared.js";

export default async function (
    sharedData: SharedTemplateUpdate,
    resourceCode: ResourceIdentifier,
    options?: EventHookOptions
): Promise<SharedTemplate> {
    const { uuid } = sharedData;
    const before = options?.event === false ? null : takeSnapshot(resourceCode, uuid);
    await database.shared.data.update(sharedData, resourceCode);
    const fieldsExtracted = await hook["field/extract"](
        resourceCode,
        sharedData
    );
    for (const { code, value } of fieldsExtracted ?? []) {
        const fieldData = await database.field.data.getByCode(
            code,
            resourceCode
        );
        if (!fieldData) {
            throw `field with code ${code} not found`;
        }
        await database.field.shared.updateResourceField(
            resourceCode,
            uuid,
            value,
            fieldData
        );
    }
    await core.cache.core.setCustomResourceItem(resourceCode, uuid);
    // the fields flagged `localize` go into the dictionary, so they can be translated
    await locale.dictionary.syncResourceItem(resourceCode, uuid);
    await core.cache.session.rebuild();
    if (options?.event !== false) {
        await recordUpdate(resourceCode, uuid, before, sharedData, options?.event);
    }
    return core.cache.core.getResourceByKey(resourceCode, "uuid", uuid);
}

/**
 * records what an update actually changed, as the value of every field before and after - an update
 * that changed nothing is not recorded, unless the caller adds data of its own
 */
export async function recordUpdate(
    resourceCode: ResourceIdentifier,
    uuid: SharedTemplate["uuid"],
    before: ReturnType<typeof takeSnapshot>,
    sharedData: Record<string, any>,
    option: EventHookOptions["event"]
): Promise<void> {
    const change = getChanges(
        before,
        takeSnapshot(resourceCode, uuid),
        Object.keys(sharedData)
    );
    await recordEvent({
        resource: resourceCode,
        resource_uuid: uuid,
        event: "update",
        created_by: sharedData.updated_by ?? null,
        data: Object.keys(change).length > 0 ? { change } : null,
        skip_without_data: true
    }, option);
}
