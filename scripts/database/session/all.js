// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as advisor from "../advisor/index.js";
import * as business from "../business/index.js";
import * as member from "../member/index.js";
import * as user from "../user/index.js";
const database = {
    advisor: advisor,
    business: business,
    member: member,
    user: user
}

function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM session"
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    for (const item of results) {
                        item.data = JSON.parse(item.data)
                    }
                    resolve(results)
                } else {
                    resolve(null)
                }
            }
        })
    })
}

async function getResource(resource) {
    try {
        // get all registered sessions
        const sessionAll = await get();
        if (sessionAll.length === 0) {
            return null
        }
        const resourceArray = [];
        for (const sessionItem of sessionAll) {
            sessionItem.data = JSON.parse(sessionItem.data);
            if (resource in sessionItem.data) {
                const resourceData = await database[resource].data.get(sessionItem.data[resource].uuid);
                if ("business_uuid" in resourceData && resourceData.business_uuid !== null) {
                    resourceData.business = await database.business.data.get(sessionItem.data[resource].business_uuid);
                }
                resourceData.session = sessionItem;
                resourceArray.push(resourceData)
            }
        }
        return resourceArray
    } catch (error) {
        throw error
    }
}

export { get, getResource };