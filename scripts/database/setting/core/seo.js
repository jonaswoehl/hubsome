import connection from "../../setup/connection.js";

class Init {
    constructor() {
        this.robots = {
            rules: [
                {
                    user_agent: ["*"],
                    allow: ["/"],
                    disallow: null
                }
            ]
        };
        this.sitemap = {

        };
    }
}

function get() {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM setting WHERE kind=? AND type=?",
            values: ["core", "seo"]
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

export {
    Init,
    get
}