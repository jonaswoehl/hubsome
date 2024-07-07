import connection from "../setup/connection.js";
import * as fieldData from "./data.js";
import * as core from "../../core/index.js";
const database = {
    field: {
        data: fieldData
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
        sql_type: "BIGINT(10,4)"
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
        name: "Multi Select"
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


function updateResourceField(resource, resourceUuid, fieldValue, fieldData) {
    return new Promise(async function (resolve, reject) {
        try {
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
        } catch (error) {
            reject(error)
        }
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
    getResourceValid
}