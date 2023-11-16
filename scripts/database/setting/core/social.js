import connection from "../../setup/connection.js";
const resource = ["facebook", "linkedin", "website"];

class Init {
    constructor() {
        this.facebook = {
            url: "https://facebook.com"
        };
        this.linkedin = {
            url: "https://linkedin.com"
        };
        this.youtube = {
            url: "https://youtube.com"
        };
        this.website = {
            url: "https://example.com"
        };
    }
}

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

function update(socialData) {
  return new Promise(async function(resolve, reject) {
    try {
        // validate the input data
        resource.forEach(function(item) {
            if (item in socialData == false || "url" in socialData[item] == false) {
                throw "invalid input data"
            }
        })
        connection.query({
            sql: "UPDATE setting SET data=? WHERE kind=? AND type=?",
            values: [JSON.stringify(socialData), "core", "social"]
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

export {Init, get, update};