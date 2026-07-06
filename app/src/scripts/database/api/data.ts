import type { API, APIInsert, APIRaw, APIUpdate, ResourceUUID } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export class InitConfig {
    access: API["config"]["access"];
    property: API["config"]["property"];
    resource: API["config"]["resource"];
    constructor() {
        this.access = {
            permission: {
                edit: false,
                read: false,
                write: false
            }
        };
        this.property = {
            exclude: null
        };
        this.resource = {
            article: {
                active: false,
                filter: {
                    query: null
                },
                permission: {
                    edit: true,
                    read: true,
                    write: true
                }
            },
            business: {
                active: false,
                filter: {
                    query: null
                },
                permission: {
                    edit: true,
                    read: true,
                    write: true
                }
            },
            member: {
                active: false,
                filter: {
                    query: null
                },
                permission: {
                    edit: true,
                    read: true,
                    write: true
                }
            },
            membership: {
                active: false,
                filter: {
                    query: null
                },
                permission: {
                    edit: true,
                    read: true,
                    write: true
                }
            },
            page: {
                active: false,
                filter: {
                    query: null
                },
                permission: {
                    edit: true,
                    read: true,
                    write: true
                }
            },
            post: {
                active: false,
                filter: {
                    query: null
                },
                permission: {
                    edit: true,
                    read: true,
                    write: true
                }
            },
            tag: {
                active: false,
                filter: {
                    query: null
                },
                permission: {
                    edit: true,
                    read: true,
                    write: true
                }
            }
        };
    }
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
            JSON.stringify(new InitConfig()),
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
        Array.isArray(config.property.exclude) &&
        config.property.exclude.length === 0
    ) {
        config.property.exclude = null;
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
