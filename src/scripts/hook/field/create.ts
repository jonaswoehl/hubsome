import type { Field, FieldInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

export default async function (fieldData: FieldInsert): Promise<Field> {
    const { resource } = fieldData;
    shared.field.validate(fieldData.code);
    const uuid = await database.field.data.create(fieldData);
    await database.field.shared.createResourceField(fieldData);
    await core.cache.core.addResource("field", uuid);
    await core.cache.core.initializeResource(resource);
    if (!database.field.shared.resource.includes(resource)) {
        await core.cache.core.initializeResource("resource");
    }
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey<Field>("field", "uuid", uuid);
}
