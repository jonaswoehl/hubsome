import type { API, APIInsert, APIRaw, APIUpdate, Resource, ResourceUUID } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import core from "@src/scripts/core/index.js";

import { getApiCustomEndpointResourceKeyAll } from "@src/scripts/theme/active.js";

export class InitConfig {
    access: API["config"]["access"];
    property: API["config"]["property"];
    resource: API["config"]["resource"];
    constructor() {
        this.access = {
            permission: {
                create: true,
                read: true,
                update: true,
                delete: true
            }
        };
        this.property = {
            mode: "exclude",
            key: null
        };
        this.resource = {
            article: {
                active: true,
                filter: {
                    query: null
                },
                property: {
                    mode: null,
                    key: null
                },
                permission: {
                    create: true,
                    read: true,
                    update: true,
                    delete: true
                }
            },
            backup: {
                active: true,
                filter: {
                    query: null
                },
                property: {
                    mode: null,
                    key: null
                },
                permission: {
                    create: true,
                    read: true,
                    update: true,
                    delete: true
                }
            },
            order: {
                active: true,
                filter: {
                    query: null
                },
                property: {
                    mode: null,
                    key: null
                },
                permission: {
                    create: true,
                    read: true,
                    update: true,
                    delete: true
                }
            },
            page: {
                active: true,
                filter: {
                    query: null
                },
                property: {
                    mode: null,
                    key: null
                },
                permission: {
                    create: true,
                    read: true,
                    update: true,
                    delete: true
                }
            },
            post: {
                active: true,
                filter: {
                    query: null
                },
                property: {
                    mode: null,
                    key: null
                },
                permission: {
                    create: true,
                    read: true,
                    update: true,
                    delete: true
                }
            }
        };
    }
}

/**
 * fills in a default, fully-active resource permission entry for every given resource key, 
 * e.g. for resource keys derived from custom api endpoints
 */
export function mergeResourceDefault(
    resource: API["config"]["resource"],
    resourceKeyAll: string[]
): API["config"]["resource"] {
    for (const key of resourceKeyAll) {
        if (resource[key]) {
            continue;
        }
        resource[key] = {
            active: true,
            filter: {
                query: null
            },
            property: {
                mode: null,
                key: null
            },
            permission: {
                create: true,
                read: true,
                update: true,
                delete: true
            }
        };
    }
    return resource;
}

/**
 * fills in all fully-active resource permission entries for all default and custom resources
 */
export function mergeAllResourcesDefault(
    resource: API["config"]["resource"]
): API["config"]["resource"] {
    return mergeResourceDefault(resource, [
        ...getApiCustomEndpointResourceKeyAll(),
        ...(core.cache.core.get<Resource>("resource")?.map(item => item.code) ?? [])
    ]);
}

export async function get(apiUuid: ResourceUUID): Promise<APIRaw | null> {
    const result = await connection.query<APIRaw>(
        "SELECT * FROM api WHERE uuid = $1",
        [apiUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function create(apiData: APIInsert): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        token_uuid,
        name,
        description = null,
        rate_limit = null,
        resource = null,
        resource_uuid = null,
        active = false,
        created_by
    } = apiData;
    for (const key in apiData) {
        if (apiData[key as keyof APIInsert] === undefined) {
            throw `missing ${key}`;
        }
    }
    const config = apiData.config ?? new InitConfig();
    await connection.query(
        "INSERT INTO api (uuid, token_uuid, name, description, rate_limit, resource, resource_uuid, config, active, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)",
        [
            uuid,
            token_uuid,
            name,
            description,
            rate_limit,
            resource,
            resource_uuid,
            JSON.stringify(config),
            active,
            created_by
        ]
    );
    return uuid;
}

export async function update(apiData: APIUpdate): Promise<void> {
    const {
        uuid,
        name,
        description = null,
        rate_limit = null,
        resource = null,
        resource_uuid = null,
        config,
        active = false,
        updated_by
    } = apiData;
    if (
        Array.isArray(config.property.key) &&
        config.property.key.length === 0
    ) {
        config.property.key = null;
    }
    for (const resourceConfig of Object.values(config.resource)) {
        if (
            Array.isArray(resourceConfig.property?.key) &&
            resourceConfig.property.key.length === 0
        ) {
            resourceConfig.property.key = null;
        }
    }
    await connection.query(
        "UPDATE api SET name = $1, description = $2, rate_limit = $3, resource = $4, resource_uuid = $5, config = $6, active = $7, updated_by = $8 WHERE uuid = $9",
        [
            name,
            description,
            rate_limit,
            resource,
            resource_uuid,
            JSON.stringify(config),
            active,
            updated_by,
            uuid
        ]
    );
}

export async function updateToken(apiData: API): Promise<void> {
    const { uuid, token_uuid, updated_by } = apiData;
    await connection.query(
        "UPDATE api SET token_uuid = $1, updated_by = $2 WHERE uuid = $3",
        [token_uuid, updated_by, uuid]
    );
}

export async function remove(apiUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM api WHERE uuid = $1", [apiUuid]);
}
