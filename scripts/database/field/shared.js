import connection from "../setup/connection.js";
import * as fieldData from "./data.js";
import * as sharedData from "../shared/data.js";
import * as databaseResourceAll from "../resource/all.js";
import * as core from "../../core/index.js";
import * as databaseResourceHasResourceAll from "../resource_has_resource/all.js";
import { getColumns } from "../setup/initialize.js";

const database = {
    field: {
        data: fieldData
    },
    resource: {
        all: databaseResourceAll
    },
    resource_has_resource: {
        all: databaseResourceHasResourceAll
    },
    shared: {
        data: sharedData
    }
}

const resource = ["advisor", "article", "business", "division", "member", "membership", "page", "post", "promotion", "user"];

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
        uuid: "date",
        name: "Zeitstempel",
        sql_type: "DATETIME"
    }
];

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
        return true
    } catch (error) {
        throw error
    }
}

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


async function updateResourceField(resource, resourceUuid, fieldValue, fieldData) {
    switch (fieldData.type) {
        case "multi_select":
            await setResourceHasResourceField(resource, resourceUuid, fieldValue, fieldData);
            return true
        default:
            await setResourceFieldValue(resource, resourceUuid, fieldValue, fieldData);
            return true
    }
}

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
    return true
}

function setResourceFieldValue(resource, resourceUuid, fieldValue, fieldData) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: `UPDATE ${resource} SET ${fieldData.code}=? WHERE uuid=?`,
            values: [fieldValue, resourceUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function updateResourceFieldByCode(resource, resourceUuid, fieldCode, fieldValue) {
    return new Promise(async function (resolve, reject) {
        try {
            const field = await database.field.data.getByCode(fieldCode);
            connection.query({
                sql: `UPDATE ${resource} SET ${field.code}=? WHERE uuid=?`,
                values: [fieldValue, resourceUuid]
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

function extend(fieldItem) {
    try {
        fieldItem._resource = "field";
        return fieldItem
    } catch (error) {
        throw error
    }
}

async function extendFieldData(resourceData) {
    const resourceAll = await database.resource.all.get();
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
                    const data = await database.shared.data.get(uuid, fieldItem.code);
                    markField(fieldItem.code, data);
                    const sourceResource = resourceAll.find(function(item) {
                        return item.code === fieldItem.source_resource
                    })
                    if (sourceResource) {
                        data._resource = sourceResource.template;
                        data._resource_alias = sourceResource.code;
                    }
                    extendedData.push(data)
                }
                resourceData[fieldItem.code] = extendedData;
                break;
            case "select":
                try {
                    resourceData[fieldItem.source_resource] = await database.shared.data.get(resourceData[fieldItem.code], fieldItem.source_resource);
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