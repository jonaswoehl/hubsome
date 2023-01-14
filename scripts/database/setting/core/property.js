// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../../setup/connection.js";
import * as shared from "../../../shared/index.js";
import * as advisor from "../../advisor/index.js";
import * as article from "../../article/index.js";
import * as member from "../../member/index.js";
const database = {
    advisor: advisor,
    article: article,
    member: member
}

const type = [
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
        uuid: "number",
        name: "Zahl",
        sql_type: "DECIMAL(10,4)"
    },
    {
        uuid: "boolean",
        name: "Checkbox",
        sql_type: "BOOLEAN"
    }
];

class Init {
    constructor() {
        this.advisor = null;
        this.article = null;
        this.business = null;
        this.member = null;
        this.membership = null;
        this.user = null;
    }
}

class Property {
    constructor(code, name, description, subdivided, prefix, suffix) {
        this.code = code;
        this.name = subdivided && subdivided === true ? null : name;
        this.description = description;
        this.subdivided = subdivided ? subdivided : false;
        this.prefix = null;
        this.suffix = null;
    }
}

function get() {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM setting WHERE kind=? AND type=?",
            values: ["core", "property"]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(JSON.parse(results[0].data))
            }
        })
    })
}

function update(updatedPropertyData) {
    return new Promise(async function(resolve, reject) {
        try {
            // get the currently stored data
            const propertyData = await get();
            const propertyDataBefore = {...propertyData};
            // make sure the provided data is valid
            if (updatedPropertyData !== null && typeof updatedPropertyData == "object") {
                // iterate over all resources that each may hold n properties
                for (const resource of Object.keys(updatedPropertyData)) {
                    // make sure the provided data is valid
                    if (Array.isArray(updatedPropertyData[resource])) {
                        updatedPropertyData[resource].forEach(function(item) {
                            const index = type.findIndex(function(typeItem) {
                                return typeItem.uuid == item.type
                            });
                            if (index !== -1) {
                                item.sql_type = type[index].sql_type
                            } else {
                                throw "invalid sql type"
                            }
                        })
                        await database[resource].all.updateProperty(updatedPropertyData[resource]);
                        propertyData[resource] = updatedPropertyData[resource]
                    } else {
                        throw "property resource is not of type array"
                    }                    
                }
            } else if (updatedPropertyData == null || (typeof updatedPropertyData == "object" && Object.keys(updatedPropertyData).length == 0)) {
                let possibleResource = new Init();
                for (const resource of Object.keys(possibleResource)) {
                    if (resource in database && "updateProperty" in database[resource].all) {
                        await database[resource].all.clearProperty();
                    }                    
                }
                propertyData = new Init();
            } else {
                throw "invalid data input"
            }
            // update the database entry in the "setting" table
            await updateSetting(propertyData);
            // iterate over all resources that have updated custom properties
            for (const resource in updatedPropertyData) {
                // check if the key order has changed and if it needs to be rearranged in the database table of the resource
                const keysCurrent = propertyDataBefore[resource].map(function(key) {
                    return key.code
                });
                const keysUpdated = updatedPropertyData[resource].map(function(key) {
                    return key.code
                })
                if (keysCurrent !== keysUpdated) {
                    let index = 0;
                    for (const property of updatedPropertyData[resource]) {
                        // find the correct mysql data type from the "type" array
                        const typeIndex = type.findIndex(function(item) {
                            return item.uuid === property.type
                        })
                        // make sure a datatype was found
                        if (typeIndex !== -1) {
                            await updateColumnOrder(resource, property.code, type[typeIndex].sql_type, index === 0 ? "updated_by" : updatedPropertyData[resource][index - 1].code)
                        }
                        index++;
                    }                    
                }
            }
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function updateSetting(propertyData) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "UPDATE setting SET data=? WHERE kind=? AND type=?",
            values: [JSON.stringify(propertyData), "core", "property"]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })                    
    })
}

function updateColumnOrder(resource, columnName, columnType, previousColumnName) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: `ALTER TABLE ?? MODIFY COLUMN ?? ${columnType} AFTER ??`,
            values: [resource, columnName, previousColumnName]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export {Init, type, get, update}