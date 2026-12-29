import type {
    ResourceIdentifier,
    ResourceUUID,
    Slug,
    SharedTemplateInsert,
    SharedTemplateRaw,
    ResourceHasResourceRaw,
    SharedTemplateUpdate,
    ResourceTable,
    ExtendIssuer,
    OrderArticleSnapshot
} from "@types";

import format from "pg-format";

import connection, { type Queryable } from "@src/scripts/database/setup/connection.js";
import { toComponentPermission } from "@src/scripts/shared/permission.js";
import database from "@src/scripts/database/index.js";
import { getResourceByKey } from "@src/scripts/core/cache/core.js";
import { getColumns } from "@src/scripts/database/setup/initialize.js";
import shared from "@src/scripts/shared/index.js";
import { getSchemaColumn } from "@src/scripts/shared/visibility.js";
import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";

export async function create(
    resourceData: SharedTemplateInsert,
    resourceCode: ResourceIdentifier,
    client: Queryable = connection
): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        slug = null,
        page_uuid = null,
        sitemap_exclude = false
    } = resourceData;
    const created_by = getCreatedBy(resourceData);
    const status = getStatusColumn(resourceCode);
    const column = ["uuid", "slug", "page_uuid", "sitemap_exclude", "created_by"];
    const value: unknown[] = [uuid, slug, page_uuid, sitemap_exclude, created_by];
    if (status) {
        column.push(status);
        value.push(getStatusValue(resourceData, status) ?? false);
    }
    await client.query(
        format(
            "INSERT INTO %I (%I) VALUES (%s)",
            resourceCode,
            column,
            column.map((_, index) => `\$${index + 1}`).join(", ")
        ),
        value
    );
    return uuid;
}

export async function get(
    resourceUuid: ResourceUUID,
    resourceCode: ResourceIdentifier
): Promise<SharedTemplateRaw | null> {
    const result = await connection.query<SharedTemplateRaw>(
        format("SELECT * FROM %I WHERE uuid = $1", resourceCode),
        [resourceUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

/**
 * gets several items of a resource at once, mapped by their uuid
 */
export async function getMany(
    resourceUuids: ResourceUUID[],
    resourceCode: ResourceIdentifier
): Promise<Map<ResourceUUID, SharedTemplateRaw>> {
    const result = new Map<ResourceUUID, SharedTemplateRaw>();
    if (resourceUuids.length === 0) {
        return result;
    }
    const rows = await connection.query<SharedTemplateRaw>(
        format("SELECT * FROM %I WHERE uuid = ANY($1)", resourceCode),
        [resourceUuids]
    );
    for (const row of rows.rows) {
        result.set(row.uuid, row);
    }
    return result;
}

export async function getBySlug(
    slug: Slug,
    resourceCode: ResourceIdentifier
): Promise<SharedTemplateRaw | null> {
    const result = await connection.query<SharedTemplateRaw>(
        format("SELECT * FROM %I WHERE slug = $1", resourceCode),
        [slug]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function getParentUuid(
    resourceUuid: ResourceUUID,
    resource: ResourceIdentifier,
    code: string
): Promise<ResourceUUID | null> {
    const result = await connection.query<ResourceHasResourceRaw>(
        "SELECT * FROM resource_has_resource WHERE target_resource_uuid = $1 AND target_resource = $2 AND code = $3",
        [resourceUuid, resource, code]
    );
    return result.rows.length > 0 ? (result.rows.at(0)?.source_resource_uuid ?? null) : null;
}

export async function getParent<T>(
    resourceUuid: ResourceUUID,
    resource: ResourceTable,
    code: string
): Promise<T | Record<string, any> | null> {
    const parentUuid = await getParentUuid(resourceUuid, resource, code);
    if (!parentUuid) {
        return null;
    }
    const data = await database[resource].data.get(parentUuid);
    if (!data) {
        return null;
    }
    const extended = await database[resource].shared.extend(data as never, {
        // recursive: false,
        issuer: "shared_get_parent"
    });
    return extended;
}

export async function getChildrenUuid(
    resourceUuid: ResourceUUID,
    resource: ResourceIdentifier,
    code: string
): Promise<ResourceUUID[] | null> {
    const result = await connection.query<ResourceHasResourceRaw>(
        "SELECT * FROM resource_has_resource WHERE source_resource_uuid = $1 AND target_resource = $2 AND code = $3",
        [resourceUuid, resource, code]
    );
    return result.rows.length > 0
        ? result.rows.map(function (item) {
              return item.target_resource_uuid;
          })
        : null;
}

export async function getChildren<T>(
    resourceUuid: ResourceUUID,
    resource: ResourceTable,
    code: string
): Promise<(T | Record<string, any>)[] | null> {
    const childrenUuid = await getChildrenUuid(resourceUuid, resource, code);
    if (!childrenUuid) {
        return null;
    }
    const result = [];
    for (const uuid of childrenUuid) {
        const data = await database[resource].data.get(uuid);
        await database[resource].shared.extend(data as never, {
            // recursive: false,
            issuer: "shared_get_children"
        });
        if (!data) {
            continue;
        }
        result.push(data);
    }
    return result.length > 0 ? result : null;
}

export async function remove(
    resourceUuid: ResourceUUID,
    resourceCode: ResourceIdentifier
): Promise<void> {
    await connection.query(format("DELETE FROM %I WHERE uuid = $1", resourceCode), [resourceUuid]);
    await database.resource_has_resource.all.clearBySourceResourceAndUuid(
        resourceCode,
        resourceUuid
    );
}

export async function update(
    resourceData: SharedTemplateUpdate,
    resourceCode: ResourceIdentifier,
    client: Queryable = connection
): Promise<void> {
    const {
        uuid,
        slug,
        page_uuid,
        sitemap_exclude = false
    } = resourceData;
    const updated_by = getUpdatedBy(resourceData);
    const status = getStatusColumn(resourceCode);
    await client.query(
        format(
            "UPDATE %I SET updated_by = $1, slug = $2, page_uuid = $3, sitemap_exclude = $4%s WHERE uuid = $5",
            resourceCode,
            status ? format(", %I = $6", status) : ""
        ),
        [
            updated_by,
            slug,
            page_uuid,
            sitemap_exclude,
            uuid,
            ...(status ? [getStatusValue(resourceData, status) ?? true] : [])
        ]
    );
}

/**
 * the column of a custom resource that says whether an item is delivered outside the backend: `published` on the
 * templates that have it (blank, article, page, post), `active` on a template whose items are accounts (business),
 * null on one without either (membership)
 */
function getStatusColumn(resourceCode: ResourceIdentifier): "published" | "active" | null {
    const column = getSchemaColumn(resourceCode);
    if (!column) {
        return "published";
    }
    return "published" in column ? "published" : "active" in column ? "active" : null;
}

/** the value of the status column - `published`, or `active` where the template has that instead */
function getStatusValue(resourceData: SharedTemplateInsert | SharedTemplateUpdate, status: "published" | "active"): boolean | undefined {
    const data = resourceData as { published?: boolean; active?: boolean };
    return status === "active" ? data.active ?? data.published : data.published;
}

export async function updateProperty(
    resource: ResourceIdentifier,
    uuid: ResourceUUID,
    property: string,
    value: any
) {
    await connection.query(format("UPDATE %I SET %I = $1 WHERE uuid = $2", resource, property), [
        value,
        uuid
    ]);
}

export async function extend<R extends Record<string, any>, T extends R>(
    resourceData: R,
    resource: ResourceIdentifier,
    resourcesToExtend: {
        resource: ResourceIdentifier;
        code: string;
    }[],
    options?: {
        /** wether or not to further extend the linked resources, defaults to false */
        skip_extend?: boolean | undefined;
        /** wether or not to to take resource data from the database or core cache, defaults to false */
        prefer_cache?: boolean | undefined;
        /** allows overwriting the issuer signature */
        issuer?: ExtendIssuer;
    }
): Promise<T> {
    for (const { resource: item, code } of resourcesToExtend) {
        const resourceUuids =
            await database.resource_has_resource.all.getBySourceResourceAndCode(
                resource,
                resourceData.uuid,
                code,
                true
            );
        const alreadyHasItems =
            resourceData[code] && Array.isArray(resourceData[code]);
        if (!alreadyHasItems && !resourceUuids) {
            (resourceData as Record<string, any>)[code] = null;
            continue;
        }
        if (!resourceUuids) {
            continue;
        }
        const extended = [];
        for (const { target_resource_uuid: uuid, config } of resourceUuids) {
            if (options?.prefer_cache) {
                try {
                    const data = getResourceByKey(resource, "uuid", uuid);
                    if (data) {
                        extended.push(data);
                        continue;
                    }
                } catch (error) {}
            }
            // built-in resources are statically-imported `database` modules; a custom
            // resource's code is never one of those, so its instances are read through
            // the generic table-name-parameterized shared data layer instead
            const databaseModule = database as Record<string, any>;
            const data = item in database ? await databaseModule[item].data.get(uuid) : await database.shared.data.get(uuid, item);
            if (!data) {
                // an order keeps the line of a deleted article, a cart loses it
                const snapshot = (config as unknown as { snapshot?: OrderArticleSnapshot } | null)?.snapshot;
                if (resource === "order" && item === "article" && snapshot) {
                    extended.push(database.order.shared.getDeletedArticle(uuid, snapshot));
                }
                continue;
            }
            if (!options?.skip_extend && item in database) {
                await databaseModule[item].shared.extend(data as never, {
                    issuer: options?.issuer ?? "shared_extend",
                    prefer_cache: options?.prefer_cache
                });
            }
            switch (resource) {
                case "cart":
                case "order":
                    Object.assign(data, config);
                    break;
                // what the role may do with the resources of the component
                case "role":
                    if (item === "component") {
                        (data as Record<string, any>).permission = toComponentPermission((config as unknown as { permission?: unknown } | null | undefined)?.permission);
                    }
                    break;
            }
            extended.push(data);
        }
        (resourceData as Record<string, any>)[code] = alreadyHasItems
            ? resourceData[code].concat(extended)
            : extended;
    }
    return resourceData as T;
}

export async function insert(
    resource: ResourceIdentifier,
    insertObject: Record<string, any>,
    ignoreUnknownFields?: boolean
): Promise<void> {
    if (ignoreUnknownFields) {
        const columnsPresent = (await getColumns(resource)).map(item => item.name);
        for (const key in insertObject) {
            if (columnsPresent.includes(key)) {
                continue;
            }
            delete insertObject[key];
        }
    }
    for (const key in insertObject) {
        switch (key) {
            case "created_at":
            case "updated_at":
                insertObject[key] = new Date(insertObject[key]);
                break;
            case "content":
                insertObject[key] = JSON.stringify(insertObject[key]);
                break;
            default:
                // a list is a json value here (no column is an array of postgres) - pg-format would write it as a list of values
                if (Array.isArray(insertObject[key])) {
                    insertObject[key] = JSON.stringify(insertObject[key]);
                }
                break;
        }
    }
    await connection.query(format("INSERT INTO %I (%I) VALUES (%L)", resource, Object.keys(insertObject), Object.values(insertObject)));
}