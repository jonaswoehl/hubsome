import type {
    Field,
    FieldInsert,
    FieldRaw,
    FieldType,
    FieldUpdate,
    Resource,
    ResourceHasResourceRaw,
    ResourceIdentifier,
    ResourceRaw,
    ResourceUUID
} from "@types";

import format from "pg-format";
import { AsyncLocalStorage } from "node:async_hooks";

import type { PoolClient } from "pg";

import connection, { transaction, type Queryable } from "@src/scripts/database/setup/connection.js";
import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { getColumns } from "@src/scripts/database/setup/initialize.js";
import type { UpdateData } from "@src/scripts/database/resource_has_resource/all.js";
import { getEventContext } from "@src/scripts/hook/event/context.js";
import { toInputDate } from "@src/scripts/shared/date.js";
import { editorCardHtml, extendEditorFields, toEditorBlocks } from "@src/scripts/editor/editor.js";

/**
 * @todo move allowing fields for resource to resource definitions in each individual database/resource/setup file
 */
export const resource = [
    "article",
    "business",
    "member",
    "membership",
    "order",
    "page",
    "post",
    "promotion",
    "unit",
    "user"
];

export function getResourceValid(): ResourceIdentifier[] {
    const resources = core.cache.core.get<Resource>("resource");
    if (!resources) {
        return resource;
    }
    const result = [];
    result.push(...resource);
    result.push(
        ...resources.map(function (item) {
            return item.code;
        })
    );
    return result;
}

export const typeDefault: FieldType[] = [
    {
        uuid: "text",
        name: "Text",
        sql_type: "TEXT"
    },
    {
        uuid: "html",
        name: "HTML",
        sql_type: "TEXT"
    },
    {
        uuid: "editor",
        name: "Editor",
        sql_type: "JSONB"
    },
    {
        uuid: "json",
        name: "JSON",
        sql_type: "JSONB"
    },
    {
        uuid: "variable",
        name: "General",
        sql_type: "VARCHAR(255)"
    },
    {
        uuid: "decimal",
        name: "Decimal",
        sql_type: "DECIMAL(20,4)"
    },
    {
        uuid: "decimal_precise",
        name: "Decimal (high precision)",
        sql_type: "DECIMAL(20,8)"
    },
    {
        uuid: "integer",
        name: "Integer",
        sql_type: "BIGINT"
    },
    {
        uuid: "boolean",
        name: "Checkbox",
        sql_type: "BOOLEAN"
    },
    {
        uuid: "select",
        name: "Select",
        sql_type: "VARCHAR(255)"
    },
    {
        uuid: "select_custom",
        name: "Select (custom)",
        sql_type: "VARCHAR(255)"
    },
    {
        uuid: "multi_select",
        name: "Multi select",
        sql_type: "TEXT"
    },
    {
        uuid: "media",
        name: "Image upload",
        sql_type: "VARCHAR(50)"
    },
    {
        uuid: "multi_media",
        name: "Multiple images upload",
        sql_type: "TEXT"
    },
    {
        uuid: "file",
        name: "File upload",
        sql_type: "VARCHAR(50)"
    },
    {
        uuid: "date",
        name: "Timestamp",
        sql_type: "TIMESTAMP"
    },
    {
        uuid: "color",
        name: "Color",
        sql_type: "VARCHAR(50)"
    }
];

function getFieldType(type: string): FieldType {
    const fieldType = typeDefault.find(function (item) {
        return item.uuid === type;
    });
    if (!fieldType) {
        throw "field type not found";
    }
    return fieldType
}

/**
 * the value of a field as its column stores it - the blocks of an editor field and the value of a json field as json
 * (from a list or an object, or from its text as the backend sends it), the value of a date field as a date, every
 * other value as it is
 */
export function toFieldValue(fieldData: Pick<Field, "code" | "type">, value: unknown): unknown {
    switch (fieldData.type) {
        case "editor": {
            const content = toEditorBlocks(value, editorCardHtml, fieldData.code);
            return content ? JSON.stringify(content) : null;
        }
        case "json": {
            if (value === null || value === undefined || (typeof value === "string" && value.trim() === "")) {
                return null;
            }
            if (typeof value !== "string") {
                return JSON.stringify(value);
            }
            try {
                return JSON.stringify(JSON.parse(value));
            } catch (error) {
                throw `the field ${fieldData.code} holds no valid json`;
            }
        }
        case "date": {
            try {
                // without a zone (an input of a form) it is the time where the one who sent the form is, otherwise that of the app
                return toInputDate(value, getEventContext()?.timezone);
            } catch {
                throw `the field ${fieldData.code} holds no valid date`;
            }
        }
        default:
            return value;
    }
}

/**
 * a field and the column of its resource, together or none of them - gives the uuid of the field
 */
export async function createWithColumn(fieldData: FieldInsert): Promise<ResourceUUID> {
    return await transaction(async function (client) {
        const created = await database.field.data.create(fieldData, client);
        await createResourceField(fieldData, client);
        return created;
    });
}

export async function createResourceField(fieldData: Field | FieldRaw | FieldInsert, client: Queryable = connection): Promise<void> {
    const { resource, code, unique, type } = fieldData;
    for (const key in fieldData) {
        if (fieldData[key as keyof FieldInsert] === undefined) {
            throw `missing ${key}`;
        }
    }
    const fieldType = getFieldType(type);
    await insertColumn(resource, code, fieldType.sql_type, unique, client);
}

export async function insertColumn(
    resource: ResourceIdentifier,
    columnName: string,
    dataType: FieldType["sql_type"],
    unique?: boolean,
    client: Queryable = connection
) {
    await client.query(format("ALTER TABLE %I ADD COLUMN %I %s", resource, columnName, dataType) + (unique ? " UNIQUE" : ""));
}

export async function renameColumn(resource: ResourceIdentifier, from: string, to: string, client: Queryable = connection): Promise<void> {
    await client.query(format("ALTER TABLE %I RENAME COLUMN %I TO %I", resource, from, to));
}

/**
 * adds or removes the constraint of `unique` - only called when it changes
 */
export async function updateColumn(fieldData: Field | FieldUpdate, client: Queryable = connection) {
    const { resource, code, unique, type } = fieldData;
    for (const key in fieldData) {
        if (fieldData[key as keyof FieldUpdate] === undefined) {
            throw `missing ${key}`;
        }
    }
    getFieldType(type);
    // found by its column - its name holds the ids the table and the column had when it was added
    const { rows } = await client.query<{ name: string }>(
        `SELECT c.conname AS name FROM pg_constraint c
         JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
         WHERE c.conrelid = to_regclass(quote_ident($1)) AND c.contype = 'u' AND cardinality(c.conkey) = 1 AND a.attname = $2`,
        [resource, code]
    );
    for (const { name } of rows) {
        await client.query(format("ALTER TABLE %I DROP CONSTRAINT %I", resource, name));
    }
    if (unique) {
        await client.query(format("ALTER TABLE %I ADD UNIQUE (%I)", resource, code));
    }
}

export async function updateResourceField(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    fieldValue: any,
    fieldData: Field | FieldRaw
): Promise<void> {
    switch (fieldData.type) {
        case "multi_select":
            await setResourceHasResourceField(
                resource,
                resourceUuid,
                typeof fieldValue === "string"
                    ? fieldValue.split(",")
                    : fieldValue,
                fieldData
            );
            return;
        default:
            await setResourceFieldValue(
                resource,
                resourceUuid,
                fieldValue,
                fieldData
            );
            return;
    }
}

/**
 * the fields of a resource as the core cache holds them - read from the database while the cache does not know them yet
 */
async function getResourceFields(
    resource: ResourceIdentifier,
    codes: Field["code"][]
): Promise<Map<Field["code"], Field | FieldRaw>> {
    const fields = new Map<Field["code"], Field | FieldRaw>();
    for (const item of core.cache.core.get<Field>("field") ?? []) {
        if (item.resource === resource) {
            fields.set(item.code, item);
        }
    }
    if (codes.some(code => !fields.has(code))) {
        for (const item of (await database.field.all.getByResource(resource)) ?? []) {
            fields.set(item.code, item);
        }
    }
    return fields;
}

/**
 * writes the values of several fields of a resource item at once - the plain fields with a single `UPDATE`,
 * the links of the `multi_select` fields with a single `DELETE` and `INSERT` - within a transaction of their own, or the one of `client`
 */
export async function updateResourceFields(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    fieldValues: { code: Field["code"]; value: any }[] | null | undefined,
    client?: PoolClient
): Promise<void> {
    if (!fieldValues || fieldValues.length === 0) {
        return;
    }
    const fields = await getResourceFields(
        resource,
        fieldValues.map(item => item.code)
    );
    const columns: string[] = [];
    const values: any[] = [];
    const linkCodes: string[] = [];
    const links: any[][] = [];
    for (const { code, value } of fieldValues) {
        const fieldData = fields.get(code);
        if (!fieldData) {
            throw `field with code ${code} not found`;
        }
        if (fieldData.type !== "multi_select") {
            values.push(toFieldValue(fieldData, value));
            columns.push(format("%I = $%s", code, values.length));
            continue;
        }
        if (!fieldData.source_resource) {
            throw `missing source_resource on field with uuid ${fieldData.uuid}`;
        }
        linkCodes.push(code);
        const items: MultiSelectFieldValueItem[] =
            (typeof value === "string" ? value.split(",") : value) ?? [];
        for (const item of items) {
            const isReference = typeof item === "object" && item !== null;
            const config = isReference ? (item.data ?? null) : null;
            links.push([
                code,
                resourceUuid,
                resource,
                isReference ? item.uuid : item,
                fieldData.source_resource,
                config ? JSON.stringify(config) : null
            ]);
        }
    }
    const write = async function (queryable: PoolClient): Promise<void> {
        if (columns.length > 0) {
            await queryable.query(
                format("UPDATE %I SET %s WHERE uuid = $%s", resource, columns.join(", "), values.length + 1),
                [...values, resourceUuid]
            );
        }
        if (linkCodes.length > 0) {
            await queryable.query(
                "DELETE FROM resource_has_resource WHERE source_resource = $1 AND source_resource_uuid = $2 AND code = ANY($3)",
                [resource, resourceUuid, linkCodes]
            );
        }
        if (links.length > 0) {
            await queryable.query(
                format("INSERT INTO resource_has_resource (code, source_resource_uuid, source_resource, target_resource_uuid, target_resource, config) VALUES %L", links)
            );
        }
    };
    if (client) {
        await write(client);
        return;
    }
    await transaction(write);
}

/**
 * a `multi_select` field's incoming value is either a plain array of target resource uuids, or an array of `{ uuid, data }`
 * objects, where `data` is persisted per-link in `resource_has_resource` and later re-exposed as `field_data` when the field is extended
 */
export type MultiSelectFieldValueItem =
    | ResourceUUID
    | {
        uuid: ResourceUUID;
        data?: Record<string, any> | null;
    };

export async function setResourceHasResourceField(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    fieldValue: MultiSelectFieldValueItem[] | null | undefined,
    fieldData: Field | FieldRaw
): Promise<void> {
    if (!fieldData.source_resource) {
        throw `missing source_resource on field with uuid ${fieldData.uuid}`;
    }
    const dataArray: UpdateData[] = [];
    if (fieldValue) {
        for (const item of fieldValue) {
            const isReference = typeof item === "object" && item !== null;
            dataArray.push({
                target_resource_uuid: isReference ? item.uuid : item,
                target_resource: fieldData.source_resource,
                config: isReference ? (item.data ?? null) : null
            });
        }
    }
    await database.resource_has_resource.all.update(
        resource,
        resourceUuid,
        fieldData.code,
        dataArray.length > 0 ? dataArray : null
    );
}

export async function setResourceFieldValue(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    fieldValue: any,
    fieldData: Field | FieldRaw
): Promise<void> {
    await connection.query(format("UPDATE %I SET %I = $1 WHERE uuid = $2", resource, fieldData.code), [
        toFieldValue(fieldData, fieldValue),
        resourceUuid
    ]);
}

export async function updateResourceFieldByCode(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    fieldCode: Field["code"],
    fieldValue: any
): Promise<void> {
    const field = await database.field.data.getByCode(fieldCode, resource);
    if (!field) {
        throw `field for code: ${fieldCode} and resource: ${resource} not found`;
    }
    await connection.query(format("UPDATE %I SET %I = $1 WHERE uuid = $2", resource, field.code), [
        fieldValue,
        resourceUuid
    ]);
}

export async function removeResourceField(
    fieldUuid: ResourceUUID
): Promise<void> {
    const field = await database.field.data.get(fieldUuid);
    if (!field) {
        throw `field with uuid ${fieldUuid} not found`;
    }
    const resourceColumns = await getColumns(field.resource);
    if (!resourceColumns.some(item => item.name === field.code)) {
        throw "column does not exist";
    }
    await connection.query(format("ALTER TABLE %I DROP COLUMN %I", field.resource, field.code));
}

type FieldComposed = {
    value: string;
    prefix: string | null;
    suffix: string | null;
    compiled: string | null;
};

/**
 * values of fields that have a prefix and/or suffix are compiled accordingly
 */
export function composeField(
    fieldValue: any,
    fieldCode: Field["code"],
    field: Field[]
): FieldComposed | null {
    const coreCacheField = field ?? core.cache.core.get<Field>("field");
    if (!coreCacheField) {
        throw "no fields found";
    }
    const fieldIndex = coreCacheField.findIndex(function (item) {
        return item.code === fieldCode;
    });
    if (fieldIndex === -1) {
        throw "field not found";
    }
    const fieldCurrent = coreCacheField.find(function (item) {
        return item.code === fieldCode;
    });
    if (!fieldCurrent) {
        throw `no matching field for code ${fieldCode} found`;
    }
    let result: FieldComposed | null = null;
    if (fieldValue === null) {
        return result;
    }
    if (fieldCurrent.prefix === null && fieldCurrent.suffix === null) {
        return fieldValue;
    }
    result = {
        value: fieldValue,
        prefix: fieldCurrent.prefix !== null ? fieldCurrent.prefix : null,
        suffix: fieldCurrent.suffix !== null ? fieldCurrent.suffix : null,
        compiled: null
    };
    let resultString = "";
    if (result.prefix !== null) {
        resultString += result.prefix + " ";
    }
    resultString += fieldValue;
    if (result.suffix !== null) {
        resultString += " " + result.suffix;
    }
    result.compiled = resultString;
    return result;
}

export function markField(
    resource: ResourceIdentifier,
    resourceItem: Record<string, any>,
    field?: Field[]
): object | void {
    if (field) {
        resourceItem.field = field;
        return;
    }
    resourceItem.field = null;
    const coreCacheField = core.cache.core.get<Field>("field");
    if (!coreCacheField) {
        return;
    }
    resourceItem.field = coreCacheField.filter(function (item) {
        return item.resource === resource;
    });
    return resourceItem;
}

export function segmentField(
    resource: ResourceIdentifier,
    resourceItem: Record<string, any>,
    field?: Field[]
): object {
    let fieldResource = null;
    if (typeof field === undefined) {
        const coreCacheField = core.cache.core.get<Field>("field");
        if (!coreCacheField) {
            throw "no fields found";
        }
        fieldResource = coreCacheField.filter(function (item) {
            return item.resource === resource;
        });
    } else {
        fieldResource = [...(field ?? [])];
    }
    for (const item of fieldResource) {
        const key = item.code;
        const regexSubdivided = /__/gm;
        if (regexSubdivided.test(key) === true) {
            const keyComponent = key.split(regexSubdivided);
            const keyMain = keyComponent[0];
            const keyTarget = keyComponent[1];
            if (!keyMain || !keyTarget) {
                throw "can not determine key main or target";
            }
            // if (keyMain in resourceItem) {
            //    throw "key already exists"
            // }
            if (
                typeof resourceItem[keyMain] !== "object" ||
                resourceItem[keyMain] === null
            ) {
                resourceItem[keyMain] = {};
            }
            resourceItem[keyMain][keyTarget] = composeField(
                resourceItem[key],
                key,
                fieldResource
            );
            delete resourceItem[key];
        }
    }
    return resourceItem;
}

export function extend(fieldItem: FieldRaw): Field {
    fieldItem._resource = "field";
    return fieldItem as Field;
}

/**
 * a linked resource can itself have select/multi_select fields  
 * this bounds how many hops of linked resources get resolved, to avoid unbounded/circular recursion
 */
const fieldDataExtendDepthMax = 4;

/**
 * the depth a linked resource with an own `database.<code>.shared.extend` is resolved at - that extend
 * calls `extendFieldData` without a depth of its own, which would restart the count at 0 and let a
 * cycle of select fields (e.g. member -> project_collection -> owner member -> ...) recurse forever
 */
const fieldDataExtendDepth = new AsyncLocalStorage<number>();

/**
 * marks and extends a resource data object that was resolved through a `select`/`multi_select` field  
 * handling both statically defined resources (own `database.<code>.shared.extend`) and dynamically registered ones (only known via `database.resource`), then resolves its own nested fields
 */
async function extendLinkedResourceData(
    resourceAll: ResourceRaw[] | null,
    sourceResource: ResourceIdentifier,
    data: Record<string, any>,
    depth: number
): Promise<void> {
    const sourceResourceDefinition =
        resourceAll?.find(function (item) {
            return item.code === sourceResource;
        }) ?? null;
    if (sourceResourceDefinition) {
        markField(sourceResource, data);
        data._resource = sourceResourceDefinition.template;
        data._resource_alias = sourceResourceDefinition.code;
    } else {
        const databaseModule = (database as Record<string, any>)[sourceResource];
        if (databaseModule?.shared?.extend) {
            // the extend resolves the fields of the resource itself, one level further down
            await fieldDataExtendDepth.run(depth + 1, () => databaseModule.shared.extend(data as never));
            return;
        }
    }
    await extendFieldData(data, depth + 1);
}

/**
 * the links of every `multi_select` field of a resource item, read at once and grouped by the code of their field
 */
async function getLinksByCode(
    resourceData: Record<string, any>
): Promise<Map<string, ResourceHasResourceRaw[]>> {
    const linksByCode = new Map<string, ResourceHasResourceRaw[]>();
    const resources = new Set<ResourceIdentifier>();
    for (const fieldItem of resourceData.field as Field[]) {
        if (fieldItem.type === "multi_select" && fieldItem.source_resource) {
            resources.add(fieldItem.resource);
        }
    }
    for (const resource of resources) {
        const links = await database.resource_has_resource.all.getBySourceResource(
            resource,
            resourceData.uuid
        );
        for (const link of links ?? []) {
            const linksOfCode = linksByCode.get(link.code) ?? [];
            linksOfCode.push(link);
            linksByCode.set(link.code, linksOfCode);
        }
    }
    return linksByCode;
}

/**
 * extend resource fields that link to other resources (e.g. select, multi select) with the according resource data
 */
export async function extendFieldData(
    resourceData: Record<string, any>,
    depth = fieldDataExtendDepth.getStore() ?? 0
): Promise<object> {
    if (!resourceData.field) {
        return resourceData;
    }
    await extendEditorFields(resourceData, resourceData.field);
    if (depth >= fieldDataExtendDepthMax) {
        return resourceData;
    }
    // the core cache holds the custom resource definitions - except while the app boots, before they are cached
    const resourceAll: ResourceRaw[] | null = core.cache.core.cache.has("resource")
        ? core.cache.core.get<ResourceRaw>("resource")
        : await database.resource.all.get();
    const linksByCode = await getLinksByCode(resourceData);
    for (const fieldItem of resourceData.field) {
        if (!fieldItem.source_resource) {
            continue;
        }
        switch (fieldItem.type) {
            case "multi_select":
                const extendedData = [];
                const linkedResources = linksByCode.get(fieldItem.code);
                if (!linkedResources) {
                    continue;
                }
                const linkedData = await database.shared.data.getMany(
                    linkedResources.map(item => item.target_resource_uuid),
                    fieldItem.source_resource
                );
                // an item linked more than once gets a copy of its own per link, as each carries its own `field_data`
                const linkedTwice = new Set<ResourceUUID>();
                const linkedOnce = new Set<ResourceUUID>();
                for (const { target_resource_uuid: uuid } of linkedResources) {
                    (linkedOnce.has(uuid) ? linkedTwice : linkedOnce).add(uuid);
                }
                for (const linkedResource of linkedResources) {
                    try {
                        const row = linkedData.get(linkedResource.target_resource_uuid);
                        if (!row) {
                            throw `can not find ${fieldItem.source_resource} with uuid ${linkedResource.target_resource_uuid}`;
                        }
                        const data: Record<string, any> = linkedTwice.has(linkedResource.target_resource_uuid)
                            ? structuredClone(row)
                            : row;
                        await extendLinkedResourceData(
                            resourceAll,
                            fieldItem.source_resource,
                            data,
                            depth
                        );
                        if (
                            linkedResource.config &&
                            Object.keys(linkedResource.config).length > 0
                        ) {
                            (data as Record<string, any>).field_data =
                                linkedResource.config;
                        }
                        extendedData.push(data);
                    } catch (error) {
                        continue;
                    }
                }
                resourceData[fieldItem.code] = extendedData;
                break;
            case "select":
                try {
                    if (!resourceData[fieldItem.code]) {
                        break;
                    }
                    const data = await database.shared.data.get(
                        resourceData[fieldItem.code],
                        fieldItem.source_resource
                    );
                    if (!data) {
                        break;
                    }
                    await extendLinkedResourceData(
                        resourceAll,
                        fieldItem.source_resource,
                        data,
                        depth
                    );
                    resourceData[fieldItem.code] = data;
                } catch (error) {}
                break;
        }
    }
    return resourceData;
}

/** the definitions of the fields, no content - open to every reader, see `ResourceVisibility` */
export function isVisible(): boolean {
    return true;
}
