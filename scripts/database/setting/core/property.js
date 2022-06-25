// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../../setup/connection.js";
import * as shared from "../../../shared/index.js";
import * as article from "../../article/index.js";
const database = {
    article: article
}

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

function create() {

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
            shared.debug("property data before", propertyData)
            shared.debug("update property data", updatedPropertyData)
            // make sure the provided data is valid
            if (updatedPropertyData !== null && typeof updatedPropertyData == "object") {
                // iterate over all resources that each may hold n properties
                await Promise.all(Object.keys(updatedPropertyData).map(async function(resource) {
                    // make sure the provided data is valid
                    if (Array.isArray(updatedPropertyData[resource])) {
                        // search for new properties to add
                        if (resource in propertyData && propertyData[resource] !== null) {
                            updatedPropertyData[resource].forEach(function(item) {
                                if (propertyData[resource].some(function(propertyItem) {
                                    return propertyItem.code == item.code
                                }) == false) {
                                    propertyData[resource].push(new Property(item.code, item.name, null))
                                }
                            })
                        } else {
                            propertyData[resource] = [];
                            // make sure that the new data is inserted in the correct format by using the class
                            updatedPropertyData[resource].forEach(function(item) {
                                propertyData[resource].push(new Property(item.code, item.name, null));
                            })
                        }
                        await database[resource].all.updateConfigProperty(propertyData[resource])
                    } else {
                        throw "property resource is not of type array"
                    }
                }))
            } else if (updatedPropertyData == null || (typeof updatedPropertyData == "object" && Object.keys(updatedPropertyData).length == 0)) {
                let possibleResource = new Init();
                await Promise.all(Object.keys(possibleResource).map(async function(resource) {
                    if (resource in database && "updateConfigProperty" in database[resource].all) {
                        await database[resource].all.clearConfigProperty();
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

export {Init, create, get, remove, update}