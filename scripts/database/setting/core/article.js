import connection from "../../setup/connection.js";

class Init {
    constructor() {
        this.relationship = {
            parent: {
                inherit: true,
                overwrite: true
            }
        }
    }
}


function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM setting WHERE kind=? AND type=?",
            values: ["core", "article"]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(JSON.parse(results[0].data))
            }
        })
    })
}

function update(articleData) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "UPDATE setting SET data=? WHERE kind=? AND type=?",
            values: [JSON.stringify(articleData), "core", "article"]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}


export { 
    Init, 
    get 
}