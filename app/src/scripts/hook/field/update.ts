import type { Field, FieldUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import { getColumns } from "@src/scripts/database/setup/initialize.js";
import core from "@src/scripts/core/index.js";
import { assertMediaField } from "@src/scripts/file/media-type.js";
import { transactionWithFiles } from "@src/scripts/file/move.js";
import locale from "@src/scripts/locale/index.js";
import shared from "@src/scripts/shared/index.js";
import { getSchemaColumn } from "@src/scripts/shared/visibility.js";
import { assertRenamable, cacheRenamed, renameField } from "./rename.js";

export default async function (fieldData: FieldUpdate): Promise<Field> {
    const { uuid, resource, code } = fieldData;
    shared.identifier.assert("field", code, { uuid, scope: { resource } });
    const fieldDataBefore = await database.field.data.get(uuid);
    if (!fieldDataBefore) {
        throw `can not find field with uuid ${uuid}`;
    }
    // its column belongs to the table of the resource, and its values to the items of it
    if (resource !== fieldDataBefore.resource) {
        throw `the field ${fieldDataBefore.code} can not move from ${fieldDataBefore.resource} to ${resource} - create a new field instead`;
    }
    const columns = await getColumns(resource);
    const columnBefore = columns.find(item => item.name === fieldDataBefore.code);
    // the column keeps its type - a field can not turn into one whose values are of another kind (e.g. json from text)
    if (fieldData.type !== fieldDataBefore.type) {
        const sqlType = (type: string) => database.field.shared.typeDefault.find(item => item.uuid === type)?.sql_type;
        const types = [fieldData.type, fieldDataBefore.type];
        const json = sqlType(fieldData.type) !== sqlType(fieldDataBefore.type) && types.some(type => sqlType(type) === "JSONB");
        // a date is stored as text as well, but neither text in the column of a date nor a date in that of a number
        const date = types.includes("date") && columnBefore && !["text", "character varying"].includes(columnBefore.type);
        if (json || date) {
            throw `the type of the field ${fieldDataBefore.code} can not change from ${fieldDataBefore.type} to ${fieldData.type} - create a new field instead`;
        }
    }
    const renamed = fieldDataBefore.code !== code;
    const columnTaken = renamed && columns.some(item => item.name === code);
    if (columnTaken && (columnBefore || code in (getSchemaColumn(resource) ?? {}))) {
        throw `the id of the field ${fieldDataBefore.code} can not change to ${code} - ${resource} has a column of this name already`;
    }
    // one that has a reserved id from before can still be changed - and renamed
    if (renamed || fieldData.type !== fieldDataBefore.type) {
        assertMediaField(fieldData);
    }
    if (renamed) {
        assertRenamable(fieldDataBefore, code);
    }
    // all of it together, or nothing
    await transactionWithFiles("field", async function (client, move) {
        if (columnBefore && renamed) {
            await database.field.shared.renameColumn(resource, fieldDataBefore.code, code, client);
        }
        if (!columnBefore && !columnTaken) {
            // a field without a column - it could not be created, or its id was changed before that renamed the column
            await database.field.shared.createResourceField({ ...fieldDataBefore, code, type: fieldData.type, unique: fieldData.unique ?? fieldDataBefore.unique }, client);
        } else if (fieldData.unique !== undefined && fieldDataBefore.unique !== fieldData.unique) {
            await database.field.shared.updateColumn(fieldData, client);
        }
        await database.field.data.update(fieldData, false, client);
        if (renamed) {
            await renameField(fieldDataBefore, code, client, move);
        }
    });
    await core.cache.core.updateResource("field", uuid);
    if (renamed) {
        await cacheRenamed(fieldDataBefore);
    }
    if (fieldDataBefore.localize !== fieldData.localize) {
        await locale.dictionary.index(fieldData.resource);
    }
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("field", "uuid", uuid);
}
