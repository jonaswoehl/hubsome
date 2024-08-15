import connection from "../../setup/connection.js";

class Init {
    constructor() {
        this.session = {
            general: {
                secret: "session_cookie_secret",
                key: "session",
                window: 28800000
            },
            api: {
                window: 60000
            },
            signin: {
                token: {
                    window: 7200000,
                    window_offset: 20000
                }
            }
        };
        this.token = {
            length: 32
        };
    }
}

function get() {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM setting WHERE kind=? AND type=?",
            values: ["core", "security"]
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

function update(data, userUuid) {
    return new Promise(async function (resolve, reject) {
        try {
            connection.query({
                sql: "UPDATE setting SET data=?, updated_by=? WHERE kind=? AND type=?",
                values: [JSON.stringify(data), userUuid, "core", "security"]
            }, function (error, results, fields) {
                if (error) {
                    throw error
                } else {
                    resolve()
                }
            })
        } catch (error) {
            reject(error)
        }
    })
}

export {
    Init,
    get,
    update
}