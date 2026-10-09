import type {
    ResourceIdentifier,
    SharedTemplate,
    SharedTemplateUpdate
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import hook from "@src/scripts/hook/index.js";

export default async function (
    sharedData: SharedTemplateUpdate,
    resourceCode: ResourceIdentifier
): Promise<SharedTemplate> {
    const { uuid } = sharedData;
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
    await core.cache.core.initializeResource("resource");
    // the fields flagged `localize` go into the dictionary, so they can be translated
    await locale.dictionary.syncResourceItem(resourceCode, uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey(resourceCode, "uuid", uuid);
}
