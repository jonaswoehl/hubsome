import type {
    ResourceIdentifier,
    ResourceUUID,
    Slug,
    SharedTemplateInsert,
    SharedTemplateRaw,
    ResourceHasResourceRaw,
    CoreResource,
    SharedTemplateUpdate,
    ResourceTable,
    ResourceBase,
    ExtendIssuer
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import database from "@src/scripts/database/index.js";
import { getResourceByKey } from "@src/scripts/core/cache/core.js";
import { getColumns } from "@src/scripts/database/setup/initialize.js";
import shared from "@src/scripts/shared/index.js";

export async function create(
    resourceData: SharedTemplateInsert,
    resourceCode: ResourceIdentifier
): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        slug = null,
        page_uuid = null,
        sitemap_exclude = false,
        active = false,
        created_by
    } = resourceData;
    await connection.query(
        "INSERT INTO ?? (uuid, slug, page_uuid, sitemap_exclude, active, created_by) VALUES (?, ?, ?, ?, ?, ?)",
        [
            resourceCode,
            uuid,
            slug,
            page_uuid,
            sitemap_exclude,
            active,
            created_by
        ]
    );
    return uuid;
}

export async function get(
    resourceUuid: ResourceUUID,
    resourceCode: ResourceIdentifier
): Promise<SharedTemplateRaw | null> {
    const [rows] = await connection.query<SharedTemplateRaw[]>(
        "SELECT * FROM ?? WHERE uuid=?",
        [resourceCode, resourceUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function getBySlug(
    slug: Slug,
    resourceCode: ResourceIdentifier
): Promise<SharedTemplateRaw | null> {
    const [rows] = await connection.query<SharedTemplateRaw[]>(
        "SELECT * FROM ?? WHERE slug=?",
        [resourceCode, slug]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function getParentUuid(
    resourceUuid: ResourceUUID,
    resource: ResourceIdentifier,
    code: string
): Promise<ResourceUUID | null> {
    const [rows] = await connection.query<ResourceHasResourceRaw[]>(
        "SELECT * FROM resource_has_resource WHERE target_resource_uuid=? AND target_resource=? AND code=?",
        [resourceUuid, resource, code]
    );
    return rows.length > 0 ? (rows.at(0)?.source_resource_uuid ?? null) : null;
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
    const [rows] = await connection.query<ResourceHasResourceRaw[]>(
        "SELECT * FROM resource_has_resource WHERE source_resource_uuid=? AND target_resource=? AND code=?",
        [resourceUuid, resource, code]
    );
    return rows.length > 0
        ? rows.map(function (item) {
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
    await connection.query("DELETE FROM ?? WHERE uuid=?", [
        resourceCode,
        resourceUuid
    ]);
    await database.resource_has_resource.all.clearBySourceResourceAndUuid(
        resourceCode,
        resourceUuid
    );
}

export async function update(
    resourceData: SharedTemplateUpdate,
    resourceCode: ResourceIdentifier
): Promise<void> {
    const { uuid, slug, page_uuid, sitemap_exclude, active, updated_by } =
        resourceData;
    await connection.query(
        "UPDATE ?? SET updated_by=?, slug=?, page_uuid=?, sitemap_exclude=?, active=? WHERE uuid=?",
        [
            resourceCode,
            updated_by,
            slug,
            page_uuid,
            sitemap_exclude,
            active,
            uuid
        ]
    );
}

export async function updateProperty(
    resource: ResourceIdentifier,
    uuid: ResourceUUID,
    property: string,
    value: any
) {
    await connection.query("UPDATE ?? SET ??=? WHERE uuid=?", [
        resource,
        property,
        value,
        uuid
    ]);
}

export async function extend<R extends Record<string, any>, T extends R>(
    resourceData: R,
    resource: ResourceIdentifier,
    resourcesToExtend: {
        resource: ResourceTable;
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
                        console.log(
                            `getting data for ${resource} and linked ${code} with uuid ${uuid} from cache`
                        );
                        extended.push(data);
                        continue;
                    }
                } catch (error) {}
            }
            const data = await database[item].data.get(uuid);
            if (!data) {
                continue;
            }
            if (!options?.skip_extend) {
                await database[item].shared.extend(data as never, {
                    issuer: options?.issuer ?? "shared_extend",
                    prefer_cache: options?.prefer_cache
                });
            }
            switch (resource) {
                case "cart":
                case "order":
                    Object.assign(data, config);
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
        const columnsPresent = (await getColumns(resource)).map(
            function (item) {
                return item.name;
            }
        );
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
        }
    }
    await connection.query("INSERT INTO ?? SET ?", [resource, insertObject]);
}
