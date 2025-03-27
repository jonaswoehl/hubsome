import connection from "../setup/connection.js";

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} sourceResourceUuid
 * @param {import("@hubsome/types").ResourceIdentifier} sourceResource
 * @param {import("@hubsome/types").ResourceUUID} targetResourceUuid
 * @param {import("@hubsome/types").ResourceIdentifier} targetResource
 * @param {string} code
 * @param {object | null} config
 * @returns {Promise<void>}
 */
async function add(
    sourceResourceUuid,
    sourceResource,
    targetResourceUuid,
    targetResource,
    code,
    config
) {
    await connection.query(
        "INSERT INTO resource_has_resource (code, source_resource_uuid, source_resource, target_resource_uuid, target_resource, config) VALUES (?, ?, ?, ?, ?, ?)",
        [
            code,
            sourceResourceUuid,
            sourceResource,
            targetResourceUuid,
            targetResource,
            JSON.stringify(config)
        ]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} sourceResourceUuid
 * @param {import("@hubsome/types").ResourceIdentifier} sourceResource
 * @param {import("@hubsome/types").ResourceUUID} targetResourceUuid
 * @param {import("@hubsome/types").ResourceIdentifier} targetResource
 * @param {string} code
 * @param {number} [limit]
 * @returns {Promise<void>}
 */
async function remove(
    sourceResourceUuid,
    sourceResource,
    targetResourceUuid,
    targetResource,
    code,
    limit
) {
    await connection.query(
        `DELETE FROM resource_has_resource WHERE source_resource_uuid=? AND source_resource=? AND target_resource_uuid=? AND target_resource=? AND code=?${limit ? ` LIMIT ${limit}` : ""}`,
        [
            sourceResourceUuid,
            sourceResource,
            targetResourceUuid,
            targetResource,
            code,
            limit
        ]
    );
}

export { add, remove };
