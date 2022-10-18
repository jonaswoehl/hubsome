// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as chatShared from "./shared.js";
const database = {
    chat: {
        shared: chatShared
    }
}

function get() {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM chat"
        }, async function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    await Promise.all(results.map(async function(resultItem) {
                        await database.chat.shared.extend(resultItem)
                    }))
                    resolve(results)
                } else {
                    resolve(null)
                }
            }
        })
    })
}

export {get};