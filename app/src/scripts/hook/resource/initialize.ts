import type { FieldInsert, Resource, ResourceInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import {
    createIndexes,
    createTable,
    getColumns,
    tableExists
} from "@src/scripts/database/setup/initialize.js";
import * as issuer from "@src/scripts/database/setup/issuer.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import shared from "@src/scripts/shared/index.js";
import { isApiSegmentReserved } from "@src/scripts/api/reserved.js";

interface ResourceInsertModified extends Omit<ResourceInsert, "field"> {
    field?: Omit<FieldInsert, "resource" | "created_by">[];
}

export default async function (
    resourceData: ResourceInsertModified
): Promise<Resource> {
    if (!resourceData.template) {
        throw "missing resource template";
    }
    database.resource.shared.assertResourceDefinition(resourceData.code, resourceData.template);
    // taken off by the hooks an extension is handed and kept in memory
    if (resourceData.member_access_extension !== undefined) {
        throw `the member access of ${resourceData.code} can only be declared by an extension, through its utility`;
    }

    const fieldDataInsert = resourceData.field?.map(item => {
        return {
            ...item,
            resource: resourceData.code,
            created_by: resourceData.created_by
        }
    }) ?? null;

    const {
        default: { column: schema, index }
    } = await import(`../../database/${resourceData.template}/setup.js`);
    if (await tableExists(resourceData.code)) {
        // one that exists from before keeps its data - it is only no longer reachable through the api
        if (isApiSegmentReserved(resourceData.code)) {
            console.warn(`the resource ${resourceData.code} can not be reached through /api/${resourceData.code}, which the instances core answers itself - please rename it`);
        }
        let fieldCreated = false;
        if (resourceData.field && resourceData?.field?.length > 0) {
            const columns = await getColumns(resourceData.code);
            for (const fieldData of resourceData.field) {
                const stored = await database.field.data.getByCode(
                    fieldData.code,
                    resourceData.code
                );
                if (stored) {
                    // a field whose column could not be created once
                    if (!columns.some(item => item.name === fieldData.code)) {
                        await database.field.shared.createResourceField(stored);
                        fieldCreated = true;
                    }
                    continue;
                }
                await hook["field/create"]({
                    ...fieldData,
                    resource: resourceData.code,
                    created_by: resourceData.created_by
                }, { skip_cache: true });
                fieldCreated = true;
            }
        }
        const resourceDataCurrent = await database.resource.data.getByCode(
            resourceData.code
        );
        if (!resourceDataCurrent) {
            throw `resource with code ${resourceData.code} not found`;
        }

        const updated = Object.keys(resourceData).some(function (item) {
            // the fields are not part of the stored definition - a missing one is created above (`fieldCreated`),
            // and their list is never the same as anything stored, which would rebuild the resource on every boot
            if (item === "field") {
                return false;
            }
            return resourceDataCurrent[item] !== resourceData[item as keyof ResourceInsert];
        });
        if (updated) {
            await database.resource.data.update({
                ...resourceDataCurrent,
                ...resourceData,
                // whoever initializes it now - not the one who changed the stored record last
                updated_by: resourceData.created_by
            });
            await core.cache.core.initializeResourceDefinition();
        }
        const onDeleteChanged = await applyOnDelete(resourceData);
        if (updated || fieldCreated || onDeleteChanged) {
            await core.cache.core.initializeCustomResource(resourceData.code);
            await core.cache.session.rebuild();
        }
        return core.cache.core.getResourceByKey(
            "resource",
            "uuid",
            resourceDataCurrent.uuid
        );
    }
    await createTable(resourceData.code, schema);
    await createIndexes(resourceData.code, index ?? [], false, true);
    // the template names who created and changed a record
    await issuer.ensureTable(resourceData.code, ["created_by", "updated_by"].filter(name => name in schema));
    const uuid = shared.uuid.create();
    resourceData.uuid = uuid;
    await database.resource.data.create({
        ...resourceData,
        field: fieldDataInsert
    });
    await core.cache.core.initializeResourceDefinition();
    if (fieldDataInsert) {
        for (const fieldData of fieldDataInsert) {
            if (!fieldData.resource) {
                fieldData.resource = resourceData.code;
            }
            await hook["field/create"](fieldData, { skip_cache: true });
        }
    }
    await applyOnDelete(resourceData);
    await core.cache.core.initializeCustomResource(resourceData.code);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("resource", "uuid", uuid);
}

/**
 * stores the delete behaviour of the relation fields the extension declares - only when it differs, so a boot that
 * changes nothing rebuilds nothing
 */
async function applyOnDelete(resourceData: ResourceInsertModified): Promise<boolean> {
    let changed = false;
    for (const fieldData of resourceData.field ?? []) {
        if (fieldData.on_delete === undefined) {
            continue;
        }
        if (fieldData.on_delete !== null && !["cascade", "nullify", "restrict"].includes(fieldData.on_delete)) {
            throw `invalid on_delete ${fieldData.on_delete} of the field ${resourceData.code}.${fieldData.code}`;
        }
        const stored = await database.field.data.getByCode(fieldData.code, resourceData.code);
        if ((stored?.on_delete ?? null) !== (fieldData.on_delete ?? null)) {
            await database.field.data.setOnDelete(resourceData.code, fieldData.code, fieldData.on_delete ?? null);
            changed = true;
        }
    }
    if (changed) {
        await core.cache.core.initializeResourceDefinition();
        await core.cache.core.initializeResource("field");
    }
    return changed;
}
