import type { EventHookOptions, ResourceIdentifier, SharedTemplate, SharedTemplateInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import hook from "@src/scripts/hook/index.js";

import { recordEvent } from "../event/shared.js";

export default async function<T extends SharedTemplateInsert, K extends SharedTemplate> (
    sharedData: T | SharedTemplateInsert,
    resourceCode: ResourceIdentifier,
    options?: EventHookOptions
): Promise<K | SharedTemplate> {
    const fieldsExtracted = await hook["field/extract"](
        resourceCode,
        sharedData
    );
    const uuid = await database.shared.data.create(sharedData, resourceCode);
    try {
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
    } catch(error) {
        await database.shared.data.remove(uuid, resourceCode)
    }
    await core.cache.core.setCustomResourceItem(resourceCode, uuid);
    // the fields flagged `localize` go into the dictionary, so they can be translated
    await locale.dictionary.syncResourceItem(resourceCode, uuid);
    await core.cache.session.rebuild();
    await recordEvent({
        resource: resourceCode,
        resource_uuid: uuid,
        event: "create",
        created_by: sharedData.created_by ?? null
    }, options?.event);
    return core.cache.core.getResourceByKey(resourceCode, "uuid", uuid);
}
