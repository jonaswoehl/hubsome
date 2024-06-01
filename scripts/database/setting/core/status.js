import connection from "../../setup/connection.js"

class Init {
    constructor() {
        this.maintenance = {
            active: false
        }
        this.setup = {
            complete: false
        }
    }
}

function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM setting WHERE kind=? AND type=?",
            values: ["core", "status"]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                try {
                    resolve(JSON.parse(results[0].data))
                } catch (error) {
                    reject(error)
                }
            }
        })
    })
}

function update(data) {
    return new Promise(async function (resolve, reject) {
        try {
            connection.query({
                sql: "UPDATE setting SET data=? WHERE kind=? AND type=?",
                values: [JSON.stringify(data), "core", "status"]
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

async function updateSetupComplete(complete) {
    const data = await get();
    data.setup.complete = complete;
    await update(data);
    return data
}

export {
    Init,
    updateSetupComplete,
    get
}