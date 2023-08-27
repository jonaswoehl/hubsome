import connection from "../setup/connection.js";

class Init {
    constructor() {
        this.theme = "light";
        this.file = {
            browser: {
                layout: "list"
            }
        };
    }
}

function get(userUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT config FROM user WHERE uuid=?",
            values: [userUuid]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                let config = results[0].config;
                if (config == null || config == "") {
                    await updateConfig(userUuid, new Init());
                    config = new Init();
                } else {
                    config = JSON.parse(results[0].config)
                };
                resolve(config);
            }
        })
    })
}

function update(userUuid, config) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "UPDATE user SET config=? WHERE uuid=?",
            values: [JSON.stringify(config), userUuid]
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
    get, 
    update
}