import type { Field, ResourceUUID, SharedTemplate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import locale from "@src/scripts/locale/index.js";

export default async function (fieldUuid: ResourceUUID): Promise<void> {
    const fieldData = core.cache.core.getResourceByKey<Field>(
        "field",
        "uuid",
        fieldUuid
    );
    const { code, resource, type } = fieldData;
    switch (type) {
        case "media":
        case "multi_media":
            for (const {
                uuid: resourceUuid
            } of core.cache.core.get<SharedTemplate>(resource) ?? []) {
                await hook["file/media/delete-for-resource"](
                    resource,
                    resourceUuid,
                    code,
                    { event: false }
                );
            }
            break;
    }
    try {
        await database.field.shared.removeResourceField(fieldUuid);
    } catch (error) {
        switch (error) {
            case "column does not exist":
                break;
            default:
                throw error;
        }
    }
    await database.field.data.remove(fieldUuid);
    // the terms of the field and their translations - the html of an editor field holds them
    await database.locale.data.removeByResourceProperty(resource, [
        ...new Set([code, locale.shared.getFieldLocalizeProperty(fieldData)])
    ]);
    await core.cache.core.initializeResource("locale");
    await core.cache.core.initializeResource("field");
    await core.cache.core.initializeResource(resource);
    await core.cache.session.rebuild();
}
