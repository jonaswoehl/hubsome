import type {
    ResourceIdentifier,
    SharedTemplate,
    SharedTemplateUpdate
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import shared from "@src/scripts/shared/index.js";
import hook from "@src/scripts/hook/index.js";

export default async function<T extends Record<string,any>> (
    sharedData: T | SharedTemplateUpdate,
    resourceCode: ResourceIdentifier
): Promise<T | SharedTemplate | void> {
    const { uuid, slug } = sharedData;
    const dataCurrent = await (async function () {
        if (!uuid && !slug) {
            return null;
        }
        if (uuid) {
            return await database.shared.data.get(uuid, resourceCode);
        }
        if (slug) {
            return await database.shared.data.getBySlug(slug, resourceCode);
        }
        return null;
    })();
    const dataUpdated = dataCurrent ?? sharedData;
    if (!dataUpdated.uuid) {
        dataUpdated.uuid = shared.uuid.create();
    }
    const fieldsExtracted = await hook["field/extract"](
        resourceCode,
        sharedData
    );
    if (dataCurrent && fieldsExtracted) {
        const updated = fieldsExtracted.some(function (item) {
            return (
                dataCurrent[item.code] !==
                sharedData[item.code as keyof SharedTemplateUpdate]
            );
        });
        if (!updated) {
            return;
        }
        await database.shared.data.update(
            {
                ...dataCurrent,
                ...sharedData
            } as SharedTemplateUpdate,
            resourceCode
        );
    } else {
        await database.shared.data.create(
            {
                ...sharedData,
                created_by: sharedData.updated_by ? sharedData.updated_by : sharedData.created_by
            },
            resourceCode
        );
    }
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
            dataUpdated.uuid,
            value,
            fieldData
        );
    }
    await core.cache.core.initializeResource("resource");
    // the fields flagged `localize` go into the dictionary, so they can be translated
    await locale.dictionary.syncResourceItem(resourceCode, dataUpdated.uuid);
    // await core.cache.core[dataCurrent ? "updateResource" : "addResource"]("shared", dataUpdated.uuid, {
    //     resource_alias: resourceCode
    // });
    // await core.cache.core.initializeResource("resource");
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey(
        resourceCode,
        "uuid",
        dataUpdated.uuid
    );
}
