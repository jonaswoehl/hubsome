import connection from "../setup/connection.js";
import * as database from "../index.js";
import { getResourceByKey } from "../../core/cache/core.js";
import { clearBySourceResourceAndUuid } from "../resource_has_resource/all.js";
import { getColumns } from "../setup/initialize.js";
import { create as createUuid } from "../../shared/uuid.js";

/**
 * 
 * @param {import("@hubsome/types").SharedTemplate} resourceData 
 * @param {import("@hubsome/types").ResourceIdentifier} resourceCode 
 * @returns {Promise<void>}
 */
function create(resourceData, resourceCode) {
    return new Promise(function (resolve, reject) {
        const {
            uuid = createUuid(),
            slug = null,
            page_uuid = null,
            sitemap_exclude = false,
            active = false,
            created_by
        } = resourceData;
        connection.query({
            sql: "INSERT INTO ?? (uuid, slug, page_uuid, sitemap_exclude, active, created_by) VALUES (?, ?, ?, ?, ?, ?)",
            values: [resourceCode, uuid, slug, page_uuid, sitemap_exclude, active, created_by]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve();
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid 
 * @param {import("@hubsome/types").ResourceIdentifier} resourceCode 
 * @returns {Promise<object | null>}
 */
function get(resourceUuid, resourceCode) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM ?? WHERE uuid=?",
            values: [resourceCode, resourceUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results[0])
                } else {
                    resolve(null)
                }
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid 
 * @param {import("@hubsome/types").ResourceIdentifier} resource 
 * @param {string} code
 * @returns {Promise<import("@hubsome/types").ResourceUUID | null>}
 */
function getParentUuid(resourceUuid, resource, code) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM resource_has_resource WHERE target_resource_uuid=? AND target_resource=? AND code=?",
            values: [resourceUuid, resource, code]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results[0].source_resource_uuid)
                } else {
                    resolve(null)
                }
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid 
 * @param {import("@hubsome/types").ResourceIdentifier} resource 
 * @param {string} code
 * @returns {Promise<object | null>}
 */
async function getParent(resourceUuid, resource, code) {
    const parentUuid = await getParentUuid(resourceUuid, resource, code);
    if (!parentUuid) {
        return null
    }
    // try {
    //     const cached = getResourceByKey(resource, "uuid", parentUuid);
    //     if (cached) {
    //         console.log(`got parent ${resource} with uuid ${resourceUuid} from cache`)
    //         return cached
    //     }
    // } catch(error) {};
    const data = await database[resource].data.get(parentUuid);
    if (!data) {
        return null
    }
    await database[resource].shared.extend(data, {
        // recursive: false,
        issuer: "shared_get_parent"
    });
    return data
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid 
 * @param {import("@hubsome/types").ResourceIdentifier} resource 
 * @param {string} code 
 * @returns {Promise<import("@hubsome/types").ResourceUUID[] | null>}
 */
function getChildrenUuid(resourceUuid, resource, code) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM resource_has_resource WHERE source_resource_uuid=? AND target_resource=? AND code=?",
            values: [resourceUuid, resource, code]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results.map(function(item) {
                        return item.target_resource_uuid
                    }))
                } else {
                    resolve(null)
                }
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid 
 * @param {import("@hubsome/types").ResourceIdentifier} resource 
 * @param {string} code 
 * @returns {Promise<object[] | null>}
 */
async function getChildren(resourceUuid, resource, code) {
    const childrenUuid = await getChildrenUuid(resourceUuid, resource, code);
    if (!childrenUuid) {
        return null
    }
    const result = [];
    // try {
    //     for (const uuid of childrenUuid) {
    //         const cached = getResourceByKey(resource, "uuid", uuid);
    //         if (cached) {
    //             console.log(`got child ${resource} with uuid ${uuid} from cache`)
    //             result.push(cached)
    //         }
    //     }
    //     return result
    // } catch(error) {};
    for (const uuid of childrenUuid) {
        const data = await database[resource].data.get(uuid);
        await database[resource].shared.extend(data, {
            // recursive: false,
            issuer: "shared_get_children"
        });
        result.push(data)
    }
    return result.length > 0 ? result : null
}


/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid 
 * @param {import("@hubsome/types").ResourceIdentifier} resourceCode 
 * @returns {Promise<void>}
 */
function remove(resourceUuid, resourceCode) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM ?? WHERE uuid=?",
            values: [resourceCode, resourceUuid]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                await clearBySourceResourceAndUuid(resourceCode, resourceUuid);
                resolve()
            }
        })
    })
}

/**
 * 
 * @param {object} resourceData 
 * @param {import("@hubsome/types").ResourceIdentifier} resourceCode 
 * @returns {Promise<void>}
 */
function update(resourceData, resourceCode) {
    return new Promise(function (resolve, reject) {
        const {
            uuid,
            slug,
            page_uuid,
            sitemap_exclude,
            active,
            updated_by
        } = resourceData;
        connection.query({
            sql: "UPDATE ?? SET updated_by=?, slug=?, page_uuid=?, sitemap_exclude=?, active=? WHERE uuid=?",
            values: [resourceCode, updated_by, slug, page_uuid, sitemap_exclude, active, uuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceIdentifier} resource 
 * @param {import("@hubsome/types").ResourceUUID} uuid 
 * @param {string} property 
 * @param {*} value 
 * @returns {Promise<void>}
 */
function updateProperty(resource, uuid, property, value) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "UPDATE ?? SET ??=? WHERE uuid=?",
            values: [resource, property, value, uuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

/**
 * 
 * @param {object} resourceData 
 * @param {import("@hubsome/types").ResourceIdentifier} resource 
 * @param {{resource:import("@hubsome/types").ResourceIdentifier,code:string}[]} resourcesToExtend 
 * @param {object} [options]
 * @param {boolean} [options.skip_extend] wether or not to further extend the linked resources, defaults to false
 * @param {boolean} [options.prefer_cache] wether or not to to take resource data from the database or core cache, defaults to false
 * @returns the modified resourceData object
 */
async function extend(resourceData, resource, resourcesToExtend, options) {
    try {
        for (const { resource: item, code } of resourcesToExtend) {
            const resourceUuids = await database.resource_has_resource.all.getBySourceResourceAndCode(resource, resourceData.uuid, code, true); 
            const alreadyHasItems = resourceData[code] && Array.isArray(resourceData[code]);
            if (!alreadyHasItems && !resourceUuids) {
                resourceData[code] = null;
                continue
            }
            if (!resourceUuids) {
                continue
            }
            const extended = [];
            for (const { target_resource_uuid: uuid, config } of resourceUuids) {
                if (options?.prefer_cache) {
                    try {
                        const data = getResourceByKey(resource, "uuid", uuid);
                        if (data) {
                            console.log(`getting data for ${resource} and linked ${code} with uuid ${uuid} from cache`)
                            extended.push(data);
                            continue
                        }
                    } catch(error) {};
                }
                const data = await database[item].data.get(uuid);
                if (!data) {
                    continue
                }
                if (!options?.skip_extend) {
                    await database[item].shared.extend(data, {
                        issuer: "shared_extend",
                        prefer_cache: options?.prefer_cache
                    });
                }
                switch (resource) {
                    case "cart":
                    case "order":
                        Object.assign(data, config)
                        break;
                }
                extended.push(data)
            }
            resourceData[code] = alreadyHasItems ? resourceData[code].concat(extended) : extended
        }
        return resourceData
    } catch(error) {
        console.trace(error)
    }
}

/**
 * 
 * @param {import("@hubsome/types").ResourceIdentifier} resource 
 * @param {object} insertObject 
 * @param {boolean} ignoreUnknownFields 
 * @returns {Promise<void>}
 */
function insert(resource, insertObject, ignoreUnknownFields) {
    return new Promise(async function(resolve, reject) {
        if (ignoreUnknownFields) {
            const columnsPresent = (await getColumns(resource)).map(function(item) {
                return item["Field"]
            });
            for (const key in insertObject) {
                if (columnsPresent.includes(key)) {
                    continue
                }
                delete insertObject[key]
            }
        }
        for (const key in insertObject) {
            switch (key) {
                case "created_at":
                case "updated_at":
                    insertObject[key] = new Date(insertObject[key])
                    break;
            }
        }
        connection.query({
            sql: "INSERT INTO ?? SET ?",
            values: [resource, insertObject]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export {
    create,
    get,
    getParent,
    getChildren,
    remove,
    update,
    updateProperty,
    extend,
    insert
}