import connection from "../setup/connection.js";
class InitConfig {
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
            advisor: {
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
            division: {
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

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} apiUuid
 * @returns {Promise<import("@hubsome/types").API | null>}
 */
async function get(apiUuid) {
    const [rows] = await connection.query("SELECT * FROM api WHERE uuid=?", [
        apiUuid
    ]);
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").API} apiData
 * @returns {Promise<void>}
 */
async function create(apiData) {
    const {
        uuid,
        token_uuid,
        name = null,
        description = null,
        rate_limit = null,
        resource = null,
        resource_uuid = null,
        active = false,
        created_by
    } = apiData;
    for (const key in apiData) {
        if (apiData[key] === undefined) {
            throw `missing ${key}`;
        }
    }
    await connection.query(
        "INSERT INTO api (uuid, token_uuid, name, description, rate_limit, resource, resource_uuid, config, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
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
}

/**
 *
 * @param {import("@hubsome/types").API} apiData
 * @returns {Promise<void>}
 */
async function update(apiData) {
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
        "UPDATE api SET name=?, description=?, rate_limit=?, resource=?, resource_uuid=?, config=?, active=?, updated_by=? WHERE uuid=?",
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

/**
 *
 * @param {import("@hubsome/types").API} apiData
 * @returns {Promise<void>}
 */
async function updateToken(apiData) {
    const { uuid, token_uuid, updated_by } = apiData;
    await connection.query(
        "UPDATE api SET token_uuid=?, updated_by=? WHERE uuid=?",
        [token_uuid, updated_by, uuid]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} apiUuid
 * @returns {Promise<void>}
 */
async function remove(apiUuid) {
    await connection.query("DELETE FROM api WHERE uuid=?", [apiUuid]);
}

export { create, get, update, updateToken, remove };
