// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../../setup/connection.js";
import * as shared from "../../../shared/index.js";
const resource = ["facebook", "linkedin", "website"];

function get() {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM setting WHERE kind=? AND type=?",
            values: ["core", "social"]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                try {
                    resolve(JSON.parse(results[0].data))
                } catch(error) {
                    reject(error)
                }
            }
        })
    })
}

function update(data) {
  return new Promise(async function(resolve, reject) {
    try {
        // validate the input data
        resource.forEach(function(item) {
            if (item in data.social == false || "url" in data.social[item] == false) {
                throw "invalid input data"
            }
        })
        connection.query({
            sql: "UPDATE setting SET data=?, updated_by=? WHERE kind=? AND type=?",
            values: [JSON.stringify(data.social), data.user_uuid, "core", "social"]
        }, function(error, results, fields) {
            if (error) {
                throw error
            } else {
                resolve()
            }
        })
    } catch(error) {
        reject(error)
    }
  })  
}

export {get, update};