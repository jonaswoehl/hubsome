import type { Field, FieldInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (fieldData: FieldInsert): Promise<Field | void> {
    const { resource, code } = fieldData;
    if (await database.field.data.getByCode(code, fieldData.resource)) {
        return;
    }
    const uuid = await database.field.shared.createWithColumn(fieldData);
    await core.cache.core.initializeResource("field");
    // a custom resource only rebuilds its own items (and those of the custom resources linking to it)
    await core.cache.core.initializeResource(resource);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("field", "uuid", uuid);
}
