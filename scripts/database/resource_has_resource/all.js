import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").ResourceHasResource[] | null>}
 */
async function get() {
    const [rows] = await connection.query(
        "SELECT * FROM resource_has_resource"
    );
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} sourceResource
 * @param {import("@hubsome/types").ResourceUUID} sourceResourceUuid
 * @returns {Promise<import("@hubsome/types").ResourceHasResource[] | null>}
 */
async function getBySourceResource(sourceResource, sourceResourceUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM resource_has_resource WHERE source_resource=? AND source_resource_uuid=?",
        [sourceResource, sourceResourceUuid]
    );
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} sourceResource
 * @param {import("@hubsome/types").ResourceUUID} sourceResourceUuid
 * @param {string} code
 * @param {boolean} [fullDataset] if `true`, object representations of the full inserts are returned, else only the target resource uuid; defaults to `false`
 * @returns {Promise<import("@hubsome/types").ResourceUUID[] | object[] | null>}
 */
async function getBySourceResourceAndCode(
    sourceResource,
    sourceResourceUuid,
    code,
    fullDataset
) {
    const [rows] = await connection.query(
        "SELECT * FROM resource_has_resource WHERE source_resource=? AND source_resource_uuid=? AND code=?",
        [sourceResource, sourceResourceUuid, code]
    );
    if (rows.length === 0) {
        return null;
    }
    for (const item of rows) {
        if (!item.config) {
            continue;
        }
        item.config = JSON.parse(item.config);
    }
    if (fullDataset) {
        return rows;
    }
    return rows.map(function (item) {
        return item.target_resource_uuid;
    });
}

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} targetResource
 * @param {import("@hubsome/types").ResourceUUID} targetResourceUuid
 * @returns {Promise<import("@hubsome/types").ResourceHasResource[] | null>}
 */
async function getByTargetResource(targetResource, targetResourceUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM resource_has_resource WHERE target_resource=? AND target_resource_uuid=?",
        [targetResource, targetResourceUuid]
    );
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} sourceResource
 * @param {import("@hubsome/types").ResourceUUID} sourceResourceUuid
 * @param {string} code
 * @param {{target_resource_uuid:import("@hubsome/types").ResourceUUID,target_resource:import("@hubsome/types").ResourceIdentifier,config:object|null}[]} dataArray
 * @returns {Promise<void>}
 */
async function update(sourceResource, sourceResourceUuid, code, dataArray) {
    await clearBySourceResourceAndUuidAndCode(
        sourceResource,
        sourceResourceUuid,
        code
    );
    if (!dataArray || dataArray.length === 0) {
        return;
    }
    const insertArray = [];
    for (const item of dataArray) {
        const { target_resource_uuid, target_resource, config = null } = item;
        insertArray.push([
            code,
            sourceResourceUuid,
            sourceResource,
            target_resource_uuid,
            target_resource,
            config ? JSON.stringify(config) : null
        ]);
    }
    await connection.query(
        "INSERT INTO resource_has_resource (code, source_resource_uuid, source_resource, target_resource_uuid, target_resource, config) VALUES ?",
        [insertArray]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} sourceResource
 * @param {*} sourceResourceData
 * @param {import("@hubsome/types").ExtendableResource[]} extendableResources
 * @param {object} [options]
 * @param {string} [options.selector]
 * @returns {Promise<void>}
 */
async function updateExtendableResources(
    sourceResource,
    sourceResourceData,
    extendableResources,
    options
) {
    for (const { resource, code } of extendableResources) {
        await update(
            sourceResource,
            sourceResourceData.uuid,
            code,
            sourceResourceData[code]?.map(function (item) {
                return {
                    target_resource_uuid: options?.selector
                        ? item[options.selector]
                        : item,
                    target_resource: resource
                };
            }) ?? null
        );
    }
}

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} sourceResource
 * @param {import("@hubsome/types").ResourceUUID} sourceResourceUuid
 * @param {string} code
 * @returns {Promise<void>}
 */
async function clearBySourceResourceAndUuidAndCode(
    sourceResource,
    sourceResourceUuid,
    code
) {
    await connection.query(
        "DELETE FROM resource_has_resource WHERE source_resource=? AND source_resource_uuid=? AND code=?",
        [sourceResource, sourceResourceUuid, code]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} sourceResource
 * @param {import("@hubsome/types").ResourceUUID} sourceResourceUuid
 * @returns {Promise<void>}
 */
async function clearBySourceResourceAndUuid(
    sourceResource,
    sourceResourceUuid
) {
    await connection.query(
        "DELETE FROM resource_has_resource WHERE source_resource=? AND source_resource_uuid=?",
        [sourceResource, sourceResourceUuid]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} targetResource
 * @param {import("@hubsome/types").ResourceUUID} targetResourceUuid
 * @returns {Promise<void>}
 */
async function clearByTargetResourceAndUuid(
    targetResource,
    targetResourceUuid
) {
    await connection.query(
        "DELETE FROM resource_has_resource WHERE target_resource=? AND target_resource_uuid=?",
        [targetResource, targetResourceUuid]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid
 * @returns {Promise<void>}
 */
async function removeResource(resource, resourceUuid) {
    await connection.query(
        "DELETE FROM resource_has_resource WHERE (source_resource=? AND source_resource_uuid=?) OR (target_resource=? AND target_resource_uuid=?)",
        [resource, resourceUuid, resource, resourceUuid]
    );
}

export {
    get,
    getBySourceResource,
    getBySourceResourceAndCode,
    getByTargetResource,
    update,
    updateExtendableResources,
    clearBySourceResourceAndUuid,
    clearBySourceResourceAndUuidAndCode,
    clearByTargetResourceAndUuid,
    removeResource
};
