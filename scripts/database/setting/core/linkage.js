// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../../setup/connection.js";

class Init {
    constructor() {
        this.server = null;
        this.client = null;
    }
}

class Client {
    constructor(domain, apiUuid, active) {
        this.domain = /^https\:\/\//gm.test(domain) ? domain : `https://${domain}`;
        this.api_uuid = apiUuid;
        this.active = active !== undefined ? active : true;
    }
}

class Server {
    constructor(domain, token, active) {
        this.domain = /^https\:\/\//gm.test(domain) ? domain : `https://${domain}`;
        this.token = token;
        this.overwrite = false;
        this.active = active !== undefined ? active : true;
    }
}

function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM setting WHERE kind=? AND type=?",
            values: ["core", "linkage"]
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

function update(data, userUuid) {
    return new Promise(async function (resolve, reject) {
        try {
            connection.query({
                sql: "UPDATE setting SET data=?, updated_by=? WHERE kind=? AND type=?",
                values: [JSON.stringify(data), userUuid, "core", "linkage"]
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

async function updateServer(data, userUuid) {
    try {
        const dataCurrent = await get();
        let insertData = null;
        if (data) {
            insertData = [];
            for (const item of data) {
                insertData.push(new Server(item.domain, item.token, item.active))
            }
        }
        dataCurrent.server = insertData;
        await update(dataCurrent, userUuid)
        return true
    } catch(error) {
        throw error
    }
}

async function updateClient(data, userUuid) {
    try {
        const dataCurrent = await get();
        let insertData = null;
        if (data) {
            insertData = [];
            for (const item of data) {
                insertData.push(new Client(item.domain, item.token, item.active))
            }
        }
        dataCurrent.client = insertData;
        await update(dataCurrent, userUuid);
        return true
    } catch(error) {
        throw error
    }
}

export { 
    Init, 
    Server, 
    Client, 
    get, 
    update, 
    updateServer, 
    updateClient 
}