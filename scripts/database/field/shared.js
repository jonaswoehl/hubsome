import connection from "../setup/connection.js";
import * as database from "../index.js";
import * as core from "../../core/index.js";
import { getColumns } from "../setup/initialize.js";

/**
 * @todo move allowing fields for resource to resource definitions in each individual database/resource/setup file
 */
const resource = ["advisor", "article", "business", "division", "member", "membership", "order", "page", "post", "promotion", "unit", "user"];

/**
 * 
 * @returns {import("@hubsome/types").ResourceIdentifier[]}
 */
function getResourceValid() {
    const resources = core.cache.core.get("resource");
    if (!resources) {
        return resource
    }
    const result = [];
    result.push(...resource);
    result.push(...resources.map(function(item) {
        return item.code
    }))
    return result
}

/** @type {import("@hubsome/types").FieldType[]} */
const typeDefault = [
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
        uuid: "variable",
        name: "Allgemein",
        sql_type: "VARCHAR(255)"
    },
    {
        uuid: "decimal",
        name: "Gleitkomma-Zahl",
        sql_type: "DECIMAL(10,4)"
    },
    {
        uuid: "integer",
        name: "Ganzzahl",
        sql_type: "BIGINT(20)"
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
        name: "Select (Individuell)",
        sql_type: "VARCHAR(255)"
    },
    {
        uuid: "multi_select",
        name: "Multi Select",
        sql_type: "TEXT"
    },
    {
        uuid: "media",
        name: "Bild Upload",
        sql_type: "VARCHAR(50)"
    },
    {
        uuid: "file",
        name: "Datei Upload",
        sql_type: "VARCHAR(50)"
    },
    {
        uuid: "date",
        name: "Zeitstempel",
        sql_type: "DATETIME"
    },
    {
        uuid: "color",
        name: "Farbe",
        sql_type: "VARCHAR(50)"
    }
];

/**
 * 
 * @param {import("@hubsome/types").Field} fieldData 
 * @returns {Promise<void>}
 */
async function createResourceField(fieldData) {
    try {
        const {
            resource,
            code,
            type
        } = fieldData;
        for (const key in fieldData) {
            if (fieldData[key] === undefined) {
                throw `missing ${key}`
            }
        }
        const fieldType = typeDefault.find(function (item) {
            return item.uuid === type
        })
        if (!fieldType) {
            throw "field type not found"
        }
        await insertColumn(resource, code, fieldType.sql_type);
    } catch (error) {
        throw error
    }
}

/**
 * 
 * @param {import("@hubsome/types").ResourceIdentifier} resource 
 * @param {string} columnName 
 * @param {string} dataType 
 * @returns {Promise<void>}
 */
function insertColumn(resource, columnName, dataType) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "ALTER TABLE ?? ADD ?? " + dataType,
            values: [resource, columnName]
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
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid 
 * @param {*} fieldValue 
 * @param {import("@hubsome/types").Field} fieldData 
 * @returns {Promise<void>}
 */
async function updateResourceField(resource, resourceUuid, fieldValue, fieldData) {
    switch (fieldData.type) {
        case "multi_select":
            await setResourceHasResourceField(resource, resourceUuid, fieldValue, fieldData);
            return
        default:
            await setResourceFieldValue(resource, resourceUuid, fieldValue, fieldData);
            return
    }
}

/**
 * 
 * @param {import("@hubsome/types").ResourceIdentifier} resource 
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid 
 * @param {*} fieldValue 
 * @param {import("@hubsome/types").Field} fieldData 
 * @returns {Promise<void>}
 */
async function setResourceHasResourceField(resource, resourceUuid, fieldValue, fieldData) {
    const dataArray = [];
    if (fieldValue) {
        for (const uuid of fieldValue.split(",")) {
            dataArray.push({
                target_resource_uuid: uuid,
                target_resource: fieldData.source_resource
            })
        }
    }
    await database.resource_has_resource.all.update(resource, resourceUuid, fieldData.code, dataArray.length > 0 ? dataArray : null)
}

/**
 * 
 * @param {import("@hubsome/types").ResourceIdentifier} resource 
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid 
 * @param {*} fieldValue 
 * @param {import("@hubsome/types").Field} fieldData 
 * @returns {Promise<void>}
 */
function setResourceFieldValue(resource, resourceUuid, fieldValue, fieldData) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: `UPDATE ?? SET ??=? WHERE uuid=?`,
            values: [resource, fieldData.code, fieldValue, resourceUuid]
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
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid 
 * @param {string} fieldCode 
 * @param {*} fieldValue 
 * @returns {Promise<void>}
 */
function updateResourceFieldByCode(resource, resourceUuid, fieldCode, fieldValue) {
    return new Promise(async function (resolve, reject) {
        try {
            const field = await database.field.data.getByCode(fieldCode);
            connection.query({
                sql: `UPDATE ?? SET ??=? WHERE uuid=?`,
                values: [resource, field.code, fieldValue, resourceUuid]
            }, function (error, results, fields) {
                if (error) {
                    reject(error)
                } else {
                    resolve()
                }
            })
        } catch (error) {
            reject(error)
        }
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} fieldUuid 
 * @returns {Promise<void>}
 */
function removeResourceField(fieldUuid) {
    return new Promise(async function (resolve, reject) {
        try {
            const field = await database.field.data.get(fieldUuid);
            const resourceColumns = await getColumns(field.resource);
            if (!resourceColumns.some(function(item) {
                return item["Field"] === field.code
            })) {
                return reject("column does not exist")
            }
            connection.query({
                sql: "ALTER TABLE ?? DROP COLUMN ??",
                values: [field.resource, field.code]
            }, function (error, results, fields) {
                if (error) {
                    reject(error)
                } else {
                    resolve()
                }
            })
        } catch (error) {
            reject(error)
        }
    })
}

/**
 * 
 * @param {*} fieldValue 
 * @param {string} fieldCode 
 * @param {import("@hubsome/types").Field[]} [field] 
 * @returns {string}
 */
function composeField(fieldValue, fieldCode, field) {
    const coreCacheField = field !== undefined ? field : core.cache.core.get("field");
    if (coreCacheField !== null) {
        const fieldIndex = coreCacheField.findIndex(function (item) {
            return item.code === fieldCode
        })
        if (fieldIndex === -1) {
            throw "field not found"
        }
        const fieldCurrent = coreCacheField[fieldIndex];
        let result = null;
        if (fieldValue === null) {
            return result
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
        return result
    }
}

/**
 * 
 * @param {import("@hubsome/types").ResourceIdentifier} resource 
 * @param {object} resourceItem 
 * @param {import("@hubsome/types").Field[]} [field] 
 * @returns 
 */
function markField(resource, resourceItem, field) {
    if (field !== undefined) {
        resourceItem.field = field;
        return
    }
    resourceItem.field = null;
    const coreCacheField = core.cache.core.get("field");
    if (coreCacheField === null) {
        return
    }
    resourceItem.field = coreCacheField.filter(function (item) {
        return item.resource === resource
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceIdentifier} resource 
 * @param {object} resourceItem 
 * @param {import("@hubsome/types").Field[]} field 
 */
function segmentField(resource, resourceItem, field) {
    let fieldResource = null;
    if (typeof field === undefined) {
        const coreCacheField = core.cache.core.get("field");
        fieldResource = coreCacheField.filter(function (item) {
            return item.resource === resource
        });
    } else {
        fieldResource = [...(field ?? [])]
    }
    for (const item of fieldResource) {
        const key = item.code;
        const regexSubdivided = /__/gm;
        if (regexSubdivided.test(key) === true) {
            const keyComponent = key.split(regexSubdivided);
            const keyMain = keyComponent[0];
            const keyTarget = keyComponent[1];
            // if (keyMain in resourceItem) {
            //    throw "key already exists"
            // }
            if (typeof resourceItem[keyMain] !== "object" || resourceItem[keyMain] === null) {
                resourceItem[keyMain] = {};
            }
            resourceItem[keyMain][keyTarget] = composeField(resourceItem[key], key, fieldResource);
            delete resourceItem[key];
        }
    }
}

/**
 * 
 * @param {object} fieldItem 
 * @returns {import("@hubsome/types").Field}
 */
function extend(fieldItem) {
    try {
        if (fieldItem.source_option) {
            fieldItem.source_option = JSON.parse(fieldItem.source_option)
        }
        fieldItem._resource = "field";
        return fieldItem
    } catch (error) {
        throw error
    }
}

/**
 * extend resource fields that link to other resources (e.g. select, multi select) with the according resource data
 * @param {object} resourceData the data of the already extended resource
 * @param {import("@hubsome/types").Field[]} resourceData.field fields must be marked beforehand
 * @returns {Promise<object>} the resourceData object with extended fields
 */
async function extendFieldData(resourceData) {
    const resourceAll = await database.resource.all.get();
    if (!resourceData.field) {
        return resourceData
    }
    for (const fieldItem of resourceData.field) {
        if (!fieldItem.source_resource) {
            continue
        }
        switch (fieldItem.type) {
            case "multi_select":
                const extendedData = [];
                const linkedResources = await database.resource_has_resource.all.getBySourceResourceAndCode(fieldItem.resource, resourceData.uuid, fieldItem.code);
                if (!linkedResources) {
                    continue
                }
                for (const uuid of linkedResources) {
                    try {
                        if (!fieldItem.source_resource) {
                            throw `linked uuid found but no source_resource defined for field ${fieldItem.code}`
                        }
                        const data = await database.shared.data.get(uuid, fieldItem.source_resource);
                        const sourceResource = resourceAll.find(function(item) {
                            return item.code === fieldItem.source_resource
                        });
                        if (sourceResource) {
                            markField(fieldItem.code, data);
                            data._resource = sourceResource.template;
                            data._resource_alias = sourceResource.code;
                        } else {
                            await database[fieldItem.source_resource].shared.extend(data);
                        }
                        extendedData.push(data)
                    } catch(error) {
                        continue
                    }
                }
                resourceData[fieldItem.code] = extendedData;
                break;
            case "select":
                try {
                    resourceData[fieldItem.code] = await database.shared.data.get(resourceData[fieldItem.code], fieldItem.source_resource);
                    if (!database[fieldItem.source_resource]?.shared.extend) {
                        break
                    }
                    await database[fieldItem.source_resource].shared.extend(resourceData[fieldItem.code])
                } catch(error) {}
                break;
        }
    }
    return resourceData
}

export {
    resource,
    typeDefault,
    createResourceField,
    updateResourceField,
    updateResourceFieldByCode,
    removeResourceField,
    composeField,
    markField,
    segmentField,
    extend,
    getResourceValid,
    extendFieldData
}