import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} uuid 
 * @returns {Promise<import("@hubsome/types").Mailbox[] | null>}
 */
function get(uuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM mailbox WHERE uuid=?",
            values: [uuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                switch (results.length) {
                    case 0:
                        resolve(null);
                        break;
                    case 1:
                        resolve(results.at(0));
                        break;
                    default:
                        reject("multiple results found");
                        break;
                }
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").Mailbox} mailboxData 
 * @returns {Promise<void>}
 */
function create(mailboxData) {
    return new Promise(async function (resolve, reject) {
        const {
            uuid = shared.uuid.create(),
            title,
            description = null,
            name = null,
            email = null,
            server = null,
            user = null,
            password = null,
            secure = true,
            port = 465,
            default: isDefault = false,
            active = false,
            created_by
        } = mailboxData;
        connection.query({
            sql: "INSERT INTO mailbox (uuid, title, description, name, email, server, user, password, secure, port, `default`, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            values: [uuid, title, description, name, email, server, user, password ? shared.password.encrypt(password) : null, secure, port, isDefault, active, created_by]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").Mailbox} mailboxData 
 * @returns {Promise<void>}
 */
function update(mailboxData) {
    return new Promise(async function (resolve, reject) {
        const {
            uuid = shared.uuid.create(),
            title = null,
            description = null,
            name = null,
            email = null,
            server = null,
            user = null,
            password = null,
            secure = true,
            port = 465,
            default: isDefault,
            active = false,
            updated_by
        } = mailboxData;
        connection.query({
            sql: "UPDATE mailbox SET title=?, description=?, name=?, email=?, server=?, user=?, password=?, secure=?, port=?, `default`=?, active=?, updated_by=? WHERE uuid=?",
            values: [title, description, name, email, server, user, password ? shared.password.encrypt(password) : null, secure, port, isDefault, active, updated_by, uuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} mailboxUuid 
 * @returns {Promise<void>}
 */
function remove(mailboxUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM mailbox WHERE uuid=?",
            values: [mailboxUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

/**
 * 
 * @returns {Promise<import("@hubsome/types").Mailbox | null>}
 */
function getDefault() {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM mailbox WHERE `default`=?",
            values: [true]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                switch (results.length) {
                    case 0:
                        resolve(null);
                        break;
                    case 1:
                        resolve(results.at(0));
                        break;
                    default:
                        reject("multiple default mailboxes found");
                        break;
                }
            }
        })
    })
}

export { 
    create, 
    get, 
    getDefault,
    update,
    remove
}