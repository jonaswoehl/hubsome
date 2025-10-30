import type { Field, FieldUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import shared from "@src/scripts/shared/index.js";

export default async function (fieldData: FieldUpdate): Promise<Field> {
    const { uuid, resource, code } = fieldData;
    shared.field.validate(code);
    const fieldDataBefore = await database.field.data.get(uuid);
    if (!fieldDataBefore) {
        throw `can not find field with uuid ${uuid}`;
    }
    if (fieldData.unique !== undefined && fieldDataBefore.unique !== fieldData.unique) {
        await database.field.shared.updateColumn(fieldData)
    }
    await database.field.data.update(fieldData);
    await core.cache.core.updateResource("field", uuid);
    if (fieldDataBefore.localize !== fieldData.localize) {
        await locale.dictionary.index(fieldData.resource);
    }
    if (fieldDataBefore.code !== fieldData.code) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("field", "uuid", uuid);
}
