import connection from "../../setup/connection.js";
import { encrypt } from "../../../shared/password.js";

class Init {
    constructor() {
        this.frontend = {
            advisor: true,
            member: true
        },
        this.backend = {
            user: true
        },
        this.private = {
            active: false,
            password: [encrypt("private-key")]
        }
    }
}

function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM setting WHERE kind=? AND type=?",
            values: ["core", "access"]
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
                values: [JSON.stringify(data), userUuid, "core", "access"]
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

export { Init, get, update };