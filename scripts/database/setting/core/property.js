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
]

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
    constructor(code, name, description) {
        this.code = code;
        this.name = name;
        this.description = description;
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
            let propertyData = await get();
            // make sure the provided data is valid
            if (updatedPropertyData !== null && typeof updatedPropertyData == "object") {
                // iterate over all resources that each may hold n properties
                await Promise.all(Object.keys(updatedPropertyData).map(async function(resource) {
                    // make sure the provided data is valid
                    if (Array.isArray(updatedPropertyData[resource])) {
                        updatedPropertyData[resource].forEach(function(item) {
                            let index = type.findIndex(function(typeItem) {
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
                }))
            } else if (updatedPropertyData == null || (typeof updatedPropertyData == "object" && Object.keys(updatedPropertyData).length == 0)) {
                let possibleResource = new Init();
                await Promise.all(Object.keys(possibleResource).map(async function(resource) {
                    if (resource in database && "updateProperty" in database[resource].all) {
                        await database[resource].all.clearProperty();
                    }
                }))
                propertyData = new Init();
            } else {
                throw "invalid data input"
            }
            // update the database record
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
        } catch(error) {
            reject(error)
        }
    })
}

function remove() {

}

export {Init, type, get, remove, update}