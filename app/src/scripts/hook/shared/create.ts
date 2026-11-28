import type { EventHookOptions, ResourceIdentifier, SharedTemplate, SharedTemplateInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import { transaction } from "@src/scripts/database/setup/connection.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import hook from "@src/scripts/hook/index.js";
import shared from "@src/scripts/shared/index.js";

import { recordEvent } from "../event/shared.js";
import { checkCreate, runEnforced } from "@src/scripts/member-access/enforce.js";

export default async function<T extends SharedTemplateInsert, K extends SharedTemplate> (
    sharedData: T | SharedTemplateInsert,
    resourceCode: ResourceIdentifier,
    options?: EventHookOptions
): Promise<K | SharedTemplate> {
    // a listener of an extension under the member access rules writes as its member
    let data = sharedData;
    return await runEnforced(options?.as === "system", async me => {
        data = await checkCreate(resourceCode, sharedData as unknown as Record<string, unknown>, me) as unknown as SharedTemplateInsert;
    }, () => create<K>(data, resourceCode, options));
}

async function create<K extends SharedTemplate>(
    sharedData: SharedTemplateInsert,
    resourceCode: ResourceIdentifier,
    options?: EventHookOptions
): Promise<K | SharedTemplate> {
    if (sharedData.slug) {
        shared.slug.validate(sharedData.slug);
    }
    const fieldsExtracted = await hook["field/extract"](
        resourceCode,
        sharedData
    );
    // the item and the values of its fields are written together - or not at all
    const uuid = await transaction(async function (client) {
        const uuid = await database.shared.data.create(sharedData, resourceCode, client);
        await database.field.shared.updateResourceFields(resourceCode, uuid, fieldsExtracted, client);
        return uuid;
    });
    const written = await core.cache.core.setCustomResourceItem(resourceCode, uuid);
    // the fields flagged `localize` go into the dictionary, so they can be translated
    await locale.dictionary.syncResourceItem(resourceCode, uuid, written);
    await core.cache.session.rebuild();
    await recordEvent({
        resource: resourceCode,
        resource_uuid: uuid,
        event: "create",
        created_by: sharedData.created_by ?? null
    }, options?.event);
    return core.cache.core.getResourceByKey(resourceCode, "uuid", uuid);
}
