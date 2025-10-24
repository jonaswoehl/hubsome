import type { Field } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (fieldData: Field): Promise<Field | void> {
    const { resource, code } = fieldData;
    if (await database.field.data.getByCode(code, fieldData.resource)) {
        return;
    }
    const uuid = await database.field.data.create(fieldData);
    await database.field.shared.createResourceField(fieldData);
    await core.cache.core.initializeResource("field");
    await core.cache.core.initializeResource(resource);
    if (!database.field.shared.resource.includes(resource)) {
        await core.cache.core.initializeResource("resource");
    }
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("field", "uuid", uuid);
}
