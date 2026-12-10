import type { Field, FieldUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import shared from "@src/scripts/shared/index.js";

export default async function (fieldData: FieldUpdate): Promise<Field> {
    const { uuid, resource, code } = fieldData;
    shared.identifier.assert("field", code, { uuid, scope: { resource } });
    const fieldDataBefore = await database.field.data.get(uuid);
    if (!fieldDataBefore) {
        throw `can not find field with uuid ${uuid}`;
    }
    // the column keeps its type - a field can not turn into one whose values are of another kind (e.g. json from text)
    if (fieldData.type !== fieldDataBefore.type) {
        const sqlType = (type: string) => database.field.shared.typeDefault.find(item => item.uuid === type)?.sql_type;
        if (sqlType(fieldData.type) !== sqlType(fieldDataBefore.type) && [fieldData.type, fieldDataBefore.type].some(type => sqlType(type) === "JSONB")) {
            throw `the type of the field ${fieldDataBefore.code} can not change from ${fieldDataBefore.type} to ${fieldData.type} - create a new field instead`;
        }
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
