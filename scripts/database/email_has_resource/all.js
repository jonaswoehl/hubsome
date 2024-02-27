import connection from "../setup/connection.js";
import * as advisor from "../advisor/index.js";
import * as business from "../business/index.js";
import * as division from "../division/index.js";
import * as member from "../member/index.js";
import * as membership from "../membership/index.js";
import * as role from "../role/index.js";
import * as user from "../user/index.js";
const database = {
    advisor: advisor,
    business: business,
    division: division,
    member: member,
    membership: membership,
    role: role,
    user: user
}

function clearByEmail(emailUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM email_has_resource WHERE email_uuid=?",
            values: [emailUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM email_has_resource"
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

function getByEmail(emailUuid, mode) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM email_has_resource WHERE email_uuid=?",
            values: [emailUuid]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                switch (mode) {
                    case "list":
                        if (results.length > 0) {
                            resolve(results)
                        } else {
                            resolve(null)
                        }
                        break;
                    default:
                        if (results.length > 0) {
                            // initialize the array that will hold the resources sorted by name
                            const sorted = {};
                            for (const resultItem of results) {
                                if (resultItem.resource in sorted == false) {
                                    sorted[resultItem.resource] = [];
                                }
                                sorted[resultItem.resource].push(await database[resultItem.resource].data.get(resultItem.resource_uuid))
                            }
                            resolve(sorted)
                        } else {
                            // there were no resources linked to the email
                            resolve(null)
                        }
                        break;
                }
            }
        })
    })
}

export { clearByEmail, get, getByEmail };